// vim: set ts=2 sts=2 sw=2 et:
//
// This file is part of OpenLifter, simple Powerlifting meet software.
// Copyright (C) 2019 The OpenPowerlifting Project.
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as
// published by the Free Software Foundation, either version 3 of the
// License, or (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.

// A lifter's phone: their attempts so far, where they are in the order, and
// the next attempt to declare, with the declaration clock. A declaration goes
// in by itself when it follows the meet's rules; otherwise it says why.

import React from "react";
import { connect } from "react-redux";
import { Dispatch } from "redux";

import { overwriteStore } from "../../actions/globalActions";
import {
  DeclarationReply,
  getLifterLifts,
  getNextDeclaration,
  NextDeclaration,
  PhoneDeclaration,
} from "../../logic/declarations";
import { formatClock } from "../../logic/declarationClock";
import { liftToAttemptFieldName, liftToStatusFieldName } from "../../logic/entry";
import { getUpcomingLifters } from "../../logic/overlay";
import { LinkParams, makeStateFromRelay, readLinkParams } from "../../logic/relay";
import { FollowerConnection, startFollower } from "../../logic/relayConnection";
import { getAttemptsBefore, getFineStep, getQuickAttempts } from "../../logic/quickAttempts";
import { attemptKg, isAttemptDeclared, isBeltLift, isBodyweightAttempt } from "../../logic/sport";
import { getString, localizeLift } from "../../logic/strings";
import { displayWeight, kg2lbs, string2number } from "../../logic/units";

import { Entry, TranslationId } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

import styles from "./LifterPad.module.scss";
import { isAttemptDeclined } from "../../logic/declines";

interface StateProps {
  state: GlobalState;
}

interface DispatchProps {
  show: (state: GlobalState) => void;
}

interface OwnProps {
  params?: LinkParams; // From the self-service tablet; otherwise from this page's link.
  onDone?: () => void; // On the tablet: back to choosing a lifter.
}

type Props = OwnProps & StateProps & DispatchProps;

// On the tablet, the page goes back to choosing a lifter after this long
// without a tap, or this long after a declaration was accepted.
const KIOSK_IDLE_MS = 60_000;
const KIOSK_DONE_MS = 4_000;

interface InternalState {
  received: boolean;
  allowed: boolean;
  reply: DeclarationReply | null;
  typed: string;
  typedFor: string; // The attempt the typed weight is for.
  sentAt: number | null;
  error: string;
  nowMs: number;
  typing: boolean; // Typing an exact weight instead of using the buttons.
  editing: string; // The attempt whose declared weight is being changed.
  confirmDecline: string; // The attempt whose Decline asks to be tapped again.
  sentDecline: boolean; // The last thing sent declines an attempt.
}

// How long to wait for the table before saying so.
const ANSWER_WAIT_MS = 10_000;

class LifterPad extends React.Component<Props, InternalState> {
  params = this.props.params ?? readLinkParams(window.location.search, window.location.hash);
  connection: FollowerConnection | null = null;
  ticker: number | undefined;
  lastTapMs = Date.now();
  doneTimer: number | undefined;

  constructor(props: Props) {
    super(props);
    this.state = {
      received: false,
      allowed: true,
      reply: null,
      typed: "",
      typedFor: "",
      sentAt: null,
      error: "",
      nowMs: Date.now(),
      typing: false,
      editing: "",
      confirmDecline: "",
      sentDecline: false,
    };
  }

  componentDidMount() {
    // A different link opened in this tab: start over with its keys.
    if (this.props.onDone === undefined) window.addEventListener("hashchange", () => window.location.reload());
    document.body.style.background = "#0f1115";
    this.ticker = window.setInterval(() => {
      this.setState({ nowMs: Date.now() });
      if (this.props.onDone && Date.now() - this.lastTapMs > KIOSK_IDLE_MS) this.props.onDone();
    }, 1000);
    const params = this.params;
    if (params === null || params.entryId === null || params.lifterKey === "") return;
    this.connection = startFollower(
      params,
      (tree) => {
        if (tree === null) return;
        this.props.show(makeStateFromRelay(tree, this.props.state));
        const reply = tree.replies?.[`e${params.entryId}`];
        this.setState({
          received: true,
          allowed: tree.declarations !== false,
          reply: reply && typeof reply.at === "number" ? reply : this.state.reply,
        });
      },
      (status) => this.setState({ error: status.error }),
    );
  }

  componentDidUpdate(_: Props, prev: InternalState) {
    // On the tablet, an accepted declaration means the lifter is done.
    const { reply, sentAt } = this.state;
    const accepted = reply !== null && reply.ok && reply.at === sentAt;
    const wasAccepted = prev.reply !== null && prev.reply.ok && prev.reply.at === prev.sentAt;
    if (accepted && !wasAccepted) {
      // Back to showing what the table has, now the new weight.
      this.setState({ editing: "", typedFor: "", typing: false });
      if (this.props.onDone) this.doneTimer = window.setTimeout(() => this.props.onDone?.(), KIOSK_DONE_MS);
    }
  }

  componentWillUnmount() {
    window.clearTimeout(this.doneTimer);
    window.clearInterval(this.ticker);
    if (this.connection) this.connection.close();
  }

  entry(): Entry | undefined {
    const { registration } = this.props.state;
    const id = this.params?.entryId;
    if (id === null || id === undefined) return undefined;
    const entry = registration.entries[registration.lookup[id]];
    return entry !== undefined && entry.id === id ? entry : undefined;
  }

  unit(): string {
    return this.props.state.meet.inKg ? "kg" : "lb";
  }

  weightText(storedKg: number): string {
    if (!isAttemptDeclared(storedKg)) return "–";
    if (isBodyweightAttempt(storedKg)) return getString("lifter.bodyweight-short", this.props.state.language);
    const kg = attemptKg(storedKg);
    return displayWeight(this.props.state.meet.inKg ? kg : kg2lbs(kg), this.props.state.language);
  }

  // The weight in the box: what the lifter typed for this attempt, or else
  // the suggestion shown.
  shownText(next: NextDeclaration): string {
    const key = `${next.lift}-${next.attempt}`;
    return this.state.typedFor === key ? this.state.typed : displayWeight(next.suggested, this.props.state.language);
  }

  declare = async (next: NextDeclaration) => {
    const { lift, attempt } = next;
    const text = this.shownText(next).replace(",", ".").trim();
    const typed = Number(text);
    if (this.connection === null || text === "" || isNaN(typed)) return;
    const declaration: PhoneDeclaration = { lift, attempt, typed, at: Date.now() };
    this.setState({ sentAt: declaration.at, error: "", sentDecline: false });
    try {
      await this.connection.sendDeclaration(declaration);
    } catch (e) {
      this.setState({ sentAt: null, error: String(e instanceof Error ? e.message : e) });
    }
  };

  // Passes the attempt: the first tap asks, the second one sends.
  decline = async (next: NextDeclaration) => {
    const key = `${next.lift}-${next.attempt}`;
    if (this.state.confirmDecline !== key) {
      this.setState({ confirmDecline: key });
      return;
    }
    if (this.connection === null) return;
    const declaration: PhoneDeclaration = {
      lift: next.lift,
      attempt: next.attempt,
      typed: 0,
      at: Date.now(),
      decline: true,
    };
    this.setState({ sentAt: declaration.at, error: "", sentDecline: true, confirmDecline: "", editing: "" });
    try {
      await this.connection.sendDeclaration(declaration);
    } catch (e) {
      this.setState({ sentAt: null, error: String(e instanceof Error ? e.message : e) });
    }
  };

  renderDecline(next: NextDeclaration) {
    const language = this.props.state.language;
    const asking = this.state.confirmDecline === `${next.lift}-${next.attempt}`;
    return (
      <button
        type="button"
        className={`${styles.secondary} ${styles.declineButton}`}
        onClick={() => this.decline(next)}
      >
        {asking
          ? getString("lifter.decline-confirm", language)
              .replace("{lift}", localizeLift(next.lift, language))
              .replace("{attempt}", String(next.attempt))
          : getString("lifter.decline-button", language)}
      </button>
    );
  }

  renderAnswer() {
    const language = this.props.state.language;
    const { sentAt, reply, nowMs } = this.state;
    if (sentAt === null) return null;
    if (reply !== null && reply.at === sentAt && reply.reason === "declare.waiting-approval") {
      return <div className={styles.waiting}>{getString("declare.waiting-approval", language)}</div>;
    }
    if (reply !== null && reply.at === sentAt) {
      return reply.ok ? (
        <div className={styles.accepted}>
          {getString(this.state.sentDecline ? "lifter.declined-ok" : "lifter.accepted", language)}
        </div>
      ) : (
        <div className={styles.refused}>
          {getString((reply.reason || "declare.not-allowed") as TranslationId, language)}
        </div>
      );
    }
    return (
      <div className={styles.waiting}>
        {getString(nowMs - sentAt > ANSWER_WAIT_MS ? "lifter.no-answer" : "lifter.sending", language)}
      </div>
    );
  }

  renderNext(entry: Entry) {
    const { state } = this.props;
    const language = state.language;
    const next = getNextDeclaration(state, entry, this.state.nowMs);
    if (next === null) return <div className={styles.card}>{getString("lifter.all-done", language)}</div>;
    if (!this.state.allowed) {
      return <div className={styles.card}>{getString("declare.not-allowed", language)}</div>;
    }

    const key = `${next.lift}-${next.attempt}`;
    const clockUp = next.secondsLeft !== null && next.secondsLeft <= 0;
    const locked = next.onPlatform || clockUp;
    const belt = isBeltLift(next.lift);
    const weightText = (value: number): string =>
      belt && value === 0
        ? getString("lifter.bodyweight-short", language)
        : (belt ? "+" : "") + displayWeight(value, language) + " " + this.unit();
    const title = (
      <>
        <div className={styles.cardTitle}>
          {getString("overlay.lift-attempt", language)
            .replace("{lift}", localizeLift(next.lift, language))
            .replace("{attempt}", String(next.attempt))}
        </div>
        {next.secondsLeft !== null && (
          <div className={`${styles.clock} ${next.secondsLeft <= 15 ? styles.clockUrgent : ""}`}>
            {clockUp
              ? getString("lifter.time-up", language)
              : getString("lifter.time-left", language).replace("{time}", formatClock(next.secondsLeft))}
          </div>
        )}
      </>
    );

    // The table has a weight: show it, rather than a button that would only
    // send the same weight again.
    if (next.declared && this.state.editing !== key) {
      return (
        <div className={styles.card}>
          {title}
          <div className={styles.declaredBox}>
            <div className={styles.declaredLabel}>{getString("lifter.declared-label", language)}</div>
            <div className={styles.declaredWeight}>✓ {weightText(next.suggested)}</div>
            <div className={styles.declaredNote}>
              {getString(locked ? "lifter.declared-locked" : "lifter.declared-note", language)}
            </div>
          </div>
          {!locked && (
            <button
              type="button"
              className={styles.secondary}
              onClick={() => this.setState({ editing: key, typedFor: "", typing: false, sentAt: null })}
            >
              {getString("lifter.change-button", language)}
            </button>
          )}
          {!next.onPlatform && this.renderDecline(next)}
          {next.onPlatform && <div className={styles.hint}>{getString("declare.on-platform", language)}</div>}
          {this.renderAnswer()}
        </div>
      );
    }

    const typed = this.shownText(next);
    const setTyped = (text: string) => this.setState({ typed: text, typedFor: key });
    const shownValue = string2number(typed.replace(",", "."));
    const nudge = (by: number) =>
      setTyped(displayWeight(Math.max(0, (isNaN(shownValue) ? next.suggested : shownValue) + by), language));
    const quick = getQuickAttempts(state.meet, entry, next.lift, next.attempt);
    // Changing to the weight the table already has would change nothing.
    const unchanged = next.declared && !isNaN(shownValue) && Math.abs(shownValue - next.suggested) < 1e-6;

    return (
      <div className={styles.card}>
        {title}

        {quick.length > 0 && (
          <div className={styles.quick}>
            {quick.map((q) => (
              <button
                key={q.label + q.value}
                type="button"
                disabled={locked}
                className={`${styles.quickButton} ${
                  !isNaN(shownValue) && shownValue === q.value ? styles.quickChosen : ""
                }`}
                onClick={() => setTyped(displayWeight(q.value, language))}
              >
                <span className={styles.quickLabel}>{q.same ? getString("lifter.same", language) : q.label}</span>
                <span className={styles.quickValue}>{displayWeight(q.value, language)}</span>
              </button>
            ))}
          </div>
        )}

        <div className={styles.weightRow}>
          <button
            type="button"
            className={styles.nudge}
            disabled={locked}
            onClick={() => nudge(-getFineStep(state.meet))}
            aria-label={getString("lifter.less", language)}
          >
            −
          </button>
          {this.state.typing ? (
            <input
              className={styles.weight}
              inputMode="decimal"
              autoFocus
              value={typed}
              onChange={(e) => setTyped(e.currentTarget.value)}
              onBlur={() => this.setState({ typing: false })}
              aria-label={getString("lifter.weight", language)}
            />
          ) : (
            <button
              type="button"
              className={styles.weight}
              onClick={() => this.setState({ typing: true })}
              title={getString("lifter.type-exact", language)}
            >
              {isNaN(shownValue) ? typed : weightText(shownValue)}
            </button>
          )}
          <button
            type="button"
            className={styles.nudge}
            disabled={locked}
            onClick={() => nudge(getFineStep(state.meet))}
            aria-label={getString("lifter.more", language)}
          >
            +
          </button>
        </div>
        <div className={styles.hint}>
          {getString(belt ? "lifter.tap-to-type-belt" : "lifter.tap-to-type", language)}
        </div>
        <button
          type="button"
          className={styles.declare}
          disabled={locked || unchanged || isNaN(shownValue) || typed.trim() === ""}
          onClick={() => this.declare(next)}
        >
          {getString(next.declared ? "lifter.change-weight" : "lifter.declare-weight", language).replace(
            "{weight}",
            isNaN(shownValue) ? "" : weightText(shownValue),
          )}
        </button>
        {next.declared && (
          <button
            type="button"
            className={styles.secondary}
            onClick={() => this.setState({ editing: "", typedFor: "", typing: false })}
          >
            {getString("lifter.keep-weight", language).replace("{weight}", weightText(next.suggested))}
          </button>
        )}
        {!next.onPlatform && !next.declared && this.renderDecline(next)}
        {next.onPlatform && <div className={styles.hint}>{getString("declare.on-platform", language)}</div>}
        {this.renderAnswer()}
      </div>
    );
  }

  render() {
    const { state } = this.props;
    const language = state.language;
    const params = this.params;
    if (params === null || params.entryId === null || params.lifterKey === "") {
      return <div className={styles.message}>{getString("live.bad-link", language)}</div>;
    }
    if (!this.state.received) {
      return (
        <div className={styles.message}>
          {this.state.error !== "" ? this.state.error : getString("live.connecting", language)}
        </div>
      );
    }
    const entry = this.entry();
    if (entry === undefined) return <div className={styles.message}>{getString("live.bad-link", language)}</div>;

    const position = getUpcomingLifters(state).findIndex((u) => u.name === entry.name);
    const attemptsBefore = position === -1 ? getAttemptsBefore(state, entry.id) : null;
    const positionIds: Array<TranslationId> = ["lifter.on-platform", "lifter.on-deck", "lifter.in-the-hole"];

    return (
      <div className={styles.pad} onClickCapture={() => (this.lastTapMs = Date.now())}>
        {this.props.onDone && (
          <button type="button" className={styles.done} onClick={this.props.onDone}>
            {getString("kiosk.done", language)}
          </button>
        )}
        <div className={styles.name}>{entry.name}</div>
        {position !== -1 ? (
          <div className={styles.position}>{getString(positionIds[position], language)}</div>
        ) : (
          attemptsBefore !== null && (
            <div className={styles.queue}>
              {getString("lifter.attempts-before", language).replace("{count}", String(attemptsBefore))}
            </div>
          )
        )}
        {this.renderNext(entry)}
        <table className={styles.attempts}>
          <tbody>
            {getLifterLifts(state, entry).map((lift) => (
              <tr key={lift}>
                <th>{localizeLift(lift, language)}</th>
                {[0, 1, 2].map((i) => {
                  const status = entry[liftToStatusFieldName(lift)][i];
                  if (status === 0 && isAttemptDeclined(entry, lift, i + 1)) {
                    return (
                      <td key={i} className={styles.declinedCell}>
                        {getString("lifting.declined", language)}
                      </td>
                    );
                  }
                  return (
                    <td key={i} className={status === 1 ? styles.good : status === -1 ? styles.bad : ""}>
                      {this.weightText(entry[liftToAttemptFieldName(lift)][i])}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {this.state.error !== "" && <div className={styles.refused}>{this.state.error}</div>}
      </div>
    );
  }
}

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  show: (state) => dispatch(overwriteStore(state)),
});

export default connect((state: GlobalState): StateProps => ({ state }), mapDispatchToProps)(LifterPad);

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
import { makeStateFromRelay, readLinkParams } from "../../logic/relay";
import { FollowerConnection, startFollower } from "../../logic/relayConnection";
import { attemptKg, isAttemptDeclared, isBeltLift, isBodyweightAttempt } from "../../logic/sport";
import { getString, localizeLift } from "../../logic/strings";
import { displayWeight, kg2lbs, string2number } from "../../logic/units";

import { Entry, TranslationId } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

import styles from "./LifterPad.module.scss";

interface StateProps {
  state: GlobalState;
}

interface DispatchProps {
  show: (state: GlobalState) => void;
}

type Props = StateProps & DispatchProps;

interface InternalState {
  received: boolean;
  allowed: boolean;
  reply: DeclarationReply | null;
  typed: string;
  typedFor: string; // The attempt the typed weight is for.
  sentAt: number | null;
  error: string;
  nowMs: number;
}

// How long to wait for the table before saying so.
const ANSWER_WAIT_MS = 10_000;

class LifterPad extends React.Component<Props, InternalState> {
  params = readLinkParams(window.location.search, window.location.hash);
  connection: FollowerConnection | null = null;
  ticker: number | undefined;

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
    };
  }

  componentDidMount() {
    // A different link opened in this tab: start over with its keys.
    window.addEventListener("hashchange", () => window.location.reload());
    document.body.style.background = "#0f1115";
    this.ticker = window.setInterval(() => this.setState({ nowMs: Date.now() }), 1000);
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

  componentWillUnmount() {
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

  step(): number {
    const { meet } = this.props.state;
    const kgStep = meet.sport === "streetlifting" ? 1.25 : 2.5;
    return meet.inKg ? kgStep : kgStep * 2;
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
    this.setState({ sentAt: declaration.at, error: "" });
    try {
      await this.connection.sendDeclaration(declaration);
    } catch (e) {
      this.setState({ sentAt: null, error: String(e instanceof Error ? e.message : e) });
    }
  };

  renderAnswer() {
    const language = this.props.state.language;
    const { sentAt, reply, nowMs } = this.state;
    if (sentAt === null) return null;
    if (reply !== null && reply.at === sentAt) {
      return reply.ok ? (
        <div className={styles.accepted}>{getString("lifter.accepted", language)}</div>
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
    const language = this.props.state.language;
    const next = getNextDeclaration(this.props.state, entry, this.state.nowMs);
    if (next === null) return <div className={styles.card}>{getString("lifter.all-done", language)}</div>;
    if (!this.state.allowed) {
      return <div className={styles.card}>{getString("declare.not-allowed", language)}</div>;
    }

    const key = `${next.lift}-${next.attempt}`;
    const typed = this.shownText(next);
    const setTyped = (text: string) => this.setState({ typed: text, typedFor: key });
    const nudge = (by: number) => {
      const value = string2number(typed.replace(",", "."));
      setTyped(displayWeight(Math.max(0, (isNaN(value) ? next.suggested : value) + by), language));
    };
    const clockUp = next.secondsLeft !== null && next.secondsLeft <= 0;

    return (
      <div className={styles.card}>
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
        <div className={styles.weightRow}>
          <button type="button" className={styles.nudge} onClick={() => nudge(-this.step())}>
            −
          </button>
          <input
            className={styles.weight}
            inputMode="decimal"
            value={typed}
            onChange={(e) => setTyped(e.currentTarget.value)}
            aria-label={getString("lifter.weight", language)}
          />
          <span className={styles.unit}>{this.unit()}</span>
          <button type="button" className={styles.nudge} onClick={() => nudge(this.step())}>
            +
          </button>
        </div>
        {isBeltLift(next.lift) && <div className={styles.hint}>{getString("lifter.bodyweight-hint", language)}</div>}
        <button
          type="button"
          className={styles.declare}
          disabled={next.onPlatform || clockUp || typed.trim() === ""}
          onClick={() => this.declare(next)}
        >
          {getString(next.declared ? "lifter.change" : "lifter.declare", language)}
        </button>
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
    const positionIds: Array<TranslationId> = ["lifter.on-platform", "lifter.on-deck", "lifter.in-the-hole"];

    return (
      <div className={styles.pad}>
        <div className={styles.name}>{entry.name}</div>
        {position !== -1 && <div className={styles.position}>{getString(positionIds[position], language)}</div>}
        {this.renderNext(entry)}
        <table className={styles.attempts}>
          <tbody>
            {getLifterLifts(state, entry).map((lift) => (
              <tr key={lift}>
                <th>{localizeLift(lift, language)}</th>
                {[0, 1, 2].map((i) => {
                  const status = entry[liftToStatusFieldName(lift)][i];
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

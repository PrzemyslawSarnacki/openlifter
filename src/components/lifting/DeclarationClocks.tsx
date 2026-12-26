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

// Shows how long each lifter has left to declare their next attempt.
// Used on the Lifting page and in the stream overlay.
//
// On the Lifting page it also enforces the clock: when a lifter runs out of
// time, it sets their next attempt for them. The overlay only shows the result.

import React from "react";
import { connect } from "react-redux";
import { Dispatch } from "redux";

import { declineAttempt, enterAttempt } from "../../actions/liftingActions";
import {
  formatClock,
  getPendingDeclarations,
  getTimedOutDeclarations,
  TimedOutDeclaration,
} from "../../logic/declarationClock";
import { liftToAttemptFieldName } from "../../logic/entry";
import { getQuickAttempts } from "../../logic/quickAttempts";
import { attemptKg, isBeltLift, isBodyweightAttempt, toStoredAttemptKg } from "../../logic/sport";
import { getString } from "../../logic/strings";
import { displayWeight, kg2lbs, lbs2kg } from "../../logic/units";

import { Entry, Language, Lift } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

import styles from "./DeclarationClocks.module.scss";

// The clock turns red when this little time is left.
const SOON_SECONDS = 10;

interface OwnProps {
  variant: "lifting" | "overlay";
}

interface StateProps {
  state: GlobalState;
  language: Language;
}

interface DispatchProps {
  setTimedOutAttempt: (d: TimedOutDeclaration) => void;
  declare: (entryId: number, lift: Lift, attemptOneIndexed: number, weightKg: number) => void;
  decline: (entryId: number, lift: Lift, attemptOneIndexed: number) => void;
}

type Props = OwnProps & StateProps & DispatchProps;

interface InternalState {
  nowMs: number;
  confirmDecline: string | null; // The row whose Decline asks to be clicked again.
}

class DeclarationClocks extends React.Component<Props, InternalState> {
  ticker: number | undefined = undefined;

  constructor(props: Props) {
    super(props);
    this.state = { nowMs: Date.now(), confirmDecline: null };
  }

  componentDidMount() {
    this.tick();
    this.ticker = window.setInterval(this.tick, 250);
  }

  tick = () => {
    const nowMs = Date.now();
    // Only the Lifting page changes the meet; the overlay window must not.
    if (this.props.variant === "lifting") {
      for (const timedOut of getTimedOutDeclarations(this.props.state, nowMs)) {
        this.props.setTimedOutAttempt(timedOut);
      }
    }
    this.setState({ nowMs });
  };

  // The attempt as declared, like "+22.5 kg", "BW" or "140 kg".
  attemptText = (entry: Entry, lift: Lift, attemptOneIndexed: number): string => {
    const { meet } = this.props.state;
    const storedKg = entry[liftToAttemptFieldName(lift)][attemptOneIndexed - 1];
    if (isBodyweightAttempt(storedKg)) return getString("overlay.bodyweight", this.props.language);
    const kg = attemptKg(storedKg);
    const number = displayWeight(meet.inKg ? kg : kg2lbs(kg), this.props.language);
    return (isBeltLift(lift) ? "+" : "") + number + (meet.inKg ? " kg" : " lb");
  };

  componentWillUnmount() {
    window.clearInterval(this.ticker);
  }

  // One tap declares for the lifter: the same weight after a miss, or a usual jump.
  renderQuick = (entry: Entry, lift: Lift, attemptOneIndexed: number) => {
    const { meet } = this.props.state;
    return (
      <span className={styles.quick}>
        {getQuickAttempts(meet, entry, lift, attemptOneIndexed).map((q) => {
          const kg = meet.inKg ? q.value : lbs2kg(q.value);
          return (
            <button
              key={q.label + q.value}
              type="button"
              className={styles.quickButton}
              title={displayWeight(q.value, this.props.language) + (meet.inKg ? " kg" : " lb")}
              onClick={() => this.props.declare(entry.id, lift, attemptOneIndexed, toStoredAttemptKg(lift, kg))}
            >
              {q.same ? getString("lifter.same", this.props.language) : q.label}
            </button>
          );
        })}
        {this.renderDecline(entry, lift, attemptOneIndexed)}
      </span>
    );
  };

  // Declining takes two clicks, so a slip doesn't cost a lifter an attempt.
  renderDecline = (entry: Entry, lift: Lift, attemptOneIndexed: number) => {
    const key = `${entry.id}-${lift}-${attemptOneIndexed}`;
    const asking = this.state.confirmDecline === key;
    return (
      <button
        type="button"
        className={`${styles.quickButton} ${styles.declineButton}`}
        onClick={() => {
          if (!asking) {
            this.setState({ confirmDecline: key });
            return;
          }
          this.setState({ confirmDecline: null });
          this.props.decline(entry.id, lift, attemptOneIndexed);
        }}
        onBlur={() => asking && this.setState({ confirmDecline: null })}
      >
        {getString(asking ? "lifting.button-decline-confirm" : "lifting.button-decline", this.props.language)}
      </button>
    );
  };

  render() {
    const pending = getPendingDeclarations(this.props.state, this.state.nowMs);
    if (pending.length === 0) return null;

    const language = this.props.language;
    const attemptTemplate = getString("lifting.declaration-attempt", language);
    const timeUp = getString("lifting.declaration-time-up", language);
    const timedOutTemplate = getString("lifting.declaration-timed-out", language);
    const lift = this.props.state.lifting.lift;

    const rows = pending.map((p) => {
      const classes = [styles.row];
      if (p.secondsLeft <= SOON_SECONDS) classes.push(styles.soon);
      if (p.secondsLeft <= 0 && !p.timedOut) classes.push(styles.up);
      if (p.timedOut) classes.push(styles.timedOut);
      return (
        <div key={p.entry.id} className={classes.join(" ")}>
          <span className={styles.name}>{p.entry.name}</span>
          <span className={styles.attempt}>{attemptTemplate.replace("{attempt}", String(p.attemptOneIndexed))}</span>
          {this.props.variant === "lifting" &&
            !p.timedOut &&
            p.secondsLeft > 0 &&
            this.renderQuick(p.entry, lift, p.attemptOneIndexed)}
          <span className={styles.time}>
            {p.timedOut
              ? timedOutTemplate.replace("{weight}", this.attemptText(p.entry, lift, p.attemptOneIndexed))
              : p.secondsLeft > 0
                ? formatClock(p.secondsLeft)
                : timeUp}
          </span>
        </div>
      );
    });

    if (this.props.variant === "overlay") {
      return <div className={styles.overlay}>{rows}</div>;
    }
    return (
      <div className={styles.panel}>
        <div className={styles.title}>{getString("lifting.declarations-title", language)}</div>
        {rows}
      </div>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({
  state,
  language: state.language,
});

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  setTimedOutAttempt: (d: TimedOutDeclaration) =>
    dispatch(enterAttempt(d.entryId, d.lift, d.attemptOneIndexed, d.weightKg, true)),
  declare: (entryId, lift, attemptOneIndexed, weightKg) =>
    dispatch(enterAttempt(entryId, lift, attemptOneIndexed, weightKg)),
  decline: (entryId, lift, attemptOneIndexed) => dispatch(declineAttempt(entryId, lift, attemptOneIndexed)),
});

export default connect(mapStateToProps, mapDispatchToProps)(DeclarationClocks);

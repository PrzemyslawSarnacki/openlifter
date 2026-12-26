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

// Turns referee decisions into a recorded lift. Decisions come from keypads
// on this computer or, through the relay, from the referees' phones. Once all
// three have decided, the lights show for a few seconds and the majority
// decision is recorded, just as if the scoring table had pressed the button.

import React from "react";
import { connect } from "react-redux";
import { Dispatch } from "redux";

import RefereeLightsView from "./RefereeLightsView";
import { markLift, refereeDecision } from "../../actions/liftingActions";
import { getAttemptKey, getKeyboardDecision, getVerdict, LIGHTS_SHOWN_MS } from "../../logic/referees";

import { Lift, RefereeDecision, RefereeInput, RefereeLights } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

interface OwnProps {
  currentEntryId: number | null;
  attemptOneIndexed: number;
}

interface StateProps {
  lift: Lift;
  input: RefereeInput;
  lights: RefereeLights | null;
}

interface DispatchProps {
  decide: (seat: number, decision: RefereeDecision, attemptKey: string) => void;
  markLift: (entryId: number, lift: Lift, attempt: number, success: boolean) => void;
}

type Props = OwnProps & StateProps & DispatchProps;

class RefereeController extends React.Component<Props> {
  pendingKey: string | null = null;
  timer: number | undefined = undefined;

  componentDidMount() {
    window.addEventListener("keydown", this.handleKeyDown);
    this.checkVerdict();
  }

  componentDidUpdate() {
    this.checkVerdict();
  }

  componentWillUnmount() {
    window.removeEventListener("keydown", this.handleKeyDown);
    window.clearTimeout(this.timer);
  }

  getAttemptKey = (): string | null =>
    this.props.currentEntryId === null
      ? null
      : getAttemptKey(this.props.currentEntryId, this.props.lift, this.props.attemptOneIndexed);

  handleKeyDown = (event: KeyboardEvent) => {
    if (this.props.input !== "keyboard") return;
    // Typing a weight or a name isn't a decision. A dropdown or button that
    // was clicked last still has focus, though, and must not swallow the keys.
    const target = event.target as HTMLElement | null;
    const typing =
      target !== null &&
      (target.tagName === "TEXTAREA" ||
        target.isContentEditable ||
        (target instanceof HTMLInputElement && !["checkbox", "radio", "button"].includes(target.type)));
    if (typing || event.ctrlKey || event.metaKey || event.altKey) return;
    const mapped = getKeyboardDecision(event.key, event.code);
    const attemptKey = this.getAttemptKey();
    if (mapped === undefined || attemptKey === null) return;
    // Don't let the key also pick an option in a focused dropdown.
    event.preventDefault();
    this.props.decide(mapped[0], mapped[1], attemptKey);
  };

  // Once all three have decided, record the majority decision after the
  // lights have shown for a moment.
  checkVerdict = () => {
    const attemptKey = this.getAttemptKey();
    if (this.props.input === "off" || attemptKey === null) return;
    const verdict = getVerdict(this.props.lights, attemptKey);
    if (!verdict.complete || this.pendingKey === attemptKey) return;

    this.pendingKey = attemptKey;
    const { currentEntryId, lift, attemptOneIndexed } = this.props;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      // Only if the same attempt is still up and decided the same way.
      const still = getVerdict(this.props.lights, attemptKey);
      if (this.getAttemptKey() === attemptKey && still.complete && currentEntryId !== null) {
        this.props.markLift(currentEntryId, lift, attemptOneIndexed, still.good);
      }
      this.pendingKey = null;
    }, LIGHTS_SHOWN_MS);
  };

  render() {
    if (this.props.input === "off") return null;
    return <RefereeLightsView lights={this.props.lights} attemptKey={this.getAttemptKey()} size="large" />;
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({
  lift: state.lifting.lift,
  input: state.lifting.refereeInput ?? "off",
  lights: state.lifting.refereeLights ?? null,
});

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  decide: (seat, decision, attemptKey) => dispatch(refereeDecision(seat, decision, attemptKey)),
  markLift: (entryId, lift, attempt, success) => dispatch(markLift(entryId, lift, attempt, success)),
});

export default connect(mapStateToProps, mapDispatchToProps)(RefereeController);

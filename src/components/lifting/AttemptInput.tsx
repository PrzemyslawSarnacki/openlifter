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

// An editable component for attempt manipulation in the LiftingContent.

import React from "react";
import { connect } from "react-redux";

import Form from "react-bootstrap/Form";

import { checkAttemptWeight } from "../../logic/attemptCheck";
import { getFineStep } from "../../logic/quickAttempts";
import { liftToAttemptFieldName } from "../../logic/entry";
import { enterAttempt } from "../../actions/liftingActions";
import { kg2lbs, lbs2kg, string2number, displayWeight } from "../../logic/units";
import { attemptKg, isAttemptDeclared, toStoredAttemptKg } from "../../logic/sport";

import { Entry, Language, Lift, Sport, TranslationId, Validation } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";
import { getString } from "../../logic/strings";

import styles from "./LiftingTable.module.scss";
import { Dispatch } from "redux";

interface StateProps {
  inKg: boolean;
  sport: Sport;
  language: Language;
  minAttemptIncreaseKg: number;
}

interface OwnProps {
  entry: Entry;
  lift: Lift;
  attemptOneIndexed: number;
  id: string;
  placeholder?: string; // Shown while empty, like "Declined".
}

interface DispatchProps {
  enterAttempt: (entryId: number, lift: Lift, attemptOneIndexed: number, weightKg: number) => void;
}

type Props = StateProps & OwnProps & DispatchProps;

interface InternalState {
  lastGoodValue: string;
  value: string;
}

class AttemptInput extends React.Component<Props, InternalState> {
  constructor(props: Props) {
    super(props);

    this.validate = this.validate.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleChange = this.handleChange.bind(this);
    this.handleBlur = this.handleBlur.bind(this);

    const weightStr = this.storedWeightText();
    this.state = {
      lastGoodValue: weightStr,
      value: weightStr,
    };
  }

  // The saved attempt as it is typed, or "" if none is declared.
  storedWeightText = (): string => {
    const fieldKg = liftToAttemptFieldName(this.props.lift);
    const weightKg: number = this.props.entry[fieldKg][this.props.attemptOneIndexed - 1];
    if (!isAttemptDeclared(weightKg)) return "";
    const realKg = attemptKg(weightKg);
    return displayWeight(this.props.inKg ? realKg : kg2lbs(realKg), this.props.language);
  };

  // Follow changes made elsewhere, like the declaration clock setting the
  // attempt, unless the weight is being typed in this field right now.
  componentDidUpdate() {
    const stored = this.storedWeightText();
    if (stored === this.state.lastGoodValue) return;
    if (document.activeElement === document.getElementById(this.props.id)) return;
    this.setState({ lastGoodValue: stored, value: stored });
  }

  validate = (): Validation => this.check().validation;

  // Whether the typed weight is allowed, and if not, why.
  check = (): { validation: Validation; reason: string } => {
    const ok = { validation: null, reason: "" };
    const fail = (validation: Validation, id: TranslationId) => ({
      validation,
      reason: getString(id, this.props.language),
    });

    let { value } = this.state;
    if (value === "") return ok;

    // Allow use of commas as decimal separator.
    value = value.replace(",", ".");

    const problem = checkAttemptWeight(
      this.props.entry,
      this.props.lift,
      this.props.attemptOneIndexed,
      Number(value),
      this.props.inKg,
      this.props.sport,
      this.props.minAttemptIncreaseKg,
    );
    if (problem !== null) return fail(problem.level, problem.id);
    return ok;
  };

  handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.currentTarget.blur();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      // Step the weight instead of typing it; Shift takes bigger steps.
      event.preventDefault();
      const step = getFineStep(this.props) * (event.shiftKey ? 4 : 1) * (event.key === "ArrowUp" ? 1 : -1);
      const typed = Number(this.state.value.replace(",", "."));
      const base = this.state.value.trim() !== "" && !isNaN(typed) ? typed : this.previousWeight();
      this.setState({ value: displayWeight(Math.max(0, base + step), this.props.language) });
    }
  };

  // The weight of the attempt before this one, in the meet's unit, to step from.
  previousWeight = (): number => {
    if (this.props.attemptOneIndexed < 2) return 0;
    const kg = attemptKg(this.props.entry[liftToAttemptFieldName(this.props.lift)][this.props.attemptOneIndexed - 2]);
    return this.props.inKg ? kg : Math.round(kg2lbs(kg) * 2) / 2;
  };

  handleChange = (event: React.BaseSyntheticEvent) => {
    const value = event.currentTarget.value;
    if (typeof value === "string") {
      let fixups = value.replace(" ", "");

      // Dvorak "e" corresponds to QWERTY ".", but also is used in exponential
      // notation, which is a fairly impactful typo.
      fixups = value.replace("e", ".");

      this.setState({ value: fixups });
    }
  };

  handleBlur = () => {
    if (this.validate() === "error") {
      this.setState({ value: this.state.lastGoodValue });
      return;
    }

    const entryId = this.props.entry.id;
    const lift = this.props.lift;
    const attemptOneIndexed = this.props.attemptOneIndexed;
    const asNumber = string2number(this.state.value);
    let weightKg = this.props.inKg ? asNumber : lbs2kg(asNumber);

    // An empty field clears the attempt, while a typed 0 declares a bodyweight
    // attempt on lifts that allow one.
    if (this.state.value.trim() !== "") {
      weightKg = toStoredAttemptKg(lift, weightKg);
    }

    this.props.enterAttempt(entryId, lift, attemptOneIndexed, weightKg);
    this.setState({ lastGoodValue: this.state.value });
  };

  render() {
    const { validation, reason } = this.check();

    return (
      <Form.Group style={{ marginBottom: 0 }}>
        <Form.Control
          id={this.props.id}
          type="text"
          placeholder={this.props.placeholder ?? ""}
          value={this.state.value}
          onKeyDown={this.handleKeyDown}
          onChange={this.handleChange}
          onBlur={this.handleBlur}
          title={reason !== "" ? reason : getString("lifting.attempt-arrows-tip", this.props.language)}
          // Nothing for Valid == we don't want borders.
          isInvalid={validation === "error"}
          // Special rules in the _openlifter.scss override warning styles.
          // Makes the borders look normal but shows a yellow background.
          className={(validation === "warning" ? "is-warning " : "") + styles.attemptInput + " attempt-input"}
        />
      </Form.Group>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({
  inKg: state.meet.inKg,
  sport: state.meet.sport,
  language: state.language,
  minAttemptIncreaseKg: state.meet.minAttemptIncreaseKg,
});

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  enterAttempt: (entryId, lift, attemptOneIndexed, weightKg) =>
    dispatch(enterAttempt(entryId, lift, attemptOneIndexed, weightKg)),
});

export default connect(mapStateToProps, mapDispatchToProps)(AttemptInput);

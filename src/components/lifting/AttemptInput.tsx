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

import { liftToAttemptFieldName, liftToStatusFieldName } from "../../logic/entry";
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

    // Handle all errors before all warnings.
    // Check that the input is a number.
    const asNumber = Number(value);
    if (isNaN(asNumber) || !isFinite(asNumber) || asNumber < 0) return fail("error", "lifting.attempt-not-a-weight");

    // The bar weight must be monotonically increasing between attempts.
    if (this.props.attemptOneIndexed > 1) {
      // Compare in stored form, so a 0 matches a previous bodyweight attempt.
      const asKg = toStoredAttemptKg(this.props.lift, this.props.inKg ? asNumber : lbs2kg(asNumber));

      const entry = this.props.entry;
      const fieldKg = liftToAttemptFieldName(this.props.lift);
      const fieldStatus = liftToStatusFieldName(this.props.lift);

      const prevAttemptOneIndexed = this.props.attemptOneIndexed - 1;

      // Check for validity against all previous attempts.
      for (let i = 0; i < prevAttemptOneIndexed; ++i) {
        const prevWeightKg = entry[fieldKg][i];

        // Disallow this weight if it's a decrease from a previous attempt.
        if (prevWeightKg > asKg) return fail("error", "lifting.attempt-lower");

        if (prevWeightKg === asKg) {
          const prevStatus = entry[fieldStatus][i];

          // Disallow this weight if it was already successfully lifted.
          if (prevStatus === 1) return fail("error", "lifting.attempt-already-made");

          // If the weight is a repeat but has no status, allow it, but complain.
          if (prevStatus === 0) return fail("warning", "lifting.attempt-repeat");
        }
      }

      // The meet may require a minimum increase after a good lift.
      const minIncreaseKg = this.props.minAttemptIncreaseKg;
      const prevKg = entry[fieldKg][prevAttemptOneIndexed - 1];
      if (minIncreaseKg > 0 && entry[fieldStatus][prevAttemptOneIndexed - 1] === 1) {
        if (attemptKg(asKg) - attemptKg(prevKg) < minIncreaseKg - 0.001) {
          return fail("warning", "lifting.attempt-below-min-increase");
        }
      }
    }

    // Streetlifting loads in finer increments than powerlifting.
    const increment = this.props.sport === "streetlifting" ? 0.25 : 2.5;
    if (asNumber % increment !== 0) return fail("warning", "lifting.attempt-odd-increment");
    return ok;
  };

  handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.currentTarget.blur();
    }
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
          placeholder=""
          value={this.state.value}
          onKeyDown={this.handleKeyDown}
          onChange={this.handleChange}
          onBlur={this.handleBlur}
          title={reason !== "" ? reason : undefined}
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

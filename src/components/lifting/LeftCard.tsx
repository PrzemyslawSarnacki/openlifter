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

// The left card on the lifting page, showing information about the current lifter
// and helpful information for the loading crew.

import React from "react";
import { connect } from "react-redux";
import { FormattedMessage } from "react-intl";

import { selectPlates, makeLoadingRelative } from "../../logic/barLoad";
import { liftToAttemptFieldName } from "../../logic/entry";
import { getString } from "../../logic/strings";
import { kg2lbs, displayWeight, displayWeightOnePlace } from "../../logic/units";

import BarLoad from "./BarLoad";
import DeclarationClocks from "./DeclarationClocks";
import { describeRecordAttempts, getRecordAttempts } from "../../logic/records";

import styles from "./LeftCard.module.scss";

import { Entry, Language, LoadedPlate, Plate } from "../../types/dataTypes";
import { GlobalState, LiftingState, MeetState, RegistrationState } from "../../types/stateTypes";
import { attemptKg, getBarAndCollarsWeightKg, isAttemptDeclared, isBeltLift } from "../../logic/sport";

interface OwnProps {
  attemptOneIndexed: number;
  orderedEntries: Array<Entry>;
  currentEntryId: number | null;
  nextEntryId: number | null;
  nextAttemptOneIndexed: number | null;
}

interface StateProps {
  inKg: boolean;
  showAlternateUnits: boolean;
  meet: MeetState;
  plates: ReadonlyArray<Plate>;
  registration: RegistrationState;
  lifting: LiftingState;
  language: Language;
}

type Props = OwnProps & StateProps;

interface BarLoadOptions {
  weightKg: number;
  weightLbs: number;
  rackInfo: string;
  declared: boolean; // Whether an attempt was declared, possibly at bodyweight (0kg).
}

class LeftCard extends React.Component<Props> {
  getBarLoadProps = (entryId: number | null, attemptOneIndexed: number | null): BarLoadOptions => {
    const lift = this.props.lifting.lift;
    const fieldKg = liftToAttemptFieldName(lift);

    // Defaults, in case of no lifter.
    if (entryId === null || entryId === undefined || attemptOneIndexed === null || attemptOneIndexed === undefined) {
      return { weightKg: 0, weightLbs: 0, rackInfo: "", declared: false };
    }

    const idx = this.props.registration.lookup[entryId];
    const entry = this.props.registration.entries[idx];

    const storedKg = entry[fieldKg][attemptOneIndexed - 1];
    const weightKg = attemptKg(storedKg);
    const weightLbs = kg2lbs(weightKg);

    let rackInfo = "";
    if (lift === "S") rackInfo = entry.squatRackInfo;
    if (lift === "B") rackInfo = entry.benchRackInfo;

    return { weightKg, weightLbs, rackInfo, declared: isAttemptDeclared(storedKg) };
  };

  getBarAndCollarsWeightKg = (): number => {
    return getBarAndCollarsWeightKg(this.props.meet, this.props.lifting.lift);
  };

  render() {
    const current = this.getBarLoadProps(this.props.currentEntryId, this.props.attemptOneIndexed);
    const next = this.getBarLoadProps(this.props.nextEntryId, this.props.nextAttemptOneIndexed);

    // Show one decimal point, and omit it if possible. The meet's own unit
    // shows its exact weight, so a 1.25kg step does not read as 1.2kg.
    const language = this.props.language;
    const inKg = this.props.inKg;
    const weightKgText = (inKg ? displayWeight : displayWeightOnePlace)(current.weightKg, language);
    const weightLbsText = (inKg ? displayWeightOnePlace : displayWeight)(current.weightLbs, language);

    const barAndCollarsWeightKg = this.getBarAndCollarsWeightKg();
    const isBelt = isBeltLift(this.props.lifting.lift);

    // Calculate both loadings.
    const currentLoading: Array<LoadedPlate> = selectPlates(
      current.weightKg,
      barAndCollarsWeightKg,
      this.props.plates,
      this.props.inKg,
      isBelt,
    );
    const nextLoading: Array<LoadedPlate> = selectPlates(
      next.weightKg,
      barAndCollarsWeightKg,
      this.props.plates,
      this.props.inKg,
      isBelt,
    );

    // Set the next loading relative to the current loading.
    if (next.weightKg >= current.weightKg) {
      makeLoadingRelative(nextLoading, currentLoading);
    }

    let nextEntryName = undefined;
    if (typeof this.props.nextEntryId === "number") {
      const idx = this.props.registration.lookup[this.props.nextEntryId];
      nextEntryName = this.props.registration.entries[idx].name;
    }

    const nextBarLoad = !next.declared ? undefined : (
      <div className={styles.loadingBar}>
        <div className={styles.nextText}>
          <FormattedMessage
            id="lifting.next-up"
            defaultMessage="NEXT UP – {lifter}"
            values={{
              lifter: nextEntryName,
            }}
          />
        </div>
        <div className={styles.barArea}>
          <BarLoad
            key={String(next.weightKg) + next.rackInfo}
            loading={nextLoading}
            rackInfo={next.rackInfo}
            inKg={this.props.inKg}
          />
        </div>
      </div>
    );

    let attemptTemplate = "";
    if (this.props.inKg) {
      if (this.props.showAlternateUnits) {
        attemptTemplate = getString("lifting.current-weight-kg-lbs", language);
      } else {
        attemptTemplate = getString("lifting.current-weight-kg", language);
      }
    } else {
      if (this.props.showAlternateUnits) {
        attemptTemplate = getString("lifting.current-weight-lbs-kg", language);
      } else {
        attemptTemplate = getString("lifting.current-weight-lbs", language);
      }
    }

    // Whether a good lift would break a record.
    let recordBanner = null;
    if (this.props.currentEntryId !== null) {
      const entry = this.props.registration.entries[this.props.registration.lookup[this.props.currentEntryId]];
      const lift = this.props.lifting.lift;
      const attempts =
        entry !== undefined ? getRecordAttempts(this.props.meet, entry, lift, this.props.attemptOneIndexed) : [];
      if (attempts.length > 0) {
        recordBanner = (
          <div className={styles.recordBanner}>
            <div className={styles.recordTitle}>{getString("records.record-attempt", language)}</div>
            <div>{describeRecordAttempts(this.props.meet, attempts, lift, language)}</div>
          </div>
        );
      }
    }

    return (
      <div className={styles.container}>
        {recordBanner}
        <div className={styles.activeCard}>
          <div className={styles.loadingBar}>
            <div className={styles.attemptText}>
              {attemptTemplate.replace("{kg}", weightKgText).replace("{lbs}", weightLbsText)}
            </div>
            <div className={styles.barArea}>
              <BarLoad
                key={String(current.weightKg) + current.rackInfo}
                loading={currentLoading}
                rackInfo={current.rackInfo}
                inKg={this.props.inKg}
              />
            </div>
            {isBelt && current.weightKg > 0 && (
              <div className={styles.beltPlates}>
                {getString("lifting.belt-plates", language).replace(
                  "{plates}",
                  currentLoading
                    .filter((p) => p.weightAny > 0)
                    .map((p) => displayWeight(p.weightAny, language))
                    .join(" + ") + (this.props.inKg ? " kg" : " lb"),
                )}
              </div>
            )}
          </div>
        </div>
        <DeclarationClocks variant="lifting" />
        {nextBarLoad}
      </div>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => {
  return {
    inKg: state.meet.inKg,
    showAlternateUnits: state.meet.showAlternateUnits,
    meet: state.meet,
    plates: state.meet.plates,
    registration: state.registration,
    lifting: state.lifting,
    language: state.language,
  };
};

export default connect(mapStateToProps)(LeftCard);

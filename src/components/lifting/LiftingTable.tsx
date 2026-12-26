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

// The main component of the Lifting page, contained by the LiftingView.

import React, { CSSProperties } from "react";
import { connect } from "react-redux";

import AttemptInput from "./AttemptInput";
import LocalizedString from "../translations/LocalizedString";

import { getWeightClassStr, getWeightClassLbsStr } from "../../reducers/meetReducer";
import { getPoints } from "../../logic/coefficients/coefficients";
import {
  getProjectedTotalKg,
  getFinalTotalKg,
  hasFinalTotal,
  liftToAttemptFieldName,
  liftToStatusFieldName,
} from "../../logic/entry";
import {
  ALL_LIFTS,
  attemptKg,
  getFullEventForSport,
  getLiftsForSport,
  getMeetLifts,
  isAttemptDeclared,
} from "../../logic/sport";

import { getProjectedResults, getFinalResults } from "../../logic/divisionPlace";
import { kg2lbs, displayNumber, displayWeight, displayPoints, displayPlaceOrdinal } from "../../logic/units";

import { CategoryResults } from "../../logic/divisionPlace";
import { Entry, Equipment, Language, Lift, Sex, TranslationId } from "../../types/dataTypes";
import { GlobalState, MeetState, LiftingState, RegistrationState } from "../../types/stateTypes";

import styles from "./LiftingTable.module.scss";
import { checkExhausted } from "../../types/utils";
import { getString, localizeLift, localizeLiftShort } from "../../logic/strings";
import { isAttemptDeclined } from "../../logic/declines";

interface OwnProps {
  attemptOneIndexed: number;
  orderedEntries: Array<Entry>;
  currentEntryId: number | null;
}

interface StateProps {
  meet: MeetState;
  registration: RegistrationState;
  lifting: LiftingState;
  language: Language;
}

type Props = OwnProps & StateProps;

// List of possible columns that can be rendered.
// The main render() function decides what columns to render,
// and communicates its selection with each row's renderer.
type AttemptColumn = `${Lift}${1 | 2 | 3 | 4}`;
type BestColumn = `Best${Lift}`;
type ColumnType =
  | "Lifter"
  | "Bodyweight"
  | "WeightClass"
  | "Division"
  | "Lot"
  | "Equipment"
  | "Age"
  | AttemptColumn
  | BestColumn
  | "Spacer1"
  | "Spacer2"
  | "ProjectedTotal"
  | "ProjectedPoints"
  | "FinalTotal"
  | "FinalPoints"
  | "Place";

const attemptColumn = (lift: Lift, attemptOneIndexed: number): AttemptColumn =>
  `${lift}${attemptOneIndexed}` as AttemptColumn;
const bestColumn = (lift: Lift): BestColumn => `Best${lift}`;

// Parses an attempt column like "M2" into its lift and attempt.
const parseAttemptColumn = (column: ColumnType): { lift: Lift; attemptOneIndexed: number } | null => {
  if (column.length !== 2) return null;
  const attemptOneIndexed = Number(column[1]);
  if (!(attemptOneIndexed >= 1 && attemptOneIndexed <= 4)) return null;
  const lift = column[0] as Lift;
  if (!ALL_LIFTS.includes(lift)) return null;
  return { lift, attemptOneIndexed };
};

// Parses a best-lift column like "BestM" into its lift.
const parseBestColumn = (column: ColumnType): Lift | null => {
  if (!column.startsWith("Best") || column.length !== 5) return null;
  const lift = column[4] as Lift;
  return ALL_LIFTS.includes(lift) ? lift : null;
};

// This is a global for remembering the last AttemptInput that was rendered.
// After the "No Lift" or "Good Lift" buttons are clicked, the last-rendered
// AttemptInput is given focus by an event handler.
//
// This works because the LiftingTable is always re-rendered when one of
// those buttons is clicked, and because there's only one LiftingTable.
export let globalFocusAttemptInputId: string | null = null;

// The logic for globalFocusAttemptInputId is looking for the AttemptInput
// that's all the way on the right, and as far down the table as possible.
let globalHighestAttemptInputAttempt: number = 0;

class LiftingTable extends React.Component<Props> {
  constructor(props: Props) {
    super(props);
    this.renderRows = this.renderRows.bind(this);
    this.renderBest3AttemptField = this.renderBest3AttemptField.bind(this);
    this.renderAttemptField = this.renderAttemptField.bind(this);
    this.renderCell = this.renderCell.bind(this);
  }

  renderBest3AttemptField = (entry: Entry, lift: Lift, columnType: ColumnType) => {
    const fieldKg = liftToAttemptFieldName(lift);
    const fieldStatus = liftToStatusFieldName(lift);

    // Look for either the best lift or the lightest no-lift.
    // Tracked separately from the weights, since bodyweight attempts weigh 0kg.
    let best3: number | null = null;
    let lightestFailed: number | null = null;

    for (let i = 0; i < 3; i++) {
      const kg = attemptKg(entry[fieldKg][i]);

      if (entry[fieldStatus][i] === 1) {
        best3 = best3 === null ? kg : Math.max(best3, kg);
      } else if (entry[fieldStatus][i] === -1) {
        lightestFailed = lightestFailed === null ? kg : Math.min(lightestFailed, kg);
      }
    }

    // Render cells using attempt coloring.
    if (best3 !== null) {
      const asNumber = this.props.meet.inKg ? best3 : kg2lbs(best3);
      return (
        <td key={columnType} className={styles.goodlift}>
          {displayWeight(asNumber, this.props.language)}
        </td>
      );
    }
    if (lightestFailed !== null) {
      const asNumber = this.props.meet.inKg ? lightestFailed : kg2lbs(lightestFailed);
      return (
        <td key={columnType} className={styles.nolift}>
          {displayWeight(asNumber, this.props.language)}
        </td>
      );
    }

    // Show an empty cell by default.
    return <td key={columnType} />;
  };

  renderAttemptField = (entry: Entry, lift: Lift, attemptOneIndexed: number, columnType: ColumnType) => {
    const fieldKg = liftToAttemptFieldName(lift);
    const fieldStatus = liftToStatusFieldName(lift);

    const kg = entry[fieldKg][attemptOneIndexed - 1];
    const status = entry[fieldStatus][attemptOneIndexed - 1];
    const realKg = attemptKg(kg);
    const wStr = displayWeight(this.props.meet.inKg ? realKg : kg2lbs(realKg), this.props.language);
    const displayStr = isAttemptDeclared(kg) ? wStr : "";

    // Get a unique ID for each AttemptInput.
    // This is used in combination with the globalFocusAttemptInputId to give
    // focus to the last-rendered AttemptInput after a button is clicked.
    const id = "AttemptInput-" + entry.id + "-" + lift + attemptOneIndexed;

    // If the lifter was manually selected, always show an AttemptInput.
    // This allows manual correction of weights when a misload occurs,
    // even though the lift has already been marked good lift / no lift.
    if (this.props.lifting.overrideEntryId === entry.id && attemptOneIndexed === this.props.attemptOneIndexed) {
      // Is this a better match for giving focus?
      if (attemptOneIndexed >= globalHighestAttemptInputAttempt) {
        globalHighestAttemptInputAttempt = attemptOneIndexed;
        globalFocusAttemptInputId = id;
      }

      return (
        <td key={columnType} className={styles.attemptInputCell}>
          <AttemptInput id={id} entry={entry} lift={lift} attemptOneIndexed={attemptOneIndexed} />
        </td>
      );
    }

    // A declined attempt: an input for the current lift, so typing a weight
    // can undo it, and plain text elsewhere.
    if (status === 0 && isAttemptDeclined(entry, lift, attemptOneIndexed)) {
      const declined = getString("lifting.declined", this.props.language);
      if (lift !== this.props.lifting.lift) {
        return (
          <td key={columnType} className={styles.declined}>
            {declined}
          </td>
        );
      }
      return (
        <td key={columnType} className={`${styles.attemptInputCell} ${styles.declined}`}>
          <AttemptInput
            id={id}
            entry={entry}
            lift={lift}
            attemptOneIndexed={attemptOneIndexed}
            placeholder={declined}
          />
        </td>
      );
    }

    // If the attempt was already made, render a colored text field.
    // The weight cannot be changed after the fact.
    if (status !== 0) {
      const className = status === 1 ? styles.goodlift : styles.nolift;
      const maybeNegative = status === 1 ? "" : "-";
      return (
        <td key={columnType} className={className}>
          {maybeNegative}
          {displayStr}
        </td>
      );
    }

    // If the attempt isn't for the current lift, just show the number.
    if (lift !== this.props.lifting.lift) {
      return <td key={columnType}>{displayStr}</td>;
    }

    // Was any previous attempt taken?
    let anyPreviousAttemptTaken = false;
    for (let i = 1; i < attemptOneIndexed; i++) {
      if (entry[fieldStatus][i - 1] !== 0) {
        anyPreviousAttemptTaken = true;
        break;
      }
    }

    // Show a text input box if either:
    // 1. This column is for the current attempt, and the lifter has a previous attempt.
    // 2. This column is for the next attempt, and the lifter took the current attempt.
    // 3. For whatever reason, someone managed to specify a weight.
    const currentAndHasPrevious = attemptOneIndexed === this.props.attemptOneIndexed && anyPreviousAttemptTaken;
    const nextAndTookLast =
      attemptOneIndexed === this.props.attemptOneIndexed + 1 &&
      entry[fieldStatus][this.props.attemptOneIndexed - 1] !== 0;

    if (kg !== 0 || currentAndHasPrevious || nextAndTookLast) {
      // Is this a better match for giving focus?
      if (attemptOneIndexed >= globalHighestAttemptInputAttempt) {
        globalHighestAttemptInputAttempt = attemptOneIndexed;
        globalFocusAttemptInputId = id;
      }

      return (
        <td key={columnType} className={styles.attemptInputCell}>
          <AttemptInput id={id} entry={entry} lift={lift} attemptOneIndexed={attemptOneIndexed} />
        </td>
      );
    }

    // Default handler.
    return <td key={columnType}>{displayStr}</td>;
  };

  mapSexToClasses = (sex: Sex, meetState: MeetState): ReadonlyArray<number> => {
    switch (sex) {
      case "M":
        return meetState.weightClassesKgMen;
      case "F":
        return meetState.weightClassesKgWomen;
      case "Mx":
        return meetState.weightClassesKgMx;
      default:
        checkExhausted(sex);
        return meetState.weightClassesKgMen;
    }
  };

  renderCell = (entry: Entry, columnType: ColumnType, categoryResults: Array<CategoryResults>): JSX.Element => {
    const attempt = parseAttemptColumn(columnType);
    if (attempt !== null) {
      return this.renderAttemptField(entry, attempt.lift, attempt.attemptOneIndexed, columnType);
    }
    const bestLift = parseBestColumn(columnType);
    if (bestLift !== null) {
      return this.renderBest3AttemptField(entry, bestLift, columnType);
    }

    switch (columnType) {
      case "Lifter": {
        let cell: string | JSX.Element = entry.name;

        // Bold the name of the current lifter.
        if (this.props.currentEntryId === entry.id) {
          cell = <b>{entry.name}</b>;
        }

        return (
          <td key={columnType} className={styles.textCell}>
            {cell}
          </td>
        );
      }
      case "Bodyweight": {
        const bw = entry.bodyweightKg;
        const bwStr = displayWeight(this.props.meet.inKg ? bw : kg2lbs(bw), this.props.language);
        return <td key={columnType}>{bw === 0 ? null : bwStr}</td>;
      }
      case "WeightClass": {
        const bw = entry.bodyweightKg;
        const classesForSex = this.mapSexToClasses(entry.sex, this.props.meet);
        const weightClass = this.props.meet.inKg
          ? getWeightClassStr(classesForSex, bw, this.props.language)
          : getWeightClassLbsStr(classesForSex, bw);
        return <td key={columnType}>{bw === 0 ? null : weightClass}</td>;
      }
      case "Division": {
        // Just show the first division in the list, if any.
        // Changing this requires coordination with the "Place" column code.
        const firstDiv = entry.divisions.length > 0 ? entry.divisions[0] : null;
        return (
          <td key={columnType} className={styles.textCell}>
            {firstDiv}
          </td>
        );
      }
      case "Lot": {
        return (
          <td key={columnType} className={styles.textCell}>
            {entry.lot === 0 ? "" : entry.lot}
          </td>
        );
      }
      case "Equipment": {
        // Use shorter names to actually fit in the table.
        let equipment: string | Equipment = entry.equipment;
        if (equipment === "Single-ply") equipment = "Single";
        if (equipment === "Multi-ply") equipment = "Multi";
        return <td key={columnType}>{equipment}</td>;
      }
      case "Age":
        return <td key={columnType}>{entry.age}</td>;
      case "Spacer1": // fallthrough
      case "Spacer2":
        return <td key={columnType} className={styles.spacerCell} />;
      case "ProjectedTotal": {
        const totalKg = getProjectedTotalKg(this.props.meet, entry);
        const asNumber = this.props.meet.inKg ? totalKg : kg2lbs(totalKg);
        return <td key={columnType}>{totalKg === 0 ? null : displayWeight(asNumber, this.props.language)}</td>;
      }
      case "ProjectedPoints": {
        const totalKg: number = getProjectedTotalKg(this.props.meet, entry);
        const event = entry.events.length > 0 ? entry.events[0] : getFullEventForSport(this.props.meet.sport);
        const points: number = getPoints(this.props.meet.formula, entry, event, totalKg, this.props.meet.inKg);

        // Normally this column is hidden for "Total", but it's handled just in case.
        if (this.props.meet.formula === "Total") {
          return <td key={columnType}>{points !== 0 ? displayWeight(points, this.props.language) : null}</td>;
        }
        return <td key={columnType}>{points !== 0 ? displayPoints(points, this.props.language) : null}</td>;
      }
      case "FinalTotal": {
        const totalKg = getFinalTotalKg(this.props.meet, entry);
        const asNumber = this.props.meet.inKg ? totalKg : kg2lbs(totalKg);
        return <td key={columnType}>{hasFinalTotal(entry) ? displayWeight(asNumber, this.props.language) : null}</td>;
      }
      case "FinalPoints": {
        const totalKg: number = getFinalTotalKg(this.props.meet, entry);
        const event = entry.events.length > 0 ? entry.events[0] : getFullEventForSport(this.props.meet.sport);
        const points: number = getPoints(this.props.meet.formula, entry, event, totalKg, this.props.meet.inKg);

        // Normally this column is hidden for "Total", but it's handled just in case.
        if (this.props.meet.formula === "Total") {
          return <td key={columnType}>{points !== 0 ? displayWeight(points, this.props.language) : null}</td>;
        }
        return <td key={columnType}>{points !== 0 ? displayPoints(points, this.props.language) : null}</td>;
      }
      case "Place": {
        // If the lifter has no total, then don't report a place.
        if (!hasFinalTotal(entry)) return <td key={columnType} />;

        // If the lifter is a guest, they cannot place, so just display the guest symbol.
        if (entry.guest) return <td key={columnType}>{getString("results.lifter-guest", this.props.language)}</td>;

        // Just show the Place from the first division in the list.
        // This is the same division as shown in the "Division" column.
        if (entry.divisions.length === 0) return <td key={columnType} />;
        const firstDiv = entry.divisions[0];

        // Look at all the categories, and find the first one including this division
        // and entry. Because the categories are in sorted order, SBD takes priority
        // over B by default.
        for (let i = 0; i < categoryResults.length; i++) {
          const result = categoryResults[i];
          if (result.category.division !== firstDiv) {
            continue;
          }

          const catEntries = result.orderedEntries;
          for (let j = 0; j < catEntries.length; j++) {
            const catEntry = catEntries[j];

            if (catEntry.id === entry.id) {
              // We can use the index into the array as their place, since it sorted and guests will be last in the array
              const ordinal = displayPlaceOrdinal(j + 1, entry, this.props.language);
              return <td key={columnType}>{ordinal}</td>;
            }
          }
        }

        return <td key={columnType} />; // Shouldn't happen.
      }
      default:
        // Attempt and best-lift columns were handled above.
        return <td key={columnType} />;
    }
  };

  renderRows = (columns: Array<ColumnType>, categoryResults: Array<CategoryResults>) => {
    const orderedEntries = this.props.orderedEntries;
    const currentEntryId = this.props.currentEntryId;

    const rows = [];
    for (let i = 0; i < orderedEntries.length; i++) {
      const entry = orderedEntries[i];

      // Iterate over each columnType, handling each.
      const cells = [];
      for (let col = 0; col < columns.length; col++) {
        const columnType = columns[col];
        cells.push(this.renderCell(entry, columnType, categoryResults));
      }

      const isCurrent = entry.id === currentEntryId;
      const rowClassName = isCurrent ? styles.current : "";
      rows.push(
        <tr key={entry.id} className={rowClassName}>
          {cells}
        </tr>,
      );
    }
    return rows;
  };

  getAttemptHeaderLabel = (lift: Lift, attemptOneIndexed: number) => {
    // The powerlifts keep their own, already-translated headers like "S1".
    if (lift === "S" || lift === "B" || lift === "D") {
      const id = `lifting.column-${lift.toLowerCase()}${attemptOneIndexed}` as TranslationId;
      return <LocalizedString id={id} />;
    }
    return localizeLiftShort(lift, this.props.language) + displayNumber(attemptOneIndexed, this.props.language);
  };

  getBestHeaderLabel = (lift: Lift) => {
    switch (lift) {
      case "S":
        return <LocalizedString id="lifting.column-bestsquat" />;
      case "B":
        return <LocalizedString id="lifting.column-bestbench" />;
      default:
        return localizeLift(lift, this.props.language);
    }
  };

  getColumnHeaderLabel = (columnType: ColumnType) => {
    const attempt = parseAttemptColumn(columnType);
    if (attempt !== null) {
      return this.getAttemptHeaderLabel(attempt.lift, attempt.attemptOneIndexed);
    }
    const bestLift = parseBestColumn(columnType);
    if (bestLift !== null) {
      return this.getBestHeaderLabel(bestLift);
    }

    switch (columnType) {
      case "Lifter":
        return <LocalizedString id="lifting.column-lifter" />;
      case "Bodyweight":
        return <LocalizedString id="lifting.column-bodyweight" />;
      case "WeightClass":
        return <LocalizedString id="lifting.column-weightclass" />;
      case "Division":
        return <LocalizedString id="lifting.column-division" />;
      case "Lot":
        return <LocalizedString id="lifting.column-lot" />;
      case "Equipment":
        return <LocalizedString id="lifting.column-equipment" />;
      case "Age":
        return <LocalizedString id="lifting.column-age" />;
      case "Spacer1": // fallthrough
      case "Spacer2":
        return "";
      case "ProjectedTotal":
        return <LocalizedString id="lifting.column-projectedtotal" />;
      case "ProjectedPoints":
        return <LocalizedString id="lifting.column-projectedpoints" />;
      case "FinalTotal":
        return <LocalizedString id="lifting.column-projectedtotal" />;
      case "FinalPoints":
        return <LocalizedString id="lifting.column-finalpoints" />;
      case "Place":
        return <LocalizedString id="lifting.column-place" />;
      default:
        return "";
    }
  };

  render() {
    // Reset this: hunting for a new AttemptIndex.
    globalHighestAttemptInputAttempt = 0;

    // Select the columns for display.
    const columns: Array<ColumnType> = ["Lifter"];
    // If the score table set the division column with to zero, hide it.
    if (this.props.lifting.columnDivisionWidthPx !== 0) {
      columns.push("Division");
    }
    columns.push("Bodyweight", "WeightClass");

    // The "Lot" column is only shown if lot numbers are used.
    for (let i = 0; i < this.props.orderedEntries.length; ++i) {
      if (this.props.orderedEntries[i].lot !== 0) {
        columns.push("Lot");
        break;
      }
    }

    // Select lift columns based off the current lift:
    // best results of finished lifts, attempts of the current lift,
    // then openers of the lifts still to come.
    const currentLift = this.props.lifting.lift;
    const meetLifts = getMeetLifts(this.props.meet, this.props.registration.entries);
    const lifts = getLiftsForSport(this.props.meet.sport).filter(
      (lift) => meetLifts.includes(lift) || lift === currentLift,
    );
    const currentIndex = lifts.indexOf(currentLift);
    for (let i = 0; i < currentIndex; i++) {
      columns.push(bestColumn(lifts[i]));
    }
    columns.push("Spacer1");
    columns.push(attemptColumn(currentLift, 1), attemptColumn(currentLift, 2), attemptColumn(currentLift, 3));
    if (this.props.attemptOneIndexed === 4) {
      columns.push(attemptColumn(currentLift, 4));
    }
    columns.push("Spacer2");
    for (let i = currentIndex + 1; i < lifts.length; i++) {
      columns.push(attemptColumn(lifts[i], 1));
    }

    // Use projected totals for everything before 2nd attempts of the last lift.
    const lastLift = lifts[lifts.length - 1];
    const useProjected = currentLift !== lastLift || this.props.attemptOneIndexed < 2;
    columns.push(useProjected ? "ProjectedTotal" : "FinalTotal");
    if (this.props.meet.formula !== "Total") {
      columns.push(useProjected ? "ProjectedPoints" : "FinalPoints");
    }
    columns.push("Place");

    // Build headers.
    const headers = [];
    const highlightColumn = this.props.lifting.lift + String(this.props.attemptOneIndexed);
    for (let i = 0; i < columns.length; i++) {
      const column = columns[i];
      let className = styles.smallCell;
      let style: CSSProperties | undefined;

      if (column === "Lifter") {
        className = styles.nameCell;
      } else if (column === "Division") {
        className = styles.divisionCell;
        if (this.props.lifting.columnDivisionWidthPx) {
          style = { width: this.props.lifting.columnDivisionWidthPx + "px" };
        }
      } else if (column === "Spacer1" || column === "Spacer2") {
        className = styles.spacerCell;
      } else if (column === highlightColumn) {
        className = styles.activeColumn;
      }

      headers.push(
        <th key={column} className={className} style={style}>
          {this.getColumnHeaderLabel(column)}
        </th>,
      );
    }

    // Calculate the Division placings for each of the lifters.
    const categoryResults = useProjected
      ? getProjectedResults(this.props.registration.entries, this.props.meet)
      : getFinalResults(this.props.registration.entries, this.props.meet);

    return (
      <table className={styles.liftingtable}>
        <thead>
          <tr>{headers}</tr>
        </thead>
        <tbody>{this.renderRows(columns, categoryResults)}</tbody>
      </table>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => {
  return {
    meet: state.meet,
    registration: state.registration,
    lifting: state.lifting,
    language: state.language,
  };
};

export default connect(mapStateToProps)(LiftingTable);

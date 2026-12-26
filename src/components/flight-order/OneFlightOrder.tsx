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

// Shows the first attempt ordering of lifters for a single flight.

import React from "react";
import { connect } from "react-redux";
import { FormattedMessage } from "react-intl";

import Card from "react-bootstrap/Card";
import Table from "react-bootstrap/Table";

import { liftToAttemptFieldName } from "../../logic/entry";
import { orderEntriesByAttempt } from "../../logic/liftingOrder";
import { attemptKg, getLiftsForSport } from "../../logic/sport";
import { getString, localizeFlight, localizeLift } from "../../logic/strings";
import { kg2lbs, displayNumber, displayWeight } from "../../logic/units";

import { Entry, Flight, Language, Lift, Sport } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";
import { checkExhausted } from "../../types/utils";

import styles from "./OneFlightOrder.module.scss";

type ColumnKind = "Separator" | "Name" | "Kg" | "Lbs";

type Column = {
  kind: ColumnKind;
  lift: Lift;
};

interface OwnProps {
  flight: Flight;
  entriesInFlight: Array<Entry>;
}

interface StateProps {
  inKg: boolean;
  showAlternateUnits: boolean;
  sport: Sport;
  language: Language;
}

type Props = OwnProps & StateProps;

class OneFlightOrder extends React.Component<Props> {
  getOrderBy = (lift: Lift): Array<Entry> => {
    const fieldKg = liftToAttemptFieldName(lift);

    // Only consider entries that registered a first attempt.
    const entriesForLift = this.props.entriesInFlight.filter((e) => {
      return e[fieldKg][0] !== 0;
    });

    // Sort them in-place on the basis of that first attempt.
    return orderEntriesByAttempt(entriesForLift, fieldKg, 1);
  };

  getLiftHeader(lift: Lift, language: Language): string {
    switch (lift) {
      case "S":
        return getString("flight-order.squat-column-header", language);
      case "B":
        return getString("flight-order.bench-column-header", language);
      case "D":
        return getString("flight-order.deadlift-column-header", language);
      default:
        return localizeLift(lift, language);
    }
  }

  getColumnHeader(column: Column, language: Language): string {
    switch (column.kind) {
      case "Separator":
        return "";
      case "Name":
        return this.getLiftHeader(column.lift, language);
      case "Kg":
        return getString("flight-order.kilograms-header", language);
      case "Lbs":
        return getString("flight-order.pounds-header", language);
      default:
        checkExhausted(column.kind);
        return "";
    }
  }

  renderName(position: number, entry: Entry, language: Language): string {
    return `${displayNumber(position + 1, language)}. ${entry.name} (${entry.divisions.join(", ")})`;
  }

  render() {
    const language = this.props.language;

    // Lifters in order of their first attempt, for each lift that anyone declared.
    const orderByLift = new Map<Lift, Array<Entry>>();
    for (const lift of getLiftsForSport(this.props.sport)) {
      const ordered = this.getOrderBy(lift);
      if (ordered.length !== 0) {
        orderByLift.set(lift, ordered);
      }
    }

    let maxRows = 0;
    for (const ordered of orderByLift.values()) {
      maxRows = Math.max(maxRows, ordered.length);
    }

    // Figure out what columns to render, and in which order.
    const columns: Array<Column> = [];
    for (const lift of orderByLift.keys()) {
      if (columns.length > 0) {
        columns.push({ kind: "Separator", lift });
      }
      columns.push({ kind: "Name", lift });
      columns.push({ kind: this.props.inKg ? "Kg" : "Lbs", lift });
      if (this.props.showAlternateUnits) {
        columns.push({ kind: this.props.inKg ? "Lbs" : "Kg", lift });
      }
    }

    // Construct a table row-by-row.
    const rows = [];
    for (let i = 0; i < maxRows; ++i) {
      const builder = [];

      for (let j = 0; j < columns.length; ++j) {
        const column = columns[j];
        const key: string = column.kind + column.lift + String(i);
        const ordered = orderByLift.get(column.lift) ?? [];
        const entry: Entry | undefined = ordered[i];

        let content: string = "";
        let className = undefined;

        switch (column.kind) {
          case "Separator":
            className = styles.leftDivider;
            break;
          case "Name":
            if (entry) content = this.renderName(i, entry, language);
            break;
          case "Kg":
            if (entry) {
              const weightKg = attemptKg(entry[liftToAttemptFieldName(column.lift)][0]);
              content = displayWeight(weightKg, language);
            }
            break;
          case "Lbs":
            if (entry) {
              const weightKg = attemptKg(entry[liftToAttemptFieldName(column.lift)][0]);
              content = displayWeight(kg2lbs(weightKg), language);
            }
            break;
          default:
            checkExhausted(column.kind);
            break;
        }

        builder.push(
          <td key={key} className={className}>
            {content}
          </td>,
        );
      }

      rows.push(<tr key={i}>{builder}</tr>);
    }

    // Construct the table header.
    const header = [];
    for (let i = 0; i < columns.length; ++i) {
      const column = columns[i];
      const title = this.getColumnHeader(column, this.props.language);
      header.push(<th key={column.kind + column.lift}>{title}</th>);
    }

    return (
      <Card>
        <Card.Header>
          <FormattedMessage
            id="flight-order.flight-card"
            defaultMessage="Flight {flight} Lifting Order"
            values={{ flight: localizeFlight(this.props.flight, this.props.language) }}
          />
        </Card.Header>
        <Card.Body>
          <Table responsive striped hover size="sm" style={{ margin: "0px" }}>
            <thead>
              <tr>{header}</tr>
            </thead>
            <tbody>{rows}</tbody>
          </Table>
        </Card.Body>
      </Card>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => {
  return {
    inKg: state.meet.inKg,
    showAlternateUnits: state.meet.showAlternateUnits,
    sport: state.meet.sport,
    language: state.language,
  };
};

export default connect(mapStateToProps)(OneFlightOrder);

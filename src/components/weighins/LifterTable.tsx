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

import React from "react";
import { connect } from "react-redux";
import { FormattedMessage } from "react-intl";

import Table from "react-bootstrap/Table";

import { getString, localizeLift } from "../../logic/strings";
import { getWeighinsColumns } from "./columns";

import { Entry, Language } from "../../types/dataTypes";
import { GlobalState, MeetState } from "../../types/stateTypes";
import { getMeetLifts } from "../../logic/sport";

interface OwnProps {
  entries: Array<Entry>;
  rowRenderer: any;
  inLiftingPage?: boolean;
}

interface StateProps {
  inKg: boolean;
  meet: MeetState;
  language: Language;
}

type Props = OwnProps & StateProps;

class LifterTable extends React.Component<Props> {
  wrapper = React.createRef<HTMLDivElement>();

  componentDidMount() {
    this.labelCells();
  }

  componentDidUpdate() {
    this.labelCells();
  }

  // On a phone each row shows as a card, with each field under its heading.
  labelCells = () => {
    const table = this.wrapper.current;
    if (table === null) return;
    const headings = Array.from(table.querySelectorAll("thead th")).map((th) => th.textContent ?? "");
    table.querySelectorAll("tbody tr").forEach((row) => {
      Array.from(row.children).forEach((cell, i) => cell.setAttribute("data-label", headings[i] ?? ""));
    });
  };

  constructor(props: Props) {
    super(props);
    this.renderRows = this.renderRows.bind(this);
    this.renderHeader = this.renderHeader.bind(this);
  }

  renderRows = () => {
    const LifterRow = this.props.rowRenderer;
    const { entries } = this.props;
    const inLiftingPage = this.props.inLiftingPage === true;

    const lifts = getMeetLifts(this.props.meet, entries);
    return entries.map((entry) => (
      <LifterRow key={entry.id} id={entry.id} lifts={lifts} inLiftingPage={inLiftingPage} />
    ));
  };

  renderHeader = () => {
    // Styling for small, single-character selector columns.
    const shortStyle = { width: "85px" };

    const inKg = this.props.inKg;

    const language = this.props.language;
    const bodyweightId = inKg ? "weigh-ins.bodyweight-header-kg" : "weigh-ins.bodyweight-header-lbs";

    const lifts = getMeetLifts(this.props.meet, this.props.entries);
    const liftColumns = getWeighinsColumns(this.props.meet.sport, lifts).map((column) => {
      const key = column.kind + column.lift;
      if (column.kind === "rack") {
        switch (column.lift) {
          case "S":
            return (
              <th key={key} style={shortStyle}>
                <FormattedMessage id="weigh-ins.squat-rack-header" defaultMessage="Squat Rack" />
              </th>
            );
          case "B":
            return (
              <th key={key} style={shortStyle}>
                <FormattedMessage id="weigh-ins.bench-rack-header" defaultMessage="Bench Rack" />
              </th>
            );
          default:
            return <th key={key} style={shortStyle} />;
        }
      }

      // Openers for the powerlifts keep their own, already-translated headers.
      switch (column.lift) {
        case "S":
          if (this.props.meet.sport === "powerlifting") {
            return (
              <th key={key} style={shortStyle}>
                {getString(inKg ? "weigh-ins.squat-header-kg" : "weigh-ins.squat-header-lbs", language)}
              </th>
            );
          }
          break;
        case "B":
          return (
            <th key={key} style={shortStyle}>
              {getString(inKg ? "weigh-ins.bench-header-kg" : "weigh-ins.bench-header-lbs", language)}
            </th>
          );
        case "D":
          return (
            <th key={key} style={shortStyle}>
              {getString(inKg ? "weigh-ins.deadlift-header-kg" : "weigh-ins.deadlift-header-lbs", language)}
            </th>
          );
        default:
          break;
      }

      // Streetlifting openers are weights added to bodyweight.
      const template = getString(
        inKg ? "weigh-ins.opener-added-header-kg" : "weigh-ins.opener-added-header-lbs",
        language,
      );
      return (
        <th key={key} style={shortStyle}>
          {template.replace("{lift}", localizeLift(column.lift, language))}
        </th>
      );
    });

    return (
      <tr>
        <th style={shortStyle}>
          <FormattedMessage id="weigh-ins.platform-header" defaultMessage="Platform" />
        </th>
        <th style={shortStyle}>
          <FormattedMessage id="weigh-ins.platform-flight" defaultMessage="Flight" />
        </th>
        <th>{getString("lifting.column-lifter", language)}</th>

        <th style={shortStyle}>{getString("common.age", language)}</th>
        <th style={shortStyle}>{getString(bodyweightId, language)}</th>
        {liftColumns}
      </tr>
    );
  };

  render() {
    return (
      <div ref={this.wrapper} className={this.props.inLiftingPage ? undefined : "phone-cards"}>
        <Table hover size="sm" style={{ margin: "0px" }}>
          <thead>{this.renderHeader()}</thead>
          <tbody>{this.renderRows()}</tbody>
        </Table>
      </div>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({
  inKg: state.meet.inKg,
  meet: state.meet,
  language: state.language,
});

export default connect(mapStateToProps)(LifterTable);

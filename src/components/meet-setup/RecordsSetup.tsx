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

// Imports the records lifters may break at this meet.

import React from "react";
import { connect } from "react-redux";
import { FormattedMessage } from "react-intl";
import { Dispatch } from "redux";
import { saveAs } from "file-saver";

import Button from "react-bootstrap/Button";
import ButtonGroup from "react-bootstrap/ButtonGroup";
import Form from "react-bootstrap/Form";
import FormGroup from "react-bootstrap/FormGroup";

import { updateMeet } from "../../actions/meetSetupActions";
import { parseRecordsCsv, RECORDS_CSV_EXAMPLE } from "../../logic/records";
import { getString } from "../../logic/strings";

import { Language, MeetRecord, Sport } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

interface StateProps {
  records: ReadonlyArray<MeetRecord>;
  sport: Sport;
  language: Language;
}

interface DispatchProps {
  setRecords: (records: ReadonlyArray<MeetRecord>) => void;
}

type Props = StateProps & DispatchProps;

interface InternalState {
  error: string;
}

class RecordsSetup extends React.Component<Props, InternalState> {
  fileInput = React.createRef<HTMLInputElement>();

  constructor(props: Props) {
    super(props);
    this.state = { error: "" };
  }

  handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file === undefined) return;
    const reader = new FileReader();
    reader.onload = () => {
      const records = parseRecordsCsv(String(reader.result), this.props.sport);
      if (typeof records === "string") {
        this.setState({ error: records });
        return;
      }
      this.props.setRecords(records);
      this.setState({ error: "" });
    };
    reader.readAsText(file);
  };

  handleExample = () => {
    saveAs(new Blob([RECORDS_CSV_EXAMPLE + "\n"], { type: "text/csv;charset=utf-8" }), "records-example.csv");
  };

  render() {
    const count = this.props.records.length;
    return (
      <FormGroup>
        <Form.Label>
          <FormattedMessage id="meet-setup.records" defaultMessage="Records" />
        </Form.Label>
        <div>
          <ButtonGroup size="sm">
            <Button variant="outline-secondary" onClick={() => this.fileInput.current?.click()}>
              <FormattedMessage id="meet-setup.records-import" defaultMessage="Import CSV" />
            </Button>
            <Button variant="outline-secondary" onClick={this.handleExample}>
              <FormattedMessage id="meet-setup.records-example" defaultMessage="Example file" />
            </Button>
            {count > 0 && (
              <Button variant="outline-danger" onClick={() => this.props.setRecords([])}>
                <FormattedMessage id="meet-setup.records-clear" defaultMessage="Clear" />
              </Button>
            )}
          </ButtonGroup>
        </div>
        <input
          ref={this.fileInput}
          type="file"
          accept=".csv,text/csv"
          style={{ display: "none" }}
          onChange={this.handleImport}
        />
        {this.state.error !== "" && <Form.Text className="text-danger">{this.state.error}</Form.Text>}
        <Form.Text className="text-muted">
          {getString("meet-setup.records-count", this.props.language).replace("{count}", String(count))}{" "}
          <FormattedMessage
            id="meet-setup.records-help"
            defaultMessage="Attempts that would break a record are announced on the Lifting page and in the stream overlay."
          />
        </Form.Text>
      </FormGroup>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({
  records: state.meet.records ?? [],
  sport: state.meet.sport,
  language: state.language,
});

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  setRecords: (records) => dispatch(updateMeet({ records })),
});

export default connect(mapStateToProps, mapDispatchToProps)(RecordsSetup);

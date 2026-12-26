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

// Lets organizers start a meet from a saved set of rules, save their own,
// and share them with other organizers as a file.

import React from "react";
import { connect } from "react-redux";
import { FormattedMessage } from "react-intl";
import { Dispatch } from "redux";
import { saveAs } from "file-saver";

import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import FormControl from "react-bootstrap/FormControl";
import FormGroup from "react-bootstrap/FormGroup";
import InputGroup from "react-bootstrap/InputGroup";

import { setMeetEvents, setSport, updateMeet } from "../../actions/meetSetupActions";
import {
  BUILT_IN_PRESETS,
  deleteSavedPreset,
  loadSavedPresets,
  makePreset,
  readPresetsFile,
  RulesPreset,
  savePresets,
} from "../../logic/presets";
import { getString } from "../../logic/strings";

import { Event, Language, Sport } from "../../types/dataTypes";
import { GlobalState, MeetState } from "../../types/stateTypes";

interface OwnProps {
  // Lets Meet Setup redraw the rules that a preset replaced.
  onChange: () => void;
}

interface StateProps {
  meet: MeetState;
  language: Language;
}

interface DispatchProps {
  setSport: (sport: Sport) => void;
  setMeetEvents: (sport: Sport, events: ReadonlyArray<Event>) => void;
  updateMeet: (changes: Partial<MeetState>) => void;
}

type Props = OwnProps & StateProps & DispatchProps;

interface InternalState {
  saved: Array<RulesPreset>;
  selected: string; // "built-in:<n>" or "saved:<name>".
  newName: string;
  message: string;
}

class RulesPresets extends React.Component<Props, InternalState> {
  fileInput = React.createRef<HTMLInputElement>();

  constructor(props: Props) {
    super(props);
    this.state = { saved: loadSavedPresets(), selected: "built-in:0", newName: "", message: "" };
  }

  getSelected = (): RulesPreset | undefined => {
    const [kind, key] = [
      this.state.selected.split(":")[0],
      this.state.selected.slice(this.state.selected.indexOf(":") + 1),
    ];
    if (kind === "built-in") return BUILT_IN_PRESETS[Number(key)];
    return this.state.saved.find((p) => p.name === key);
  };

  handleApply = () => {
    const preset = this.getSelected();
    if (preset === undefined) return;
    const { sport, meetEvents, ...rest } = preset.rules;
    const targetSport = sport ?? this.props.meet.sport;
    if (targetSport !== this.props.meet.sport) this.props.setSport(targetSport);
    if (meetEvents !== undefined) this.props.setMeetEvents(targetSport, meetEvents);
    if (Object.keys(rest).length > 0) this.props.updateMeet(rest);
    this.setState({
      message: getString("meet-setup.preset-applied", this.props.language).replace("{name}", preset.name),
    });
    this.props.onChange();
  };

  handleSave = () => {
    const name = this.state.newName.trim();
    if (name === "") return;
    const saved = savePresets([makePreset(name, this.props.meet)]);
    this.setState({
      saved,
      selected: "saved:" + name,
      newName: "",
      message: getString("meet-setup.preset-saved", this.props.language).replace("{name}", name),
    });
  };

  handleDelete = () => {
    const preset = this.getSelected();
    if (preset === undefined || !this.state.selected.startsWith("saved:")) return;
    this.setState({ saved: deleteSavedPreset(preset.name), selected: "built-in:0", message: "" });
  };

  handleExport = () => {
    const blob = new Blob([JSON.stringify(this.state.saved, null, 2)], { type: "application/json;charset=utf-8" });
    saveAs(blob, "openlifter-rules-presets.json");
  };

  handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file === undefined) return;
    const reader = new FileReader();
    reader.onload = () => {
      const presets = readPresetsFile(String(reader.result));
      const language = this.props.language;
      if (presets === null) {
        this.setState({ message: getString("meet-setup.preset-import-failed", language) });
        return;
      }
      this.setState({
        saved: savePresets(presets),
        selected: "saved:" + presets[0].name,
        message: getString("meet-setup.preset-imported", language).replace("{count}", String(presets.length)),
      });
    };
    reader.readAsText(file);
  };

  render() {
    const language = this.props.language;
    const selected = this.getSelected();
    const isSaved = this.state.selected.startsWith("saved:");

    return (
      <div style={{ marginBottom: "1rem" }}>
        <FormGroup>
          <Form.Label>
            <FormattedMessage id="meet-setup.presets" defaultMessage="Rules preset" />
          </Form.Label>
          <InputGroup>
            <FormControl
              as="select"
              className="custom-select"
              value={this.state.selected}
              onChange={(e: React.BaseSyntheticEvent) =>
                this.setState({ selected: e.currentTarget.value, message: "" })
              }
            >
              <optgroup label={getString("meet-setup.presets-built-in", language)}>
                {BUILT_IN_PRESETS.map((p, i) => (
                  <option key={p.name} value={"built-in:" + i}>
                    {p.name}
                  </option>
                ))}
              </optgroup>
              {this.state.saved.length > 0 && (
                <optgroup label={getString("meet-setup.presets-saved", language)}>
                  {this.state.saved.map((p) => (
                    <option key={p.name} value={"saved:" + p.name}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </FormControl>
            <InputGroup.Append>
              <Button variant="primary" onClick={this.handleApply}>
                <FormattedMessage id="meet-setup.preset-apply" defaultMessage="Apply" />
              </Button>
              {isSaved && (
                <Button variant="outline-danger" onClick={this.handleDelete}>
                  <FormattedMessage id="meet-setup.preset-delete" defaultMessage="Delete" />
                </Button>
              )}
            </InputGroup.Append>
          </InputGroup>
          <Form.Text className="text-muted">
            {selected?.source !== undefined ? selected.source + ". " : ""}
            <FormattedMessage
              id="meet-setup.presets-help"
              defaultMessage="A preset replaces only the rules it lists. Check them against your federation's current rulebook."
            />
          </Form.Text>
        </FormGroup>

        <FormGroup>
          <InputGroup size="sm">
            <FormControl
              placeholder={getString("meet-setup.preset-name-placeholder", language)}
              value={this.state.newName}
              onChange={(e: React.BaseSyntheticEvent) => this.setState({ newName: e.currentTarget.value })}
            />
            <InputGroup.Append>
              <Button variant="outline-secondary" onClick={this.handleSave} disabled={this.state.newName.trim() === ""}>
                <FormattedMessage id="meet-setup.preset-save" defaultMessage="Save current rules" />
              </Button>
              <Button variant="outline-secondary" onClick={this.handleExport} disabled={this.state.saved.length === 0}>
                <FormattedMessage id="meet-setup.preset-export" defaultMessage="Export" />
              </Button>
              <Button variant="outline-secondary" onClick={() => this.fileInput.current?.click()}>
                <FormattedMessage id="meet-setup.preset-import" defaultMessage="Import" />
              </Button>
            </InputGroup.Append>
          </InputGroup>
          <input
            ref={this.fileInput}
            type="file"
            accept=".json,application/json"
            style={{ display: "none" }}
            onChange={this.handleImport}
          />
          {this.state.message !== "" && <Form.Text>{this.state.message}</Form.Text>}
        </FormGroup>
      </div>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({ meet: state.meet, language: state.language });

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  setSport: (sport) => dispatch(setSport(sport)),
  setMeetEvents: (sport, events) => dispatch(setMeetEvents(sport, events)),
  updateMeet: (changes) => dispatch(updateMeet(changes)),
});

export default connect(mapStateToProps, mapDispatchToProps)(RulesPresets);

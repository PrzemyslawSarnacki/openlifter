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

// Sets up referee lights and the optional live relay, from the Lifting page.

import React from "react";
import { connect } from "react-redux";
import { Dispatch } from "redux";

import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import FormControl from "react-bootstrap/FormControl";
import InputGroup from "react-bootstrap/InputGroup";
import Modal from "react-bootstrap/Modal";

import { setTableInfo } from "../../actions/liftingActions";
import { getRelayStatus, subscribeRelayStatus } from "./RelayPublisher";
import {
  loadRelayConfig,
  makeCode,
  makeRefereeLink,
  makeViewerLink,
  normalizeDatabaseUrl,
  RECOMMENDED_RULES,
  RelayConfig,
  saveRelayConfig,
  SEATS,
} from "../../logic/relay";
import { getString } from "../../logic/strings";

import { Language, RefereeInput } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

interface OwnProps {
  show: boolean;
  close: () => void;
}

interface StateProps {
  refereeInput: RefereeInput;
  language: Language;
}

interface DispatchProps {
  setRefereeInput: (input: RefereeInput) => void;
}

type Props = OwnProps & StateProps & DispatchProps;

interface InternalState {
  config: RelayConfig | null;
  databaseUrl: string;
  apiKey: string;
  error: string;
  showHelp: boolean;
  copied: string;
}

const CopyLink: React.FC<{ label: string; link: string; onCopy: () => void; copied: boolean; copyText: string }> = (
  props,
) => (
  <InputGroup size="sm" style={{ marginBottom: 6 }}>
    <InputGroup.Prepend>
      <InputGroup.Text style={{ minWidth: 150 }}>{props.label}</InputGroup.Text>
    </InputGroup.Prepend>
    <FormControl readOnly value={props.link} onFocus={(e: React.FocusEvent<HTMLInputElement>) => e.target.select()} />
    <InputGroup.Append>
      <Button
        variant={props.copied ? "success" : "outline-secondary"}
        onClick={() => navigator.clipboard?.writeText(props.link).then(props.onCopy)}
      >
        {props.copyText}
      </Button>
    </InputGroup.Append>
  </InputGroup>
);

class LiveSetupModal extends React.Component<Props, InternalState> {
  unsubscribe: (() => void) | null = null;

  constructor(props: Props) {
    super(props);
    const config = loadRelayConfig();
    this.state = {
      config,
      databaseUrl: config?.databaseUrl ?? "",
      apiKey: config?.apiKey ?? "",
      error: "",
      showHelp: false,
      copied: "",
    };
  }

  componentDidMount() {
    this.unsubscribe = subscribeRelayStatus(() => this.forceUpdate());
  }

  componentWillUnmount() {
    if (this.unsubscribe) this.unsubscribe();
  }

  save = (config: RelayConfig | null) => {
    saveRelayConfig(config);
    this.setState({ config });
  };

  handleGoLive = () => {
    const databaseUrl = normalizeDatabaseUrl(this.state.databaseUrl);
    if (databaseUrl === null) {
      this.setState({ error: getString("live.bad-database", this.props.language) });
      return;
    }
    const old = this.state.config;
    // Keep the meet's codes, so links already shared keep working.
    const sameDatabase = old !== null && old.databaseUrl === databaseUrl;
    this.save({
      databaseUrl,
      apiKey: this.state.apiKey.trim(),
      meetCode: sameDatabase ? old.meetCode : makeCode(12),
      refereeKey: sameDatabase ? old.refereeKey : makeCode(16),
      live: true,
    });
    this.setState({ error: "" });
  };

  handleStop = () => {
    if (this.state.config !== null) this.save({ ...this.state.config, live: false });
    if (this.props.refereeInput === "relay") this.props.setRefereeInput("off");
  };

  handleForget = () => {
    this.save(null);
    this.setState({ databaseUrl: "", apiKey: "" });
    if (this.props.refereeInput === "relay") this.props.setRefereeInput("off");
  };

  renderLinks(config: RelayConfig) {
    const language = this.props.language;
    const copyText = getString("live.copy", language);
    const link = (key: string, label: string, url: string) => (
      <CopyLink
        key={key}
        label={label}
        link={url}
        copyText={copyText}
        copied={this.state.copied === key}
        onCopy={() => this.setState({ copied: key })}
      />
    );
    return (
      <>
        <h6>{getString("live.viewer-links", language)}</h6>
        {link("overlay", getString("live.view-overlay", language), makeViewerLink(config, "overlay"))}
        {link("announce", getString("announce.title", language), makeViewerLink(config, "announce"))}
        {link("results", getString("live.view-results", language), makeViewerLink(config, "results"))}
        <h6 style={{ marginTop: 12 }}>{getString("live.referee-links", language)}</h6>
        {SEATS.map((seat) =>
          link(
            "ref-" + seat,
            getString(
              seat === "left" ? "referee.left" : seat === "center" ? "referee.center" : "referee.right",
              language,
            ),
            makeRefereeLink(config, seat),
          ),
        )}
        <Form.Text className="text-muted">{getString("live.referee-links-private", language)}</Form.Text>
      </>
    );
  }

  render() {
    const language = this.props.language;
    const config = this.state.config;
    const status = getRelayStatus();
    const isLive = config !== null && config.live;

    return (
      <Modal show={this.props.show} onHide={this.props.close} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>{getString("live.title", language)}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group>
            <Form.Label>
              <strong>{getString("live.referee-input", language)}</strong>
            </Form.Label>
            <FormControl
              as="select"
              className="custom-select"
              value={this.props.refereeInput}
              onChange={(e: React.BaseSyntheticEvent) => this.props.setRefereeInput(e.currentTarget.value)}
            >
              <option value="off">{getString("live.referee-off", language)}</option>
              <option value="keyboard">{getString("live.referee-keyboard", language)}</option>
              <option value="relay" disabled={!isLive}>
                {getString("live.referee-phones", language)}
              </option>
            </FormControl>
            <Form.Text className="text-muted">
              {this.props.refereeInput === "keyboard"
                ? getString("live.referee-keyboard-help", language)
                : getString("live.referee-help", language)}
            </Form.Text>
          </Form.Group>

          <hr />
          <strong>{getString("live.relay", language)}</strong>
          <p className="text-muted" style={{ marginBottom: 8 }}>
            {getString("live.relay-intro", language)}
          </p>

          <Form.Group>
            <FormControl
              placeholder="https://your-meet-default-rtdb.europe-west1.firebasedatabase.app"
              value={this.state.databaseUrl}
              disabled={isLive}
              onChange={(e: React.BaseSyntheticEvent) => this.setState({ databaseUrl: e.currentTarget.value })}
            />
            <FormControl
              style={{ marginTop: 6 }}
              placeholder={getString("live.api-key-placeholder", language)}
              value={this.state.apiKey}
              disabled={isLive}
              onChange={(e: React.BaseSyntheticEvent) => this.setState({ apiKey: e.currentTarget.value })}
            />
          </Form.Group>
          {this.state.error !== "" && <Alert variant="danger">{this.state.error}</Alert>}
          {isLive && status.error !== "" && <Alert variant="warning">{status.error}</Alert>}
          {isLive && status.connected && <Alert variant="success">{getString("live.connected", language)}</Alert>}

          <div style={{ marginBottom: 12 }}>
            {!isLive ? (
              <Button onClick={this.handleGoLive} disabled={this.state.databaseUrl.trim() === ""}>
                {getString("live.go-live", language)}
              </Button>
            ) : (
              <Button variant="outline-danger" onClick={this.handleStop}>
                {getString("live.stop", language)}
              </Button>
            )}{" "}
            {config !== null && !isLive && (
              <Button variant="outline-secondary" onClick={this.handleForget}>
                {getString("live.forget", language)}
              </Button>
            )}{" "}
            <Button variant="link" onClick={() => this.setState({ showHelp: !this.state.showHelp })}>
              {getString("live.how-to", language)}
            </Button>
          </div>

          {this.state.showHelp && (
            <Alert variant="light" style={{ border: "1px solid #ddd" }}>
              <ol style={{ paddingLeft: 18, marginBottom: 8 }}>
                <li>{getString("live.help-1", language)}</li>
                <li>{getString("live.help-2", language)}</li>
                <li>{getString("live.help-3", language)}</li>
                <li>{getString("live.help-4", language)}</li>
              </ol>
              <FormControl
                as="textarea"
                rows={8}
                readOnly
                value={RECOMMENDED_RULES}
                style={{ fontFamily: "monospace" }}
              />
              <Form.Text className="text-muted">{getString("live.help-free", language)}</Form.Text>
            </Alert>
          )}

          {isLive && config !== null && this.renderLinks(config)}
        </Modal.Body>
      </Modal>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({
  refereeInput: state.lifting.refereeInput ?? "off",
  language: state.language,
});

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  setRefereeInput: (input) => dispatch(setTableInfo({ refereeInput: input })),
});

export default connect(mapStateToProps, mapDispatchToProps)(LiveSetupModal);

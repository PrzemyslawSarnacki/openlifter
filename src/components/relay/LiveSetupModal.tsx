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
import { openDisplayWindow } from "../../logic/displayWindows";
import { PUBLIC_SERVERS } from "../../logic/mqtt";
import {
  DEFAULT_RELAY_CONFIG,
  loadRelayConfig,
  makeCode,
  makeKioskLink,
  makeRefereeLink,
  makeViewerLink,
  normalizeDatabaseUrl,
  RECOMMENDED_RULES,
  RelayConfig,
  RelayKind,
  saveRelayConfig,
  SEATS,
} from "../../logic/relay";
import { makeSecret, makeSigningKeys } from "../../logic/relayCrypto";
import { getString } from "../../logic/strings";

import { Language, RefereeInput } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";
import LifterLinks from "./LifterLinks";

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
  kind: RelayKind;
  server: string;
  databaseUrl: string;
  apiKey: string;
  error: string;
  showHelp: boolean;
  copied: string;
  starting: boolean;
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
      kind: config?.kind ?? "public",
      server: config?.server ?? PUBLIC_SERVERS[0].url,
      databaseUrl: config?.databaseUrl ?? "",
      apiKey: config?.apiKey ?? "",
      error: "",
      showHelp: false,
      copied: "",
      starting: false,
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

  handleGoLive = async () => {
    const old = this.state.config;
    const base: RelayConfig = { ...DEFAULT_RELAY_CONFIG, ...(old ?? {}), live: true, kind: this.state.kind };
    // A meet keeps its keys while it uses the same relay, so links already
    // handed out keep working.
    let next: RelayConfig;
    if (this.state.kind === "public") {
      const same = old !== null && old.kind === "public" && old.server === this.state.server && old.signing !== null;
      next = same
        ? base
        : {
            ...base,
            server: this.state.server,
            room: makeCode(16),
            viewKey: makeSecret(),
            refereeKey: makeSecret(),
            lifterSecret: makeSecret(),
            signing: null,
          };
      if (next.signing === null) {
        this.setState({ starting: true });
        try {
          next = { ...next, signing: await makeSigningKeys() };
        } catch (e) {
          this.setState({ starting: false, error: getString("live.no-crypto", this.props.language) });
          return;
        }
      }
    } else {
      const databaseUrl = normalizeDatabaseUrl(this.state.databaseUrl);
      if (databaseUrl === null) {
        this.setState({ error: getString("live.bad-database", this.props.language) });
        return;
      }
      const same = old !== null && old.kind === "firebase" && old.databaseUrl === databaseUrl;
      next = same
        ? { ...base, apiKey: this.state.apiKey.trim() }
        : {
            ...base,
            databaseUrl,
            apiKey: this.state.apiKey.trim(),
            meetCode: makeCode(12),
            refereeKey: makeCode(16),
            lifterSecret: makeSecret(),
          };
    }
    if (next.lifterSecret === "") next = { ...next, lifterSecret: makeSecret() };
    // Referees' phones were in use before sharing stopped: use them again.
    const phones = next.refereePhones === true;
    next = { ...next, refereePhones: false };
    this.save(next);
    if (phones && this.props.refereeInput === "off") this.props.setRefereeInput("relay");
    this.setState({ error: "", starting: false });
  };

  handleStop = () => {
    const phones = this.props.refereeInput === "relay";
    if (this.state.config !== null) this.save({ ...this.state.config, live: false, refereePhones: phones });
    if (this.props.refereeInput === "relay") this.props.setRefereeInput("off");
  };

  handleForget = () => {
    this.save(null);
    this.setState({ databaseUrl: "", apiKey: "" });
    if (this.props.refereeInput === "relay") this.props.setRefereeInput("off");
  };

  setLifters = (lifters: boolean) => {
    if (this.state.config !== null) this.save({ ...this.state.config, lifters });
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
        {link("spectators", getString("spectators.title", language), makeViewerLink(config, "spectators"))}
        {link("lights", getString("lights.title", language), makeViewerLink(config, "lights"))}
        {link("results", getString("live.view-results", language), makeViewerLink(config, "results"))}
        <h6 style={{ marginTop: 12 }}>{getString("live.referee-links", language)}</h6>
        {this.props.refereeInput !== "relay" && (
          <Alert variant="warning">
            {getString("live.referee-phones-off", language)}{" "}
            <Button size="sm" variant="warning" onClick={() => this.props.setRefereeInput("relay")}>
              {getString("live.referee-phones-use", language)}
            </Button>
          </Alert>
        )}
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

        <h6 style={{ marginTop: 16 }}>{getString("live.lifters", language)}</h6>
        <Form.Check
          type="checkbox"
          id="live-lifters"
          checked={config.lifters}
          label={getString("live.lifters-check", language)}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => this.setLifters(e.currentTarget.checked)}
        />
        <Form.Text className="text-muted">{getString("live.lifters-help", language)}</Form.Text>
        {config.lifters && (
          <div style={{ marginTop: 8 }}>
            {link("kiosk", getString("live.kiosk", language), makeKioskLink(config))}
            <Form.Text className="text-muted">{getString("live.kiosk-help", language)}</Form.Text>
          </div>
        )}
        {config.lifters && (
          <Button
            variant="outline-primary"
            size="sm"
            style={{ marginTop: 8 }}
            onClick={() => openDisplayWindow("lifter-cards", "width=900,height=1000")}
          >
            {getString("live.print-lifter-cards", language)}
          </Button>
        )}
        {config.lifters && <LifterLinks config={config} />}
      </>
    );
  }

  renderRelayChoice() {
    const language = this.props.language;
    const isPublic = this.state.kind === "public";
    return (
      <>
        <Form.Check
          type="radio"
          id="relay-public"
          name="relay-kind"
          checked={isPublic}
          label={<strong>{getString("live.public", language)}</strong>}
          onChange={() => this.setState({ kind: "public", error: "" })}
        />
        {isPublic && (
          <div style={{ marginLeft: 24, marginBottom: 8 }}>
            <FormControl
              as="select"
              size="sm"
              className="custom-select"
              style={{ maxWidth: 260 }}
              value={this.state.server}
              onChange={(e: React.BaseSyntheticEvent) => this.setState({ server: e.currentTarget.value })}
            >
              {PUBLIC_SERVERS.map((s) => (
                <option key={s.url} value={s.url}>
                  {getString("live.public-server", language).replace("{name}", s.name)}
                </option>
              ))}
            </FormControl>
            <Form.Text className="text-muted">{getString("live.public-help", language)}</Form.Text>
          </div>
        )}
        <Form.Check
          type="radio"
          id="relay-firebase"
          name="relay-kind"
          checked={!isPublic}
          label={<strong>{getString("live.firebase", language)}</strong>}
          onChange={() => this.setState({ kind: "firebase", error: "" })}
        />
        {!isPublic && (
          <div style={{ marginLeft: 24 }}>
            <Form.Text className="text-muted" style={{ marginBottom: 6 }}>
              {getString("live.firebase-help", language)}
            </Form.Text>
            <FormControl
              placeholder="https://your-meet-default-rtdb.europe-west1.firebasedatabase.app"
              value={this.state.databaseUrl}
              onChange={(e: React.BaseSyntheticEvent) => this.setState({ databaseUrl: e.currentTarget.value })}
            />
            <FormControl
              style={{ marginTop: 6 }}
              placeholder={getString("live.api-key-placeholder", language)}
              value={this.state.apiKey}
              onChange={(e: React.BaseSyntheticEvent) => this.setState({ apiKey: e.currentTarget.value })}
            />
            <Button variant="link" size="sm" onClick={() => this.setState({ showHelp: !this.state.showHelp })}>
              {getString("live.how-to", language)}
            </Button>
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
          </div>
        )}
      </>
    );
  }

  render() {
    const language = this.props.language;
    const config = this.state.config;
    const status = getRelayStatus();
    const isLive = config !== null && config.live;
    const canGoLive = this.state.kind === "public" || this.state.databaseUrl.trim() !== "";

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

          {!isLive && this.renderRelayChoice()}
          {this.state.error !== "" && <Alert variant="danger">{this.state.error}</Alert>}
          {isLive && status.error !== "" && <Alert variant="warning">{status.error}</Alert>}
          {isLive && (
            <Alert variant={status.connected ? "success" : "secondary"}>
              {getString(status.connected ? "live.connected" : "live.connecting-relay", language)}
            </Alert>
          )}

          <div style={{ margin: "12px 0" }}>
            {!isLive ? (
              <Button onClick={this.handleGoLive} disabled={!canGoLive || this.state.starting}>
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
            )}
          </div>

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

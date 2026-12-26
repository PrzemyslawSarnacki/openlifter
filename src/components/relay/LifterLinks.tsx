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

// Each lifter's own declaration link, to copy or share with them one by one,
// for example by text message, instead of a printed QR card.

import React from "react";
import { connect } from "react-redux";

import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import FormControl from "react-bootstrap/FormControl";

import { makeLifterLink, RelayConfig } from "../../logic/relay";
import { deriveLifterSecret } from "../../logic/relayCrypto";
import { getString } from "../../logic/strings";
import { Entry, Language } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

interface OwnProps {
  config: RelayConfig;
}

interface StateProps {
  entries: ReadonlyArray<Entry>;
  meetName: string;
  language: Language;
}

type Props = OwnProps & StateProps;

interface InternalState {
  shown: boolean;
  links: { [id: number]: string };
  search: string;
  copied: number | null;
}

class LifterLinks extends React.Component<Props, InternalState> {
  state: InternalState = { shown: false, links: {}, search: "", copied: null };

  show = async () => {
    this.setState({ shown: true });
    const { config, entries } = this.props;
    const links: { [id: number]: string } = {};
    for (const entry of entries) {
      links[entry.id] = makeLifterLink(config, entry.id, await deriveLifterSecret(config.lifterSecret, entry.id));
    }
    this.setState({ links });
  };

  copy = (entry: Entry) => {
    const link = this.state.links[entry.id];
    if (link === undefined) return;
    navigator.clipboard?.writeText(link).then(() => this.setState({ copied: entry.id }));
  };

  share = (entry: Entry) => {
    const link = this.state.links[entry.id];
    if (link === undefined) return;
    const text = getString("live.share-text", this.props.language)
      .replace("{name}", entry.name)
      .replace("{meet}", this.props.meetName);
    navigator.share({ title: this.props.meetName, text, url: link }).catch(() => undefined);
  };

  render() {
    const { language, entries } = this.props;
    if (!this.state.shown) {
      return (
        <Button variant="outline-primary" size="sm" style={{ marginTop: 8, marginLeft: 8 }} onClick={this.show}>
          {getString("live.lifter-links-show", language)}
        </Button>
      );
    }
    const canShare = typeof navigator.share === "function";
    const search = this.state.search.trim().toLowerCase();
    const shown = [...entries]
      .filter((e) => e.name.toLowerCase().includes(search))
      .sort((a, b) => a.flight.localeCompare(b.flight) || a.name.localeCompare(b.name));
    return (
      <div style={{ marginTop: 12 }}>
        <h6>{getString("live.lifter-links", language)}</h6>
        <Form.Text className="text-muted" style={{ marginBottom: 6 }}>
          {getString("live.lifter-links-help", language)}
        </Form.Text>
        <FormControl
          size="sm"
          placeholder={getString("live.lifter-links-search", language)}
          value={this.state.search}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => this.setState({ search: e.currentTarget.value })}
          style={{ marginBottom: 6 }}
        />
        <div style={{ maxHeight: 300, overflowY: "auto" }}>
          {shown.map((entry) => {
            const ready = this.state.links[entry.id] !== undefined;
            return (
              <div
                key={entry.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "3px 0",
                  borderBottom: "1px solid #eee",
                }}
              >
                <span style={{ flex: "1 1 auto" }}>
                  {entry.name}
                  <span className="text-muted"> · {entry.flight}</span>
                </span>
                <Button
                  size="sm"
                  disabled={!ready}
                  variant={this.state.copied === entry.id ? "success" : "outline-secondary"}
                  onClick={() => this.copy(entry)}
                >
                  {getString(this.state.copied === entry.id ? "live.copied" : "live.copy", language)}
                </Button>
                {canShare && (
                  <Button size="sm" disabled={!ready} variant="outline-primary" onClick={() => this.share(entry)}>
                    {getString("live.share", language)}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }
}

export default connect(
  (state: GlobalState): StateProps => ({
    entries: state.registration.entries,
    meetName: state.meet.name,
    language: state.language,
  }),
)(LifterLinks);

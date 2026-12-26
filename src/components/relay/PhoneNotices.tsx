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

// Tells the table, for a short while, about attempts lifters declared from
// their phones: the attempt cell changed without anyone at the table typing.

import React from "react";
import { connect } from "react-redux";

import Alert from "react-bootstrap/Alert";

import Button from "react-bootstrap/Button";

import {
  decideApproval,
  getPendingApprovals,
  getPhoneNotices,
  subscribePendingApprovals,
  subscribePhoneNotices,
} from "./RelayPublisher";
import { attemptKg, isBodyweightAttempt } from "../../logic/sport";
import { getString, localizeLift } from "../../logic/strings";
import { displayWeight, kg2lbs } from "../../logic/units";

import { GlobalState } from "../../types/stateTypes";

const SHOWN_MS = 20_000;

class PhoneNotices extends React.Component<{ state: GlobalState }> {
  unsubscribe: (() => void) | null = null;
  unsubscribeApprovals: (() => void) | null = null;
  ticker: number | undefined;

  componentDidMount() {
    this.unsubscribe = subscribePhoneNotices(() => this.forceUpdate());
    this.unsubscribeApprovals = subscribePendingApprovals(() => this.forceUpdate());
    this.ticker = window.setInterval(() => this.forceUpdate(), 5000);
  }

  componentWillUnmount() {
    if (this.unsubscribe) this.unsubscribe();
    if (this.unsubscribeApprovals) this.unsubscribeApprovals();
    window.clearInterval(this.ticker);
  }

  weightText = (storedKg: number): string => {
    const { meet, language } = this.props.state;
    if (isBodyweightAttempt(storedKg)) return getString("lifter.bodyweight-short", language);
    const kg = attemptKg(storedKg);
    return displayWeight(meet.inKg ? kg : kg2lbs(kg), language) + (meet.inKg ? " kg" : " lb");
  };

  render() {
    const { state } = this.props;
    const language = state.language;
    const entryOf = (id: number) => {
      const entry = state.registration.entries[state.registration.lookup[id]];
      return entry !== undefined && entry.id === id ? entry : undefined;
    };
    const approvals = getPendingApprovals();
    const recent = getPhoneNotices().filter((n) => n.ok && Date.now() - n.atMs < SHOWN_MS);
    if (recent.length === 0 && approvals.length === 0) return null;
    return (
      <div style={{ margin: "4px 0" }}>
        {approvals.length > 0 && (
          <Alert variant="warning" style={{ padding: "6px 12px", marginBottom: 4 }}>
            <strong>{getString("lifting.approval-title", language)}</strong>
            {approvals.map((a) => {
              const entry = entryOf(a.entryId);
              if (entry === undefined) return null;
              return (
                <div key={`${a.entryId}-${a.declaration.at}`} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span style={{ flex: "1 1 auto" }}>
                    {getString("lifting.approval-row", language)
                      .replace("{name}", entry.name)
                      .replace("{lift}", localizeLift(a.declaration.lift, language))
                      .replace("{attempt}", String(a.declaration.attempt))
                      .replace("{weight}", this.weightText(a.storedKg))}
                  </span>
                  <Button size="sm" variant="success" onClick={() => decideApproval(a, true)}>
                    {getString("lifting.approve", language)}
                  </Button>
                  <Button size="sm" variant="outline-danger" onClick={() => decideApproval(a, false)}>
                    {getString("lifting.refuse", language)}
                  </Button>
                </div>
              );
            })}
          </Alert>
        )}
        {recent.map((n) => {
          const entry = entryOf(n.entryId);
          if (entry === undefined) return null;
          return (
            <Alert key={`${n.entryId}-${n.atMs}`} variant="info" style={{ padding: "4px 12px", marginBottom: 4 }}>
              {getString(n.declined ? "lifting.phone-declined" : "lifting.phone-declared", language)
                .replace("{name}", entry.name)
                .replace("{lift}", localizeLift(n.lift, language))
                .replace("{attempt}", String(n.attempt))
                .replace("{weight}", this.weightText(n.storedKg))}
            </Alert>
          );
        })}
      </div>
    );
  }
}

export default connect((state: GlobalState) => ({ state }))(PhoneNotices);

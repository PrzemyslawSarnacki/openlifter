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

import { getPhoneNotices, subscribePhoneNotices } from "./RelayPublisher";
import { attemptKg, isBodyweightAttempt } from "../../logic/sport";
import { getString, localizeLift } from "../../logic/strings";
import { displayWeight, kg2lbs } from "../../logic/units";

import { GlobalState } from "../../types/stateTypes";

const SHOWN_MS = 20_000;

class PhoneNotices extends React.Component<{ state: GlobalState }> {
  unsubscribe: (() => void) | null = null;
  ticker: number | undefined;

  componentDidMount() {
    this.unsubscribe = subscribePhoneNotices(() => this.forceUpdate());
    this.ticker = window.setInterval(() => this.forceUpdate(), 5000);
  }

  componentWillUnmount() {
    if (this.unsubscribe) this.unsubscribe();
    window.clearInterval(this.ticker);
  }

  render() {
    const { state } = this.props;
    const language = state.language;
    const recent = getPhoneNotices().filter((n) => n.ok && Date.now() - n.atMs < SHOWN_MS);
    if (recent.length === 0) return null;
    return (
      <div style={{ margin: "4px 0" }}>
        {recent.map((n) => {
          const entry = state.registration.entries[state.registration.lookup[n.entryId]];
          if (entry === undefined) return null;
          const stored = n.storedKg;
          const kg = attemptKg(stored);
          const weight = isBodyweightAttempt(stored)
            ? getString("lifter.bodyweight-short", language)
            : displayWeight(state.meet.inKg ? kg : kg2lbs(kg), language) + (state.meet.inKg ? " kg" : " lb");
          return (
            <Alert key={`${n.entryId}-${n.atMs}`} variant="info" style={{ padding: "4px 12px", marginBottom: 4 }}>
              {getString("lifting.phone-declared", language)
                .replace("{name}", entry.name)
                .replace("{lift}", localizeLift(n.lift, language))
                .replace("{attempt}", String(n.attempt))
                .replace("{weight}", weight)}
            </Alert>
          );
        })}
      </div>
    );
  }
}

export default connect((state: GlobalState) => ({ state }))(PhoneNotices);

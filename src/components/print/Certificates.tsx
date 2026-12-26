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

// Podium certificates: one page for each of the top three in every category,
// to print on A4 landscape.

import React from "react";
import { connect } from "react-redux";

import Button from "react-bootstrap/Button";

import { describeMeet } from "./MeetHeader";
import { getLifterResults, getPodium, LifterResult } from "../results/lifterResults";
import { describeResult } from "./resultText";
import { getString } from "../../logic/strings";
import { displayPlaceOrdinal } from "../../logic/units";

import { Entry, Language } from "../../types/dataTypes";
import { GlobalState, MeetState } from "../../types/stateTypes";

import styles from "./Print.module.scss";

interface StateProps {
  meet: MeetState;
  podium: Array<LifterResult>;
  language: Language;
}

// "1st", "2nd" and so on in English; the app's usual place display elsewhere.
const certificatePlace = (place: number, entry: Entry, language: Language): string => {
  if (language !== "en") return displayPlaceOrdinal(place, entry, language);
  const tens = place % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ["th", "st", "nd", "rd"][place % 10] ?? "th";
  return place + suffix;
};

class Certificates extends React.Component<StateProps> {
  componentDidMount() {
    document.body.style.background = "#e9ecef";
  }

  render() {
    const { meet, podium, language } = this.props;
    const placeTemplate = getString("print.certificate-place", language);
    return (
      <div>
        <style>{"@page { size: A4 landscape; margin: 0; }"}</style>
        <div className={styles.screenOnly}>
          <Button onClick={() => window.print()} disabled={podium.length === 0}>
            {getString("print.print-button", language)}
          </Button>
          <span>
            {podium.length === 0
              ? getString("print.no-results", language)
              : getString("print.certificate-count", language).replace("{count}", String(podium.length))}
          </span>
        </div>
        {podium.map((r) => (
          <div key={r.entry.id + "-" + r.title} className={styles.certificate}>
            <div className={styles.heading}>{getString("print.certificate-heading", language)}</div>
            <div className={styles.place}>
              {placeTemplate.replace("{place}", certificatePlace(r.place ?? 0, r.entry, language))}
            </div>
            <div className={styles.category}>{r.title}</div>
            <div className={styles.name}>{r.entry.name}</div>
            <div className={styles.result}>{describeResult(meet, r, language)}</div>
            <div className={styles.meet}>
              <strong>{meet.name}</strong>
              <br />
              {describeMeet(meet)}
            </div>
            <div className={styles.signature}>{getString("print.certificate-signature", language)}</div>
          </div>
        ))}
      </div>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({
  meet: state.meet,
  podium: getPodium(getLifterResults(state.registration.entries, state.meet, state.language)),
  language: state.language,
});

export default connect(mapStateToProps)(Certificates);

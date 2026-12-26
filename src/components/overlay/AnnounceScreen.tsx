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

// The warm-up room screen: who is lifting, who is on deck and who is in the
// hole, large enough to read from across the room. It opens in its own window
// from the Lifting page and follows it, like the stream overlay.

import React from "react";
import { connect } from "react-redux";

import DeclarationClocks from "../lifting/DeclarationClocks";
import FollowSavedMeet from "./FollowSavedMeet";
import { getUpcomingLifters, UpcomingLifter } from "../../logic/overlay";
import { getString } from "../../logic/strings";

import { Language } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

import styles from "./AnnounceScreen.module.scss";

interface OwnProps {
  // Live viewers get the meet from the relay instead of this browser.
  followSavedMeet?: boolean;
}

interface StateProps {
  lifters: Array<UpcomingLifter>;
  meetName: string;
  language: Language;
}

type Props = OwnProps & StateProps;

class AnnounceScreen extends React.Component<Props> {
  componentDidMount() {
    document.body.style.background = "#0f1115";
    document.title = "OpenLifter · " + getString("announce.title", this.props.language);
  }

  render() {
    const { lifters, language } = this.props;
    const labels = [
      getString("announce.now-lifting", language),
      getString("announce.on-deck", language),
      getString("announce.in-the-hole", language),
    ];

    return (
      <div className={styles.page}>
        {this.props.followSavedMeet !== false && <FollowSavedMeet />}
        <div className={styles.meetName}>{this.props.meetName}</div>
        {lifters.length === 0 && <div className={styles.empty}>{getString("announce.nobody", language)}</div>}
        {lifters.map((lifter, i) => (
          <div key={i} className={i === 0 ? styles.current : styles.upcoming}>
            <div className={styles.label}>{labels[i]}</div>
            <div className={styles.row}>
              <div className={styles.who}>
                <div className={styles.name}>{lifter.name}</div>
                <div className={styles.details}>
                  {lifter.liftLine}
                  {lifter.details !== "" ? " · " + lifter.details : ""}
                </div>
              </div>
              <div className={styles.weight}>{lifter.weight !== "" ? lifter.weight : "–"}</div>
            </div>
          </div>
        ))}
        <div className={styles.clocks}>
          <DeclarationClocks variant="overlay" />
        </div>
      </div>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({
  lifters: getUpcomingLifters(state),
  meetName: state.meet.name,
  language: state.language,
});

export default connect(mapStateToProps)(AnnounceScreen);

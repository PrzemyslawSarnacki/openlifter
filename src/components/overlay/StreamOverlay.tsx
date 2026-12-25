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

// A lower-third for livestreams: who is lifting, what, and how they stand.
//
// It opens in its own window from the Lifting page and is captured by
// streaming software such as OBS, which keys out the plain background.
// The window doesn't save anything itself: whenever the Lifting page saves
// the meet to the browser, the overlay reads that copy and redraws.

import React from "react";
import { connect } from "react-redux";
import { FormattedMessage } from "react-intl";

import { overwriteStore } from "../../actions/globalActions";
import DeclarationClocks from "../lifting/DeclarationClocks";
import { getOverlayInfo, OverlayInfo, readPersistedState } from "../../logic/overlay";
import { getString } from "../../logic/strings";

import { Language } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";
import { Dispatch } from "redux";

import styles from "./StreamOverlay.module.scss";

// The redux-persist key that holds the saved meet.
const PERSIST_KEY = "persist:root";

// Background colours a viewer can choose with "?overlay&bg=...".
// Green suits a Chroma Key filter; transparent suits a browser source.
const BACKGROUNDS: { [name: string]: string } = {
  green: "#00b140",
  blue: "#0047bb",
  magenta: "#ff00ff",
  black: "#000000",
  transparent: "transparent",
};

const HINT_SECONDS = 8;

interface StateProps {
  info: OverlayInfo | null;
  language: Language;
}

interface DispatchProps {
  overwriteStore: (state: GlobalState) => void;
}

type Props = StateProps & DispatchProps;

interface InternalState {
  showHint: boolean;
}

class StreamOverlay extends React.Component<Props, InternalState> {
  hintTimer: number | undefined = undefined;

  constructor(props: Props) {
    super(props);
    this.state = { showHint: true };
  }

  componentDidMount() {
    const params = new URLSearchParams(window.location.search);
    const background = BACKGROUNDS[params.get("bg") ?? "green"] ?? BACKGROUNDS.green;
    document.body.style.background = background;
    document.title = "OpenLifter Stream Overlay";

    window.addEventListener("storage", this.handleStorage);
    this.hintTimer = window.setTimeout(() => this.setState({ showHint: false }), HINT_SECONDS * 1000);
  }

  componentWillUnmount() {
    window.removeEventListener("storage", this.handleStorage);
    window.clearTimeout(this.hintTimer);
  }

  // Another window saved the meet: show what it saved.
  handleStorage = (event: StorageEvent) => {
    if (event.key !== PERSIST_KEY) return;
    const state = readPersistedState(event.newValue);
    if (state !== null) this.props.overwriteStore(state as GlobalState);
  };

  render() {
    const { info, language } = this.props;

    return (
      <div className={styles.page}>
        {this.state.showHint && (
          <div className={styles.hint}>
            <FormattedMessage
              id="overlay.setup-hint"
              defaultMessage="Stream overlay: capture this window in OBS and add a Chroma Key filter to remove the green. It follows the Lifting page in the other window. This note disappears in a few seconds."
            />
          </div>
        )}

        <DeclarationClocks variant="overlay" />

        {info !== null && info.next !== null && (
          <div className={styles.next}>
            <span className={styles.label}>{getString("overlay.next", language)}</span>
            {info.next.name}
            {info.next.weight !== "" ? ` · ${info.next.weight}` : ""}
          </div>
        )}

        {info !== null && (
          <div className={styles.bar}>
            <div className={styles.who}>
              <div className={styles.name}>{info.name}</div>
              {info.details !== "" && <div className={styles.details}>{info.details}</div>}
            </div>

            <div className={styles.lift}>
              <div className={styles.liftLine}>{info.liftLine}</div>
              <div className={styles.attempts}>
                {info.attempts.map((attempt, i) => {
                  const classes = [styles.attempt];
                  if (attempt.status === 1) classes.push(styles.good);
                  if (attempt.status === -1) classes.push(styles.missed);
                  if (attempt.isCurrent) classes.push(styles.current);
                  return (
                    <div key={i} className={classes.join(" ")}>
                      {attempt.text !== "" ? attempt.text : "–"}
                    </div>
                  );
                })}
              </div>
            </div>

            {(info.total !== "" || info.place !== null) && (
              <div className={styles.stats}>
                {info.total !== "" && (
                  <div className={styles.stat}>
                    <div className={styles.label}>{getString("overlay.total", language)}</div>
                    <div className={styles.value}>{info.total}</div>
                  </div>
                )}
                {info.place !== null && (
                  <div className={styles.stat}>
                    <div className={styles.label}>{getString("overlay.place", language)}</div>
                    <div className={styles.value}>{info.place}</div>
                  </div>
                )}
              </div>
            )}

            <div className={styles.weight}>{info.weight !== "" ? info.weight : "–"}</div>
          </div>
        )}
      </div>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({
  info: getOverlayInfo(state),
  language: state.language,
});

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  overwriteStore: (state: GlobalState) => dispatch(overwriteStore(state)),
});

export default connect(mapStateToProps, mapDispatchToProps)(StreamOverlay);

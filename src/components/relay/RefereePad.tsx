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

// A referee's phone: two big buttons, white for good and red for no lift,
// for the lifter on the platform. The decision goes to the scoring computer
// through the optional relay.

import React from "react";
import { connect } from "react-redux";
import { Dispatch } from "redux";

import { overwriteStore } from "../../actions/globalActions";
import { getOverlayInfo, OverlayInfo } from "../../logic/overlay";
import { makeStateFromRelay, readLinkParams } from "../../logic/relay";
import { FollowerConnection, startFollower } from "../../logic/relayConnection";
import { getString } from "../../logic/strings";

import { RefereeDecision } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

import styles from "./RefereePad.module.scss";

interface StateProps {
  state: GlobalState;
  info: OverlayInfo | null;
}

interface DispatchProps {
  show: (state: GlobalState) => void;
}

type Props = StateProps & DispatchProps;

interface InternalState {
  received: boolean;
  sent: { attemptKey: string; decision: RefereeDecision } | null;
  error: string;
}

class RefereePad extends React.Component<Props, InternalState> {
  params = readLinkParams(window.location.search, window.location.hash);
  connection: FollowerConnection | null = null;

  constructor(props: Props) {
    super(props);
    this.state = { received: false, sent: null, error: "" };
  }

  componentDidMount() {
    // A different link opened in this tab: start over with its keys.
    window.addEventListener("hashchange", () => window.location.reload());
    document.body.style.background = "#0f1115";
    const params = this.params;
    if (params === null) return;
    this.connection = startFollower(
      params,
      (tree) => {
        if (tree === null) return;
        this.props.show(makeStateFromRelay(tree, this.props.state));
        if (!this.state.received) this.setState({ received: true });
      },
      (status) => status.error !== "" && this.setState({ error: status.error }),
    );
  }

  componentWillUnmount() {
    if (this.connection) this.connection.close();
  }

  decide = async (decision: RefereeDecision) => {
    const params = this.params;
    const info = this.props.info;
    if (params === null || params.seat === null || params.refereeKey === "" || info === null) return;
    try {
      if (this.connection === null) return;
      await this.connection.sendReferee(params.seat, { decision, attemptKey: info.attemptKey, at: Date.now() });
      this.setState({ sent: { attemptKey: info.attemptKey, decision }, error: "" });
    } catch (e) {
      this.setState({ error: String(e instanceof Error ? e.message : e) });
    }
  };

  render() {
    const language = this.props.state.language;
    const params = this.params;
    if (params === null || params.seat === null || params.refereeKey === "") {
      return <div className={styles.message}>{getString("live.bad-link", language)}</div>;
    }
    const seatName = getString(
      params.seat === "left" ? "referee.left" : params.seat === "center" ? "referee.center" : "referee.right",
      language,
    );
    const info = this.props.info;
    const sent = this.state.sent !== null && info !== null && this.state.sent.attemptKey === info.attemptKey;
    // The scoring computer only listens to phones when told to.
    const listening = this.props.state.lifting.refereeInput === "relay";

    return (
      <div className={styles.pad}>
        <div className={styles.seat}>{seatName}</div>
        {!this.state.received && <div className={styles.message}>{getString("live.connecting", language)}</div>}
        {this.state.received && info === null && (
          <div className={styles.message}>{getString("announce.nobody", language)}</div>
        )}
        {info !== null && (
          <>
            <div className={styles.lifter}>
              <div className={styles.name}>{info.name}</div>
              <div>
                {info.liftLine} · {info.weight}
              </div>
            </div>
            <button
              type="button"
              className={`${styles.button} ${styles.good} ${
                sent && this.state.sent?.decision === "good" ? styles.chosen : ""
              }`}
              disabled={!listening}
              onClick={() => this.decide("good")}
            >
              {getString("referee.good", language)}
            </button>
            <button
              type="button"
              className={`${styles.button} ${styles.bad} ${
                sent && this.state.sent?.decision === "bad" ? styles.chosen : ""
              }`}
              disabled={!listening}
              onClick={() => this.decide("bad")}
            >
              {getString("referee.no-lift", language)}
            </button>
            {listening ? (
              <div className={styles.message}>{sent ? getString("referee.sent", language) : " "}</div>
            ) : (
              <div className={styles.warning}>{getString("referee.not-listening", language)}</div>
            )}
          </>
        )}
        {this.state.error !== "" && <div className={styles.error}>{this.state.error}</div>}
      </div>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({ state, info: getOverlayInfo(state) });

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  show: (state) => dispatch(overwriteStore(state)),
});

export default connect(mapStateToProps, mapDispatchToProps)(RefereePad);

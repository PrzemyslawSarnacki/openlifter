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

// Publishes the meet to the optional live relay while it is switched on, and
// passes referee decisions from the referees' phones to the Lifting page.
// Without a relay set up, it does nothing.

import React from "react";
import { connect } from "react-redux";
import { Dispatch } from "redux";

import { refereeDecision } from "../../actions/liftingActions";
import { getOverlayInfo } from "../../logic/overlay";
import {
  diffPieces,
  followPath,
  loadRelayConfig,
  makePublishedPieces,
  readRelayDecision,
  RelayAuth,
  RelayConfig,
  relayWrite,
  SEATS,
  subscribeRelayConfig,
} from "../../logic/relay";

import { RefereeDecision } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

// How often changes are sent, at most.
const PUBLISH_EVERY_MS = 1000;

export type RelayStatus = { connected: boolean; error: string; lastPublishMs: number | null };
let status: RelayStatus = { connected: false, error: "", lastPublishMs: null };
const statusListeners = new Set<() => void>();
const setStatus = (changes: Partial<RelayStatus>) => {
  status = { ...status, ...changes };
  statusListeners.forEach((l) => l());
};
export const getRelayStatus = (): RelayStatus => status;
export const subscribeRelayStatus = (l: () => void): (() => void) => {
  statusListeners.add(l);
  return () => statusListeners.delete(l);
};

interface StateProps {
  state: GlobalState;
}

interface DispatchProps {
  decide: (seat: number, decision: RefereeDecision, attemptKey: string) => void;
}

type Props = StateProps & DispatchProps;

class RelayPublisher extends React.Component<Props> {
  config: RelayConfig | null = null;
  auth: RelayAuth | null = null;
  published = new Map<string, string>();
  timer: number | undefined = undefined;
  busy = false;
  stopFollowing: (() => void) | null = null;
  seenDecisions = new Map<string, number>(); // Seat to the time of its last decision.
  unsubscribe: (() => void) | null = null;

  componentDidMount() {
    this.unsubscribe = subscribeRelayConfig(this.restart);
    this.restart();
  }

  componentWillUnmount() {
    this.stop();
    if (this.unsubscribe) this.unsubscribe();
  }

  componentDidUpdate(prev: Props) {
    if (prev.state.lifting.refereeInput !== this.props.state.lifting.refereeInput) this.restart();
  }

  stop = () => {
    window.clearInterval(this.timer);
    this.timer = undefined;
    if (this.stopFollowing) this.stopFollowing();
    this.stopFollowing = null;
    setStatus({ connected: false });
  };

  restart = () => {
    this.stop();
    const config = loadRelayConfig();
    this.config = config;
    if (config === null || !config.live) return;
    if (this.auth === null || this.auth.apiKey !== config.apiKey.trim()) this.auth = new RelayAuth(config.apiKey);
    this.published = new Map();
    this.claimMeet().then(() => {
      this.timer = window.setInterval(this.publish, PUBLISH_EVERY_MS);
      this.publish();
    });

    if (this.props.state.lifting.refereeInput === "relay") {
      this.stopFollowing = followPath(
        config.databaseUrl,
        `meets/${config.meetCode}/refs/${config.refereeKey}`,
        this.auth,
        this.handleDecisions,
        (error) => error !== "" && setStatus({ error }),
      );
    }
  };

  // With sign-in, the first device to publish a meet becomes its owner.
  claimMeet = async () => {
    const config = this.config;
    if (config === null || this.auth === null || this.auth.apiKey === "") return;
    try {
      await this.auth.token();
      await relayWrite(config, this.auth, "PUT", `meets/${config.meetCode}/owner`, this.auth.uid);
    } catch (e) {
      // Already owned, by this device from an earlier session or by another.
    }
  };

  publish = async () => {
    const config = this.config;
    if (config === null || this.auth === null || this.busy) return;
    const { patch, published } = diffPieces(this.published, makePublishedPieces(this.props.state));
    if (Object.keys(patch).length === 0) return;
    this.busy = true;
    try {
      await relayWrite(config, this.auth, "PATCH", `meets/${config.meetCode}/state`, patch);
      this.published = published;
      setStatus({ connected: true, error: "", lastPublishMs: Date.now() });
    } catch (e) {
      setStatus({ connected: false, error: String(e instanceof Error ? e.message : e) });
    } finally {
      this.busy = false;
    }
  };

  // New decisions from the referees' phones, for the attempt that is up.
  handleDecisions = (tree: { [seat: string]: unknown } | null) => {
    const info = getOverlayInfo(this.props.state);
    if (tree === null || info === null) return;
    SEATS.forEach((seat, index) => {
      const decision = readRelayDecision(tree[seat]);
      if (decision === null || decision.attemptKey !== info.attemptKey) return;
      if (this.seenDecisions.get(seat) === decision.at) return;
      this.seenDecisions.set(seat, decision.at);
      this.props.decide(index, decision.decision, decision.attemptKey);
    });
  };

  render() {
    return null;
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({ state });

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  decide: (seat, decision, attemptKey) => dispatch(refereeDecision(seat, decision, attemptKey)),
});

export default connect(mapStateToProps, mapDispatchToProps)(RelayPublisher);

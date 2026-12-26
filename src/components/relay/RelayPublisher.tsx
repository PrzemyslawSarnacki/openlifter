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

// Publishes the meet to the optional live relay while it is switched on,
// passes referee decisions from the referees' phones to the Lifting page,
// and puts in attempts that lifters declare from their phones, when they
// follow the meet's rules. Without a relay set up, it does nothing.

import React from "react";
import { connect } from "react-redux";
import { Dispatch } from "redux";

import { declineAttempt, enterAttempt, refereeDecision } from "../../actions/liftingActions";
import {
  checkPhoneDeclaration,
  DeclarationReply,
  PhoneDeclaration,
  readPhoneDeclaration,
} from "../../logic/declarations";
import { getOverlayInfo } from "../../logic/overlay";
import {
  diffPieces,
  loadRelayConfig,
  makePublishedPieces,
  RelayConfig,
  RelayDecision,
  Seat,
  SEATS,
  subscribeRelayConfig,
} from "../../logic/relay";
import { HostConnection, startHost } from "../../logic/relayConnection";

import { Lift, RefereeDecision } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

// How often changes are sent, at most.
const PUBLISH_EVERY_MS = 1000;

// The public relay sends the whole meet again this often, so a server that
// lost something, or a stray message, doesn't stay wrong for long.
const REPUBLISH_ALL_EVERY_MS = 60_000;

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

// Who declared what from their phone, for the Lifting page to show.
export type PhoneDeclarationNotice = {
  entryId: number;
  lift: Lift;
  attempt: number;
  storedKg: number; // What was declared, as stored.
  ok: boolean;
  atMs: number;
  declined?: boolean; // The lifter passed the attempt.
};
let notices: Array<PhoneDeclarationNotice> = [];
const noticeListeners = new Set<() => void>();
export const getPhoneNotices = (): Array<PhoneDeclarationNotice> => notices;
export const subscribePhoneNotices = (l: () => void): (() => void) => {
  noticeListeners.add(l);
  return () => noticeListeners.delete(l);
};
const addNotice = (notice: PhoneDeclarationNotice) => {
  notices = [notice, ...notices].slice(0, 5);
  noticeListeners.forEach((l) => l());
};

// Declarations between the usual steps, waiting for the table to approve.
export type PendingApproval = {
  entryId: number;
  declaration: PhoneDeclaration;
  storedKg: number;
  receivedMs: number; // When it arrived: the clock is checked as of then.
};
let approvals: Array<PendingApproval> = [];
const approvalListeners = new Set<() => void>();
export const getPendingApprovals = (): Array<PendingApproval> => approvals;
export const subscribePendingApprovals = (l: () => void): (() => void) => {
  approvalListeners.add(l);
  return () => approvalListeners.delete(l);
};
const setApprovals = (next: Array<PendingApproval>) => {
  approvals = next;
  approvalListeners.forEach((l) => l());
};

// The publisher that is running, for the Lifting page's approve buttons.
let active: RelayPublisher | null = null;
export const decideApproval = (approval: PendingApproval, approve: boolean): void =>
  active?.decideApproval(approval, approve);

interface StateProps {
  state: GlobalState;
}

interface DispatchProps {
  decide: (seat: number, decision: RefereeDecision, attemptKey: string) => void;
  enterAttempt: (entryId: number, lift: Lift, attempt: number, weightKg: number) => void;
  declineAttempt: (entryId: number, lift: Lift, attempt: number) => void;
}

type Props = StateProps & DispatchProps;

class RelayPublisher extends React.Component<Props> {
  config: RelayConfig | null = null;
  connection: HostConnection | null = null;
  published = new Map<string, string>();
  timer: number | undefined = undefined;
  lastFullMs = 0;
  busy = false;
  seenDecisions = new Map<Seat, number>(); // Seat to the time of its last decision.
  seenDeclarations = new Map<number, number>(); // Lifter to the time of their last declaration.
  seenKey = ""; // Where seenDeclarations is kept, so a reload doesn't take a declaration twice.
  replies = new Map<number, DeclarationReply>();
  unsubscribe: (() => void) | null = null;

  componentDidMount() {
    active = this;
    this.unsubscribe = subscribeRelayConfig(this.restart);
    this.restart();
  }

  componentWillUnmount() {
    if (active === this) active = null;
    setApprovals([]);
    this.stop();
    if (this.unsubscribe) this.unsubscribe();
  }

  componentDidUpdate(prev: Props) {
    if (prev.state.lifting.refereeInput !== this.props.state.lifting.refereeInput) this.restart();
  }

  stop = () => {
    window.clearInterval(this.timer);
    this.timer = undefined;
    const connection = this.connection;
    this.connection = null;
    if (connection !== null) {
      // Sharing was switched off: take the meet off a public server.
      const config = loadRelayConfig();
      if (config === null || !config.live) {
        // Everything the meet publishes, not only what this connection got to
        // send: an earlier connection may have sent the rest.
        const paths = new Set([
          ...Array.from(this.published.keys()),
          ...Object.keys(makePublishedPieces(this.props.state)),
          "declarations",
        ]);
        connection.clear(Array.from(paths)).finally(() => connection.close());
      } else {
        connection.close();
      }
    }
    setStatus({ connected: false });
  };

  restart = () => {
    this.stop();
    const config = loadRelayConfig();
    this.config = config;
    if (config === null || !config.live) return;
    this.published = new Map();
    this.loadSeen(config);
    this.connection = startHost(config, {
      referees: this.props.state.lifting.refereeInput === "relay",
      lifters: config.lifters,
      entryIds: () => this.props.state.registration.entries.map((e) => e.id),
      onReferee: this.handleDecision,
      onDeclaration: this.handleDeclaration,
      onStatus: (next) => {
        // After a reconnection, send everything: the server may have lost it.
        if (next.connected && !status.connected) this.published = new Map();
        setStatus(next);
      },
    });
    this.timer = window.setInterval(this.publish, PUBLISH_EVERY_MS);
    this.publish();
  };

  publish = async () => {
    const connection = this.connection;
    if (connection === null || this.busy) return;
    if (this.config?.kind === "public" && Date.now() - this.lastFullMs > REPUBLISH_ALL_EVERY_MS) {
      this.published = new Map();
      this.lastFullMs = Date.now();
    }
    const pieces = makePublishedPieces(this.props.state);
    this.replies.forEach((reply, entryId) => (pieces[`replies/e${entryId}`] = reply));
    pieces.declarations = this.config?.lifters === true;
    const { patch, published } = diffPieces(this.published, pieces);
    if (Object.keys(patch).length === 0) return;
    this.busy = true;
    try {
      if (await connection.publish(patch)) {
        this.published = published;
        setStatus({ lastPublishMs: Date.now() });
      }
    } finally {
      this.busy = false;
    }
  };

  // A decision from a referee's phone, if it is for the attempt that is up.
  handleDecision = (seat: Seat, decision: RelayDecision) => {
    const info = getOverlayInfo(this.props.state);
    if (info === null || decision.attemptKey !== info.attemptKey) return;
    if (this.seenDecisions.get(seat) === decision.at) return;
    this.seenDecisions.set(seat, decision.at);
    this.props.decide(SEATS.indexOf(seat), decision.decision, decision.attemptKey);
  };

  loadSeen = (config: RelayConfig) => {
    this.seenKey = `openlifter-relay-seen-${config.kind === "public" ? config.room : config.meetCode}`;
    try {
      const saved = JSON.parse(window.localStorage.getItem(this.seenKey) ?? "{}");
      this.seenDeclarations = new Map(Object.entries(saved).map(([id, at]) => [Number(id), Number(at)]));
    } catch (e) {
      this.seenDeclarations = new Map();
    }
  };

  saveSeen = () => {
    try {
      window.localStorage.setItem(this.seenKey, JSON.stringify(Object.fromEntries(this.seenDeclarations)));
    } catch (e) {
      // Storage full: declarations are still cleared from the relay.
    }
  };

  // A declaration from a lifter's phone: in it goes, if the rules allow.
  handleDeclaration = (entryId: number, value: unknown) => {
    const declaration = readPhoneDeclaration(value);
    // Each declaration counts once, and never one older than the last.
    if (declaration === null || declaration.at <= (this.seenDeclarations.get(entryId) ?? 0)) return;
    this.seenDeclarations.set(entryId, declaration.at);
    this.saveSeen();
    this.connection?.acknowledge(entryId);

    const state = this.props.state;
    const now = Date.now();
    // Old declarations kept by the server are answered, but not put in.
    if (Math.abs(now - declaration.at) > 10 * 60_000) return;
    const entry = state.registration.entries[state.registration.lookup[entryId]];
    if (entry === undefined || entry.id !== entryId) return;

    const result = checkPhoneDeclaration(state, entry, declaration, now);
    // A newer declaration replaces one still waiting for approval.
    const others = approvals.filter((a) => a.entryId !== entryId);
    if (result.ok && result.needsApproval) {
      setApprovals([...others, { entryId, declaration, storedKg: result.storedKg, receivedMs: now }]);
      this.replies.set(entryId, { at: declaration.at, ok: false, reason: "declare.waiting-approval" });
      this.publish();
      return;
    }
    if (others.length !== approvals.length) setApprovals(others);
    if (result.ok && result.decline) {
      this.props.declineAttempt(entryId, declaration.lift, declaration.attempt);
    } else if (result.ok) {
      this.props.enterAttempt(entryId, declaration.lift, declaration.attempt, result.storedKg);
    }
    this.replies.set(entryId, { at: declaration.at, ok: result.ok, reason: result.ok ? "" : result.reason });
    addNotice({
      entryId,
      lift: declaration.lift,
      attempt: declaration.attempt,
      storedKg: result.ok ? result.storedKg : 0,
      ok: result.ok,
      atMs: now,
      declined: result.ok && result.decline === true,
    });
    this.publish();
  };

  // The table approves or refuses a declaration between the usual steps.
  // Approval checks the rules again, except the clock: the request came in time.
  decideApproval = (approval: PendingApproval, approve: boolean) => {
    setApprovals(approvals.filter((a) => a !== approval));
    const { entryId, declaration } = approval;
    const state = this.props.state;
    const entry = state.registration.entries[state.registration.lookup[entryId]];
    if (entry === undefined) return;

    let reply: DeclarationReply = { at: declaration.at, ok: false, reason: "declare.refused-by-table" };
    if (approve) {
      const result = checkPhoneDeclaration(state, entry, declaration, approval.receivedMs, true);
      if (result.ok) {
        this.props.enterAttempt(entryId, declaration.lift, declaration.attempt, result.storedKg);
        reply = { at: declaration.at, ok: true, reason: "" };
        addNotice({
          entryId,
          lift: declaration.lift,
          attempt: declaration.attempt,
          storedKg: result.storedKg,
          ok: true,
          atMs: Date.now(),
        });
      } else {
        reply = { at: declaration.at, ok: false, reason: result.reason };
      }
    }
    this.replies.set(entryId, reply);
    this.publish();
  };

  render() {
    return null;
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({ state });

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  decide: (seat, decision, attemptKey) => dispatch(refereeDecision(seat, decision, attemptKey)),
  enterAttempt: (entryId, lift, attempt, weightKg) => dispatch(enterAttempt(entryId, lift, attempt, weightKg)),
  declineAttempt: (entryId, lift, attempt) => dispatch(declineAttempt(entryId, lift, attempt)),
});

export default connect(mapStateToProps, mapDispatchToProps)(RelayPublisher);

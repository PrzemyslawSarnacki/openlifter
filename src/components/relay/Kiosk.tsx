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

// The self-service tablet at the scoring table: a lifter scans their card
// with the tablet's camera, or taps their name, then declares their next
// attempt with the same buttons as on their own phone. When they're done,
// the tablet goes back to the start for the next lifter.

import React from "react";
import { connect } from "react-redux";
import { Dispatch } from "redux";

import LifterPad from "./LifterPad";
import { overwriteStore } from "../../actions/globalActions";
import { getAttemptsBefore } from "../../logic/quickAttempts";
import { LinkParams, makeStateFromRelay, readLinkParams } from "../../logic/relay";
import { FollowerConnection, startFollower } from "../../logic/relayConnection";
import { deriveLifterSecret } from "../../logic/relayCrypto";
import { getString } from "../../logic/strings";

import { Entry } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

import styles from "./Kiosk.module.scss";

interface StateProps {
  state: GlobalState;
}

interface DispatchProps {
  show: (state: GlobalState) => void;
}

type Props = StateProps & DispatchProps;

interface InternalState {
  received: boolean;
  lifter: LinkParams | null; // The lifter declaring now.
  scanning: boolean;
  search: string;
  message: string;
}

// The browser's own QR reader, where there is one (Chrome on Android and
// computers; not Safari).
type Detector = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> };
const makeDetector = (): Detector | null => {
  const BarcodeDetector = (window as any).BarcodeDetector;
  if (typeof BarcodeDetector !== "function") return null;
  try {
    return new BarcodeDetector({ formats: ["qr_code"] });
  } catch (e) {
    return null;
  }
};

class Kiosk extends React.Component<Props, InternalState> {
  params = readLinkParams(window.location.search, window.location.hash);
  connection: FollowerConnection | null = null;
  detector = makeDetector();
  video = React.createRef<HTMLVideoElement>();
  stream: MediaStream | null = null;
  scanTimer: number | undefined;

  constructor(props: Props) {
    super(props);
    this.state = { received: false, lifter: null, scanning: false, search: "", message: "" };
  }

  componentDidMount() {
    document.body.style.background = "#0f1115";
    window.addEventListener("hashchange", () => window.location.reload());
    if (this.params === null) return;
    this.connection = startFollower(
      this.params,
      (tree) => {
        if (tree === null) return;
        this.props.show(makeStateFromRelay(tree, this.props.state));
        if (!this.state.received) this.setState({ received: true });
      },
      () => undefined,
    );
  }

  componentWillUnmount() {
    this.stopCamera();
    if (this.connection) this.connection.close();
  }

  // Whether a scanned link is a lifter's card for this meet.
  isSameMeet(p: LinkParams): boolean {
    const own = this.params;
    if (own === null || p.entryId === null || p.lifterKey === "" || p.kind !== own.kind) return false;
    return own.kind === "public" ? p.room === own.room && p.server === own.server : p.meetCode === own.meetCode;
  }

  startCamera = async () => {
    if (this.detector === null) return;
    this.setState({ scanning: true, message: "" });
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
    } catch (e) {
      this.setState({ scanning: false, message: getString("kiosk.no-camera", this.props.state.language) });
      return;
    }
    const video = this.video.current;
    if (video === null) return this.stopCamera();
    video.srcObject = this.stream;
    await video.play().catch(() => undefined);
    this.scanTimer = window.setInterval(this.scan, 300);
  };

  stopCamera = () => {
    window.clearInterval(this.scanTimer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.state.scanning) this.setState({ scanning: false });
  };

  scan = async () => {
    const video = this.video.current;
    if (this.detector === null || video === null || video.readyState < 2) return;
    let codes: Array<{ rawValue: string }> = [];
    try {
      codes = await this.detector.detect(video);
    } catch (e) {
      return;
    }
    for (const code of codes) {
      let scanned: LinkParams | null = null;
      try {
        const url = new URL(code.rawValue);
        scanned = readLinkParams(url.search, url.hash);
      } catch (e) {
        scanned = null;
      }
      if (scanned !== null && this.isSameMeet(scanned)) {
        this.stopCamera();
        this.setState({ lifter: scanned, search: "" });
        return;
      }
      this.setState({ message: getString("kiosk.other-card", this.props.state.language) });
    }
  };

  // Tapping a name: the tablet's link can work out any lifter's key.
  choose = async (entry: Entry) => {
    const own = this.params;
    if (own === null || own.lifterSecret === "") return;
    const lifterKey = await deriveLifterSecret(own.lifterSecret, entry.id);
    this.setState({ lifter: { ...own, entryId: entry.id, lifterKey, lifterSecret: "" }, search: "" });
  };

  // Lifters in the flight on the platform first, soonest up first; then the rest.
  lifterList(): Array<Entry> {
    const { state } = this.props;
    const { lifting } = state;
    const search = this.state.search.trim().toLowerCase();
    const inFlight = (e: Entry) =>
      e.day === lifting.day && e.platform === lifting.platform && e.flight === lifting.flight;
    const rank = (e: Entry) => (inFlight(e) ? getAttemptsBefore(state, e.id) ?? 500 : 1000);
    return state.registration.entries
      .filter((e) => search === "" || e.name.toLowerCase().includes(search))
      .map((e) => ({ e, r: rank(e) }))
      .sort((a, b) => a.r - b.r || a.e.name.localeCompare(b.e.name))
      .map(({ e }) => e);
  }

  render() {
    const language = this.props.state.language;
    const own = this.params;
    if (own === null) return <div className={styles.kiosk}>{getString("live.bad-link", language)}</div>;
    if (this.state.lifter !== null) {
      return (
        <LifterPad
          key={this.state.lifter.entryId ?? -1}
          params={this.state.lifter}
          onDone={() => this.setState({ lifter: null, message: "" })}
        />
      );
    }
    if (!this.state.received) {
      return <div className={styles.kiosk}>{getString("live.connecting", language)}</div>;
    }

    const canPick = own.lifterSecret !== "";
    return (
      <div className={styles.kiosk}>
        <div className={styles.title}>{getString("kiosk.title", language)}</div>
        {this.detector !== null && (
          <div className={styles.scanner}>
            <video ref={this.video} className={styles.video} muted playsInline hidden={!this.state.scanning} />
            {this.state.scanning ? (
              <button type="button" className={styles.secondary} onClick={this.stopCamera}>
                {getString("kiosk.stop-scanning", language)}
              </button>
            ) : (
              <button type="button" className={styles.primary} onClick={this.startCamera}>
                {getString("kiosk.scan", language)}
              </button>
            )}
          </div>
        )}
        {this.state.message !== "" && <div className={styles.message}>{this.state.message}</div>}

        {canPick ? (
          <>
            <input
              className={styles.search}
              placeholder={getString("kiosk.search", language)}
              value={this.state.search}
              onChange={(e) => this.setState({ search: e.currentTarget.value })}
            />
            <div className={styles.list}>
              {this.lifterList()
                .slice(0, 40)
                .map((entry) => (
                  <button key={entry.id} type="button" className={styles.lifter} onClick={() => this.choose(entry)}>
                    {entry.name}
                  </button>
                ))}
            </div>
          </>
        ) : (
          this.detector === null && <div className={styles.message}>{getString("kiosk.no-scanner", language)}</div>
        )}
      </div>
    );
  }
}

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  show: (state) => dispatch(overwriteStore(state)),
});

export default connect((state: GlobalState): StateProps => ({ state }), mapDispatchToProps)(Kiosk);

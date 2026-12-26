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

// A live view of a meet on another device, fed by the optional relay: the
// stream overlay (for OBS on a different computer), the warm-up screen, or
// the results so far, for spectators.

import React from "react";
import { connect } from "react-redux";
import { Dispatch } from "redux";

import StreamOverlay from "../overlay/StreamOverlay";
import AnnounceScreen from "../overlay/AnnounceScreen";
import LightsScreen from "../overlay/LightsScreen";
import SpectatorScreen from "../overlay/SpectatorScreen";
import ByDivision from "../results/ByDivision";
import MeetHeader from "../print/MeetHeader";
import { overwriteStore } from "../../actions/globalActions";
import { makeStateFromRelay, readLinkParams } from "../../logic/relay";
import { FollowerConnection, startFollower } from "../../logic/relayConnection";
import { getString } from "../../logic/strings";

import { GlobalState } from "../../types/stateTypes";

interface StateProps {
  state: GlobalState;
}

interface DispatchProps {
  show: (state: GlobalState) => void;
}

type Props = StateProps & DispatchProps;

class LiveViewer extends React.Component<Props, { received: boolean; error: string }> {
  connection: FollowerConnection | null = null;
  params = readLinkParams(window.location.search, window.location.hash);

  constructor(props: Props) {
    super(props);
    this.state = { received: false, error: "" };
  }

  componentDidMount() {
    // A different link opened in this tab: start over with its keys.
    window.addEventListener("hashchange", () => window.location.reload());
    const params = this.params;
    if (params === null) return;
    this.connection = startFollower(
      params,
      (tree) => {
        if (tree === null) return;
        this.props.show(makeStateFromRelay(tree, this.props.state));
        if (!this.state.received || this.state.error !== "") this.setState({ received: true, error: "" });
      },
      (status) => status.error !== "" && this.setState({ error: status.error }),
    );
  }

  componentWillUnmount() {
    if (this.connection) this.connection.close();
  }

  render() {
    const language = this.props.state.language;
    if (this.params === null) {
      return <div style={{ padding: 24 }}>{getString("live.bad-link", language)}</div>;
    }
    if (!this.state.received) {
      return (
        <div style={{ padding: 24, color: "#8b949e" }}>
          {this.state.error !== "" ? this.state.error : getString("live.connecting", language)}
        </div>
      );
    }
    switch (this.params.view) {
      case "announce":
        return <AnnounceScreen followSavedMeet={false} />;
      case "lights":
        return <LightsScreen followSavedMeet={false} />;
      case "spectators":
        return <SpectatorScreen followSavedMeet={false} />;
      case "results":
        return (
          <div style={{ padding: "16px 24px", background: "#ffffff" }}>
            <MeetHeader />
            <ByDivision day={0} />
          </div>
        );
      default:
        return <StreamOverlay followSavedMeet={false} />;
    }
  }
}

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  show: (state) => dispatch(overwriteStore(state)),
});

export default connect((state: GlobalState): StateProps => ({ state }), mapDispatchToProps)(LiveViewer);

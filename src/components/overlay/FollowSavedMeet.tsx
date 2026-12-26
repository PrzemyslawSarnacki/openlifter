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

// Keeps a display window in step with the Lifting page in another window of
// the same browser: whenever that page saves the meet, this one shows it.

import React from "react";
import { connect } from "react-redux";
import { Dispatch } from "redux";

import { overwriteStore } from "../../actions/globalActions";
import { readPersistedState } from "../../logic/overlay";

import { GlobalState } from "../../types/stateTypes";

// The redux-persist key that holds the saved meet.
const PERSIST_KEY = "persist:root";

interface DispatchProps {
  overwriteStore: (state: GlobalState) => void;
}

class FollowSavedMeet extends React.Component<DispatchProps> {
  componentDidMount() {
    window.addEventListener("storage", this.handleStorage);
  }

  componentWillUnmount() {
    window.removeEventListener("storage", this.handleStorage);
  }

  handleStorage = (event: StorageEvent) => {
    if (event.key !== PERSIST_KEY) return;
    const state = readPersistedState(event.newValue);
    if (state !== null) this.props.overwriteStore(state as GlobalState);
  };

  render() {
    return null;
  }
}

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  overwriteStore: (state: GlobalState) => dispatch(overwriteStore(state)),
});

export default connect(null, mapDispatchToProps)(FollowSavedMeet);

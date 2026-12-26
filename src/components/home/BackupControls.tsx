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

// The Home page's switch for the automatic backup file.

import React from "react";
import { connect } from "react-redux";
import { FormattedMessage } from "react-intl";

import Button from "react-bootstrap/Button";

import { meetFileName } from "../BackupBanner";
import { canBackUpAutomatically, getBackupStatus, startBackup, stopBackup, subscribeBackup } from "../../logic/backup";
import { getString } from "../../logic/strings";

import { GlobalState } from "../../types/stateTypes";

class BackupControls extends React.Component<{ state: GlobalState; style: React.CSSProperties }> {
  unsubscribe: (() => void) | null = null;

  componentDidMount() {
    this.unsubscribe = subscribeBackup(() => this.forceUpdate());
  }

  componentWillUnmount() {
    if (this.unsubscribe) this.unsubscribe();
  }

  render() {
    const language = this.props.state.language;
    if (!canBackUpAutomatically()) {
      return <small className="text-muted">{getString("backup.unsupported", language)}</small>;
    }
    const backup = getBackupStatus();
    if (backup.fileName === null) {
      return (
        <Button
          variant="outline-success"
          block
          style={this.props.style}
          onClick={() => startBackup(this.props.state, meetFileName(this.props.state))}
        >
          <FormattedMessage id="backup.start" defaultMessage="Back Up Automatically" />
        </Button>
      );
    }
    return (
      <div style={this.props.style}>
        <small>
          {getString("backup.status-on", language).replace("{file}", backup.fileName)}{" "}
          {backup.lastSavedMs !== null &&
            getString("backup.status-last", language).replace(
              "{time}",
              new Date(backup.lastSavedMs).toLocaleTimeString(language),
            )}
        </small>
        <Button variant="outline-secondary" size="sm" block onClick={stopBackup}>
          <FormattedMessage id="backup.stop" defaultMessage="Stop Backup" />
        </Button>
      </div>
    );
  }
}

export default connect((state: GlobalState) => ({ state }))(BackupControls);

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

// Runs the automatic backup and warns when the meet is at risk: when the
// browser's storage is nearly full, or, where files can't be written
// automatically, when no copy has been saved for a while.

import React from "react";
import { connect } from "react-redux";
import { FormattedMessage } from "react-intl";
import { saveAs } from "file-saver";

import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";

import {
  BACKUP_INTERVAL_MS,
  canBackUpAutomatically,
  getBackupStatus,
  getLastManualSaveMs,
  getSavedMeetBytes,
  noteManualSave,
  REMIND_AFTER_MS,
  serializeMeet,
  STORAGE_WARN_BYTES,
  subscribeBackup,
  writeBackup,
} from "../logic/backup";
import { getString } from "../logic/strings";

import { GlobalState } from "../types/stateTypes";

// When this page was opened.
const SESSION_START_MS = Date.now();

interface StateProps {
  state: GlobalState;
}

interface InternalState {
  nowMs: number;
  dismissedReminderMs: number;
}

// The file name "Save to File" uses.
export const meetFileName = (state: GlobalState): string => {
  let name = state.meet.name;
  if (name === "") name = getString("common.unnamed-filename", state.language);
  return name.replace(/ /g, "-") + ".openlifter";
};

class BackupBanner extends React.Component<StateProps, InternalState> {
  timer: number | undefined = undefined;
  unsubscribe: (() => void) | null = null;

  constructor(props: StateProps) {
    super(props);
    this.state = { nowMs: Date.now(), dismissedReminderMs: 0 };
  }

  componentDidMount() {
    this.timer = window.setInterval(this.tick, BACKUP_INTERVAL_MS);
    this.unsubscribe = subscribeBackup(() => this.forceUpdate());
  }

  componentWillUnmount() {
    window.clearInterval(this.timer);
    if (this.unsubscribe) this.unsubscribe();
  }

  tick = () => {
    writeBackup(this.props.state);
    this.setState({ nowMs: Date.now() });
  };

  handleSaveCopy = () => {
    const blob = new Blob([serializeMeet(this.props.state)], { type: "application/json;charset=utf-8" });
    saveAs(blob, meetFileName(this.props.state));
    noteManualSave();
    this.setState({ nowMs: Date.now() });
  };

  render() {
    const language = this.props.state.language;
    const hasMeet = this.props.state.registration.entries.length > 0;
    const backup = getBackupStatus();

    if (getSavedMeetBytes() > STORAGE_WARN_BYTES) {
      return (
        <Alert variant="danger" style={{ margin: "8px 20px" }}>
          {getString("backup.storage-nearly-full", language)}{" "}
          <Button size="sm" variant="danger" onClick={this.handleSaveCopy}>
            {getString("backup.save-copy", language)}
          </Button>
        </Alert>
      );
    }

    if (backup.error !== "") {
      return (
        <Alert variant="warning" style={{ margin: "8px 20px" }}>
          {getString("backup.failed", language)}
        </Alert>
      );
    }

    // Where the backup can't run by itself, remind now and then.
    if (hasMeet && !canBackUpAutomatically() && backup.fileName === null) {
      // Counting from the last save, or from when OpenLifter was opened.
      const lastSave = Math.max(getLastManualSaveMs() ?? 0, this.state.dismissedReminderMs, SESSION_START_MS);
      if (this.state.nowMs - lastSave > REMIND_AFTER_MS) {
        return (
          <Alert
            variant="secondary"
            style={{ margin: "8px 20px" }}
            dismissible
            onClose={() => this.setState({ dismissedReminderMs: Date.now() })}
          >
            <FormattedMessage
              id="backup.reminder"
              defaultMessage="It's been a while since you saved a copy of this meet to a file."
            />{" "}
            <Button size="sm" variant="secondary" onClick={this.handleSaveCopy}>
              {getString("backup.save-copy", language)}
            </Button>
          </Alert>
        );
      }
    }
    return null;
  }
}

export default connect((state: GlobalState): StateProps => ({ state }))(BackupBanner);

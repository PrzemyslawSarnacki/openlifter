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

// Backups of the meet, beyond the copy the browser keeps.
//
// In browsers that allow it (Chrome, Edge), the organizer picks a file once
// and OpenLifter keeps writing the meet to it every few minutes, in the same
// format as "Save to File", so it loads back the usual way. Elsewhere, the
// app reminds them to save a copy now and then.

import { GlobalState } from "../types/stateTypes";

// How often the backup file is rewritten, if the meet changed.
export const BACKUP_INTERVAL_MS = 2 * 60 * 1000;

// How long without a saved copy before reminding, where files can't be
// written automatically.
export const REMIND_AFTER_MS = 30 * 60 * 1000;
// On a phone, which is easier to lose or break.
export const PHONE_REMIND_AFTER_MS = 10 * 60 * 1000;

// Browsers keep about 5 MB per site; warn well before the meet fills it.
export const STORAGE_WARN_BYTES = 4 * 1024 * 1024;

const LAST_SAVE_KEY = "openlifter-last-file-save";

export const canBackUpAutomatically = (): boolean => typeof (window as any).showSaveFilePicker === "function";

type Status = { fileName: string | null; lastSavedMs: number | null; error: string };

let handle: any = null;
let lastWritten = "";
let status: Status = { fileName: null, lastSavedMs: null, error: "" };
const listeners = new Set<() => void>();

const setStatus = (changes: Partial<Status>) => {
  status = { ...status, ...changes };
  listeners.forEach((l) => l());
};

export const getBackupStatus = (): Status => status;

export const subscribeBackup = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// The meet, as "Save to File" writes it.
export const serializeMeet = (state: GlobalState): string => JSON.stringify(state);

// Remembers that a copy was saved by hand, for the reminder.
export const noteManualSave = (): void => {
  try {
    window.localStorage.setItem(LAST_SAVE_KEY, String(Date.now()));
  } catch (e) {
    // Storage full: the warning will say so.
  }
};

export const getLastManualSaveMs = (): number | null => {
  const value = Number(window.localStorage.getItem(LAST_SAVE_KEY));
  return value > 0 ? value : null;
};

// Writes the meet to the backup file, if it changed since the last write.
export const writeBackup = async (state: GlobalState): Promise<void> => {
  if (handle === null) return;
  const text = serializeMeet(state);
  if (text === lastWritten) return;
  try {
    const writable = await handle.createWritable();
    await writable.write(text);
    await writable.close();
    lastWritten = text;
    setStatus({ lastSavedMs: Date.now(), error: "" });
  } catch (e) {
    setStatus({ error: String(e) });
  }
};

// Asks where to keep the backup, then writes it right away.
export const startBackup = async (state: GlobalState, suggestedName: string): Promise<void> => {
  try {
    handle = await (window as any).showSaveFilePicker({
      suggestedName,
      types: [{ description: "OpenLifter meet", accept: { "application/json": [".openlifter"] } }],
    });
  } catch (e) {
    return; // The organizer cancelled.
  }
  lastWritten = "";
  setStatus({ fileName: handle.name, error: "" });
  await writeBackup(state);
};

export const stopBackup = (): void => {
  handle = null;
  lastWritten = "";
  setStatus({ fileName: null, lastSavedMs: null, error: "" });
};

// How much of the browser's storage the saved meet takes, in bytes.
export const getSavedMeetBytes = (): number => {
  try {
    // Strings are kept as UTF-16: two bytes a character.
    return (window.localStorage.getItem("persist:root") ?? "").length * 2;
  } catch (e) {
    return 0;
  }
};

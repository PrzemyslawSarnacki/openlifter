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

// Display windows show a meet without running it: the stream overlay, the
// warm-up room screen, and pages fed by the optional live relay. They never
// save the meet, so they can't overwrite what the Lifting page records.

export type DisplayWindow =
  | "overlay"
  | "announce"
  | "lights"
  | "spectators"
  | "live"
  | "referee"
  | "lifter"
  | "lifter-cards"
  | "kiosk"
  | "print-results"
  | "certificates"
  | "share-cards";

const WINDOWS: ReadonlyArray<DisplayWindow> = [
  "overlay",
  "announce",
  "lights",
  "spectators",
  "live",
  "referee",
  "lifter",
  "lifter-cards",
  "kiosk",
  "print-results",
  "certificates",
  "share-cards",
];

// The display window this page is, from an address like "?announce&bg=black".
export const getDisplayWindow = (search: string = window.location.search): DisplayWindow | null => {
  const first = search.replace(/^\?/, "").split("&")[0];
  return WINDOWS.find((w) => w === first) ?? null;
};

// Opens a display window next to the main one.
export const openDisplayWindow = (name: DisplayWindow, features: string, extra: string = ""): void => {
  const base = process.env.REACT_APP_ROUTER_BASENAME || "/";
  const url = `${window.location.origin}${base.endsWith("/") ? base : base + "/"}?${name}${extra}`;
  window.open(url, "openlifter-" + name, features);
};

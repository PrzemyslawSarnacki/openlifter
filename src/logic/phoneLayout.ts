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
// along with this program.  If not, see <http://www.gnu.org/licenses/>.

// Whether to show the phone layout: on narrow screens by default, or as the
// person chose (a tablet may want it, a small laptop window may not).

import { useEffect, useState } from "react";

export type LayoutChoice = "auto" | "phone" | "full";

const STORAGE_KEY = "openlifter-layout";
const NARROW_QUERY = "(max-width: 767px)";

const listeners = new Set<() => void>();

export const getLayoutChoice = (): LayoutChoice => {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "phone" || saved === "full") return saved;
  } catch (e) {
    // Storage unavailable: use the default.
  }
  return "auto";
};

export const setLayoutChoice = (choice: LayoutChoice): void => {
  try {
    if (choice === "auto") window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, choice);
  } catch (e) {
    // Storage unavailable: the choice lasts until the page reloads.
  }
  listeners.forEach((listener) => listener());
};

export const isNarrowScreen = (): boolean =>
  typeof window.matchMedia === "function" && window.matchMedia(NARROW_QUERY).matches;

export const isPhoneLayout = (choice: LayoutChoice = getLayoutChoice()): boolean =>
  choice === "phone" || (choice === "auto" && isNarrowScreen());

// For components: true while the phone layout should show.
export const usePhoneLayout = (): boolean => {
  const [phone, setPhone] = useState(isPhoneLayout);
  useEffect(() => {
    const update = () => setPhone(isPhoneLayout());
    listeners.add(update);
    const media = typeof window.matchMedia === "function" ? window.matchMedia(NARROW_QUERY) : null;
    // Older Safari only has addListener.
    if (media !== null) {
      if (typeof media.addEventListener === "function") media.addEventListener("change", update);
      else media.addListener(update);
    }
    return () => {
      listeners.delete(update);
      if (media !== null) {
        if (typeof media.removeEventListener === "function") media.removeEventListener("change", update);
        else media.removeListener(update);
      }
    };
  }, []);
  return phone;
};

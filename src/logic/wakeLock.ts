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

// Keeps the screen on while lifting is running. A phone that locks itself
// stops the page, and with it the live relay that referees' and lifters'
// phones depend on.

import { useEffect, useState } from "react";

export type WakeLockState = "on" | "unsupported" | "off";

export const useWakeLock = (): WakeLockState => {
  const supported = typeof navigator !== "undefined" && "wakeLock" in navigator;
  const [state, setState] = useState<WakeLockState>(supported ? "off" : "unsupported");

  useEffect(() => {
    if (!supported) return;
    let lock: any = null;
    let stopped = false;

    const request = async () => {
      if (stopped || document.visibilityState !== "visible" || (lock !== null && !lock.released)) return;
      try {
        lock = await (navigator as any).wakeLock.request("screen");
        if (stopped) {
          lock.release();
          return;
        }
        setState("on");
        lock.addEventListener("release", () => !stopped && setState("off"));
      } catch (e) {
        // Refused, for example in battery saver: the screen may lock.
        setState("off");
      }
    };

    // The browser lets go of the lock when the page is hidden: take it back.
    const onVisible = () => {
      if (document.visibilityState === "visible") request();
    };
    request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", onVisible);
      if (lock !== null && !lock.released) lock.release();
    };
  }, [supported]);

  return state;
};

// For class components: keeps the screen on while it is shown.
export const KeepScreenOn = (): null => {
  useWakeLock();
  return null;
};

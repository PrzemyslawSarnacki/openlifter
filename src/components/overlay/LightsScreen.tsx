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

// The lights screen: three referee lights filling a screen, for a monitor
// facing the platform or the audience. It opens in its own window from the
// Lifting page, or on any device through a live link.

import React, { useEffect } from "react";
import { useSelector } from "react-redux";

import FollowSavedMeet from "./FollowSavedMeet";
import { ShownLight, useShownLights } from "./useShownLights";
import { getOverlayInfo } from "../../logic/overlay";
import { getString } from "../../logic/strings";

import { GlobalState } from "../../types/stateTypes";

import styles from "./LightsScreen.module.scss";

interface Props {
  // Live viewers get the meet from the relay instead of this browser.
  followSavedMeet?: boolean;
}

// The class for a light, from a stylesheet with good, bad, decided and waiting.
export const lightClass = (light: ShownLight, sheet: { [name: string]: string } = styles): string => {
  switch (light) {
    case "good":
      return sheet.good;
    case "bad":
      return sheet.bad;
    case "decided":
      return sheet.decided;
    default:
      return sheet.waiting;
  }
};

const LightsScreen: React.FC<Props> = ({ followSavedMeet }) => {
  const state = useSelector((s: GlobalState) => s);
  const shown = useShownLights(state);
  const info = getOverlayInfo(state, shown.judged);
  const language = state.language;

  useEffect(() => {
    document.body.style.background = "#000000";
    document.title = "OpenLifter · " + getString("lights.title", language);
  }, [language]);

  // A double click toggles full screen, as the window has no controls.
  const toggleFullscreen = () => {
    const doc: any = document;
    if (doc.fullscreenElement) doc.exitFullscreen?.();
    else doc.documentElement.requestFullscreen?.();
  };

  return (
    <div className={styles.page} onDoubleClick={toggleFullscreen}>
      {followSavedMeet !== false && <FollowSavedMeet />}
      <div className={styles.lights}>
        {shown.lights.map((light, i) => (
          <span key={i} className={`${styles.light} ${lightClass(light)}`} />
        ))}
      </div>
      <div className={styles.caption}>
        {info === null
          ? getString("announce.nobody", language)
          : `${info.name} · ${info.liftLine}${info.weight !== "" ? " · " + info.weight : ""}`}
      </div>
    </div>
  );
};

export default LightsScreen;

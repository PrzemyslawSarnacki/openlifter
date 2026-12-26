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

// The spectators' screen, for a TV or projector by the platform: the lifter
// up, their weight and attempts, the lights, who comes next and how their
// category stands. Nothing on it is clickable, so it shows only the meet.

import React, { useEffect } from "react";
import { useSelector } from "react-redux";

import DeclarationClocks from "../lifting/DeclarationClocks";
import FollowSavedMeet from "./FollowSavedMeet";
import { lightClass } from "./LightsScreen";
import { useShownLights } from "./useShownLights";
import { getCurrentStandings, getOverlayInfo, getUpcomingLifters } from "../../logic/overlay";
import { getString, localizeFlight, localizeLift } from "../../logic/strings";

import { GlobalState } from "../../types/stateTypes";

import styles from "./SpectatorScreen.module.scss";

interface Props {
  // Live viewers get the meet from the relay instead of this browser.
  followSavedMeet?: boolean;
}

// How many places the standings show, so they fit on the screen.
const STANDINGS_SHOWN = 8;

const SpectatorScreen: React.FC<Props> = ({ followSavedMeet }) => {
  const state = useSelector((s: GlobalState) => s);
  const shown = useShownLights(state);
  const info = getOverlayInfo(state, shown.judged);
  // While a decision shows, the lifter now up is the first one next.
  const upcoming = getUpcomingLifters(state).slice(shown.judged !== null ? 0 : 1, shown.judged !== null ? 2 : 3);
  const standings = getCurrentStandings(state, shown.judged);
  const language = state.language;

  useEffect(() => {
    document.body.style.background = "#0f1115";
    document.title = "OpenLifter · " + getString("spectators.title", language);
  }, [language]);

  const toggleFullscreen = () => {
    const doc: any = document;
    if (doc.fullscreenElement) doc.exitFullscreen?.();
    else doc.documentElement.requestFullscreen?.();
  };

  // Keep the lifter on the platform in view, with the leaders above them.
  let rows = standings?.rows ?? [];
  if (rows.length > STANDINGS_SHOWN) {
    const current = rows.findIndex((r) => r.isCurrent);
    rows =
      current < STANDINGS_SHOWN
        ? rows.slice(0, STANDINGS_SHOWN)
        : [...rows.slice(0, STANDINGS_SHOWN - 1), rows[current]];
  }

  return (
    <div className={styles.page} onDoubleClick={toggleFullscreen}>
      {followSavedMeet !== false && <FollowSavedMeet />}

      <header className={styles.header}>
        <span className={styles.meetName}>{state.meet.name}</span>
        <span>
          {localizeLift(state.lifting.lift, language)} ·{" "}
          {getString("lifting.footer-flight-template", language).replace(
            "{flight}",
            localizeFlight(state.lifting.flight, language),
          )}
        </span>
      </header>

      {info === null ? (
        <div className={styles.nobody}>{getString("announce.nobody", language)}</div>
      ) : (
        <section className={styles.main}>
          <div className={styles.lifter}>
            <div className={styles.name}>{info.name}</div>
            {info.details !== "" && <div className={styles.details}>{info.details}</div>}
            <div className={styles.liftLine}>{info.liftLine}</div>
            <div className={styles.weight}>{info.weight !== "" ? info.weight : "–"}</div>
            <div className={styles.attempts}>
              {info.attempts.map((a, i) => (
                <span
                  key={i}
                  className={`${styles.attempt} ${a.status === 1 ? styles.attemptGood : ""} ${
                    a.status === -1 ? styles.attemptBad : ""
                  } ${a.isCurrent ? styles.attemptCurrent : ""}`}
                >
                  {a.text !== "" ? a.text : "–"}
                </span>
              ))}
            </div>
            {/* A place before any good lift would only guess from the openers. */}
            {info.total !== "" && (
              <div className={styles.standing}>
                {info.total !== "" && (
                  <span>
                    {getString("spectators.total", language)} <strong>{info.total}</strong>
                  </span>
                )}
                {info.place !== null && info.total !== "" && (
                  <span>
                    {getString("spectators.place", language)} <strong>{info.place}</strong>
                  </span>
                )}
              </div>
            )}
            {info.record !== "" && <div className={styles.record}>{info.record}</div>}
          </div>

          <div className={styles.lightsArea}>
            <div className={styles.lights}>
              {shown.lights.map((light, i) => (
                <span key={i} className={`${styles.light} ${lightClass(light, styles)}`} />
              ))}
            </div>
            <div
              className={`${styles.verdict} ${
                shown.verdict === "good" ? styles.verdictGood : shown.verdict === "bad" ? styles.verdictBad : ""
              }`}
            >
              {shown.verdict === "good"
                ? getString("lifting.button-good-lift", language)
                : shown.verdict === "bad"
                  ? getString("lifting.button-no-lift", language)
                  : " "}
            </div>
          </div>
        </section>
      )}

      <section className={styles.bottom}>
        <div className={styles.panel}>
          <h2>{getString("spectators.up-next", language)}</h2>
          {upcoming.length === 0 && <div className={styles.muted}>–</div>}
          {upcoming.map((u, i) => (
            <div key={i} className={styles.nextRow}>
              <span className={styles.nextName}>{u.name}</span>
              <span className={styles.muted}>{u.liftLine}</span>
              <strong>{u.weight !== "" ? u.weight : "–"}</strong>
            </div>
          ))}
          <div className={styles.clocks}>
            <DeclarationClocks variant="overlay" />
          </div>
        </div>
        <div className={styles.panel}>
          <h2>{standings !== null ? standings.title : getString("spectators.standings", language)}</h2>
          {rows.map((r, i) => (
            <div key={i} className={`${styles.standingRow} ${r.isCurrent ? styles.standingCurrent : ""}`}>
              <span className={styles.place}>{r.place !== null ? r.place : ""}</span>
              <span className={styles.nextName}>{r.name}</span>
              <strong>{r.total !== "" ? r.total : "–"}</strong>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default SpectatorScreen;

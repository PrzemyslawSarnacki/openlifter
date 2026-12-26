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

// Three referee lights. Until all three have decided, they only show who has
// decided, so no referee is swayed by another; then white or red.

import React from "react";

import { getVerdict } from "../../logic/referees";

import { RefereeLights } from "../../types/dataTypes";

import styles from "./RefereeLightsView.module.scss";

interface Props {
  lights: RefereeLights | null;
  attemptKey: string | null;
  size: "large" | "small";
}

const RefereeLightsView: React.FC<Props> = ({ lights, attemptKey, size }) => {
  if (attemptKey === null) return null;
  // Before anyone decides, the large lights wait in grey, showing they are on.
  const current = lights !== null && lights.attemptKey === attemptKey ? lights : null;
  if (current === null && size !== "large") return null;
  const decisions = current?.decisions ?? [null, null, null];
  const { complete } = getVerdict(current, attemptKey);
  return (
    <div className={`${styles.lights} ${size === "large" ? styles.large : styles.small}`}>
      {decisions.map((d, i) => {
        let state = styles.waiting;
        if (d !== null) state = complete ? (d === "good" ? styles.good : styles.bad) : styles.decided;
        return <span key={i} className={`${styles.light} ${state}`} />;
      })}
    </div>
  );
};

export default RefereeLightsView;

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

// The Lifting page on a phone: who is up and the big decision buttons first,
// then the bar, the clocks, and the order, where a tap on a lifter changes
// their next attempt with − and + instead of typing.

import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import { declineAttempt, enterAttempt, markLift, overrideEntryId, undoLift } from "../../actions/liftingActions";
import { isAttemptDeclined } from "../../logic/declines";
import { liftToAttemptFieldName, liftToStatusFieldName } from "../../logic/entry";
import { setLayoutChoice } from "../../logic/phoneLayout";
import { getFineStep, getQuickAttempts } from "../../logic/quickAttempts";
import { attemptKg, isAttemptDeclared, isBodyweightAttempt, toStoredAttemptKg } from "../../logic/sport";
import { getString, localizeFlight, localizeLift } from "../../logic/strings";
import { displayWeight, kg2lbs, lbs2kg, string2number } from "../../logic/units";
import { useWakeLock } from "../../logic/wakeLock";

import LeftCard from "./LeftCard";
import LiftingFooter from "./LiftingFooter";
import LiftingTable from "./LiftingTable";
import RefereeController from "./RefereeController";
import PhoneNotices from "../relay/PhoneNotices";
import { saveMeetCopy } from "../BackupBanner";

import { Entry, Flight, Lift, LiftingOrder } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

import styles from "./PhoneLifting.module.scss";

interface Props {
  now: LiftingOrder;
  flightsOnPlatform: ReadonlyArray<Flight>;
}

// How long Decline waits for its confirming second tap.
const DECLINE_CONFIRM_MS = 6000;

const roundTo = (value: number, step: number): number => Math.round(value / step) * step;

// The first attempt of the current lift that is still to come, if any.
const getNextAttempt = (entry: Entry, lift: Lift): number | null => {
  const statuses = entry[liftToStatusFieldName(lift)];
  for (let i = 0; i < statuses.length; i++) {
    if (statuses[i] === 0 && !isAttemptDeclined(entry, lift, i + 1)) return i + 1;
  }
  return null;
};

const PhoneLifting: React.FC<Props> = ({ now, flightsOnPlatform }) => {
  const state = useSelector((s: GlobalState) => s);
  const dispatch = useDispatch();
  const wakeLock = useWakeLock();

  const [editingId, setEditingId] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [confirmDecline, setConfirmDecline] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);
  const [showTools, setShowTools] = useState(false);

  const language = state.language;
  const meet = state.meet;
  const lift = state.lifting.lift;
  const unit = meet.inKg ? "kg" : "lb";
  const { orderedEntries, currentEntryId, attemptOneIndexed } = now;
  const current = orderedEntries.find((e) => e.id === currentEntryId) ?? null;
  const declineKey = current === null ? null : `${current.id}-${lift}-${attemptOneIndexed}`;

  useEffect(() => {
    if (confirmDecline === null) return;
    const timer = window.setTimeout(() => setConfirmDecline(null), DECLINE_CONFIRM_MS);
    return () => window.clearTimeout(timer);
  }, [confirmDecline]);

  // A weight as the meet shows it, from its stored form.
  const shown = (storedKg: number): string => {
    if (isBodyweightAttempt(storedKg)) return getString("lifter.bodyweight-short", language);
    const kg = attemptKg(storedKg);
    return displayWeight(meet.inKg ? kg : roundTo(kg2lbs(kg), 0.5), language) + " " + unit;
  };

  const decide = (good: boolean) => {
    if (current === null) return;
    dispatch(markLift(current.id, lift, attemptOneIndexed, good));
  };

  const decline = () => {
    if (current === null || declineKey === null) return;
    if (confirmDecline !== declineKey) {
      setConfirmDecline(declineKey);
      return;
    }
    setConfirmDecline(null);
    dispatch(declineAttempt(current.id, lift, attemptOneIndexed));
  };

  const history = state.lifting.judgmentHistory ?? [];
  const lastJudgment = history.length > 0 ? history[history.length - 1] : null;
  const undo = () => {
    if (lastJudgment !== null)
      dispatch(undoLift(lastJudgment.entryId, lastJudgment.lift, lastJudgment.attemptOneIndexed));
  };

  // Opens the weight editor on a lifter, starting from what they have.
  const startEditing = (entry: Entry) => {
    if (editingId === entry.id) {
      setEditingId(null);
      return;
    }
    const attempt = getNextAttempt(entry, lift);
    let start = "";
    if (attempt !== null) {
      const stored = entry[liftToAttemptFieldName(lift)][attempt - 1];
      if (isAttemptDeclared(stored)) {
        const kg = attemptKg(stored);
        start = String(meet.inKg ? kg : roundTo(kg2lbs(kg), 0.5));
      } else {
        const quick = getQuickAttempts(meet, entry, lift, attempt).find((q) => !q.same);
        if (quick !== undefined) start = String(quick.value);
      }
    }
    setTyped(start);
    setEditingId(entry.id);
  };

  const step = (direction: number) => {
    const value = Math.max(0, roundTo(string2number(typed || "0") + direction * getFineStep(meet), 0.25));
    setTyped(String(value));
  };

  const save = (entry: Entry, attempt: number) => {
    const value = string2number(typed);
    if (typed.trim() === "" || isNaN(value) || value < 0) return;
    const kg = meet.inKg ? value : lbs2kg(value);
    dispatch(enterAttempt(entry.id, lift, attempt, toStoredAttemptKg(lift, kg)));
    setEditingId(null);
  };

  const renderEditor = (entry: Entry) => {
    const attempt = getNextAttempt(entry, lift);
    if (attempt === null) {
      return <div className={styles.editor}>{getString("phone.lift-done", language)}</div>;
    }
    const quick = getQuickAttempts(meet, entry, lift, attempt);
    return (
      <div className={styles.editor}>
        <div className={styles.editorTitle}>
          {getString("phone.attempt-of", language)
            .replace("{lift}", localizeLift(lift, language))
            .replace("{attempt}", String(attempt))}
        </div>
        {quick.length > 0 && (
          <div className={styles.quickRow}>
            {quick.map((q) => (
              <button
                type="button"
                key={q.label + q.value}
                className={styles.quick}
                onClick={() => setTyped(String(q.value))}
              >
                {q.same ? getString("lifter.same", language) : q.label}
                <small>{displayWeight(q.value, language)}</small>
              </button>
            ))}
          </div>
        )}
        <div className={styles.stepper}>
          <button type="button" onClick={() => step(-1)} aria-label="−">
            −
          </button>
          <input
            inputMode="decimal"
            value={typed}
            onChange={(e) => setTyped(e.currentTarget.value)}
            aria-label={getString("phone.weight", language)}
          />
          <span className={styles.unit}>{unit}</span>
          <button type="button" onClick={() => step(1)} aria-label="+">
            +
          </button>
        </div>
        <div className={styles.editorActions}>
          <button type="button" className={styles.save} onClick={() => save(entry, attempt)}>
            {getString("phone.save-weight", language)}
          </button>
          {entry.id !== currentEntryId && attempt === attemptOneIndexed && (
            <button
              type="button"
              className={styles.secondary}
              onClick={() => {
                dispatch(overrideEntryId(entry.id));
                setEditingId(null);
              }}
            >
              {getString("phone.put-up", language)}
            </button>
          )}
        </div>
      </div>
    );
  };

  const weights = (entry: Entry) => entry[liftToAttemptFieldName(lift)];
  const statuses = (entry: Entry) => entry[liftToStatusFieldName(lift)];

  return (
    <div className={styles.page} id="liftingView">
      <div className={styles.status}>
        <span>
          {localizeLift(lift, language)} ·{" "}
          {getString("lifting.footer-flight-template", language).replace(
            "{flight}",
            localizeFlight(state.lifting.flight, language),
          )}{" "}
          · {getString("lifting.footer-attempt-template", language).replace("{N}", String(attemptOneIndexed))}
        </span>
        <span className={wakeLock === "on" ? styles.awake : styles.sleepy}>
          {getString(wakeLock === "on" ? "phone.screen-on" : "phone.screen-may-lock", language)}
        </span>
      </div>

      <RefereeController currentEntryId={currentEntryId} attemptOneIndexed={attemptOneIndexed} />
      <PhoneNotices />

      <div className={styles.lifter}>
        {current === null ? (
          <div className={styles.name}>{getString("phone.nobody-up", language)}</div>
        ) : (
          <>
            <div className={styles.name}>{current.name}</div>
            <div className={styles.attempt}>
              {localizeLift(lift, language)} ·{" "}
              {getString("lifting.footer-attempt-template", language).replace("{N}", String(attemptOneIndexed))} ·{" "}
              <strong>{shown(weights(current)[attemptOneIndexed - 1])}</strong>
            </div>
          </>
        )}
      </div>

      <div className={styles.decisions}>
        <button type="button" className={styles.noLift} disabled={current === null} onClick={() => decide(false)}>
          {getString("lifting.button-no-lift", language)}
        </button>
        <button type="button" className={styles.goodLift} disabled={current === null} onClick={() => decide(true)}>
          {getString("lifting.button-good-lift", language)}
        </button>
      </div>
      <div className={styles.smallActions}>
        <button type="button" className={styles.decline} disabled={current === null} onClick={decline}>
          {getString(
            confirmDecline !== null && confirmDecline === declineKey
              ? "lifting.button-decline-confirm"
              : "lifting.button-decline",
            language,
          )}
        </button>
        <button type="button" className={styles.secondary} disabled={lastJudgment === null} onClick={undo}>
          {getString("lifting.button-undo", language)}
        </button>
      </div>

      <LeftCard
        attemptOneIndexed={attemptOneIndexed}
        orderedEntries={orderedEntries}
        currentEntryId={currentEntryId}
        nextEntryId={now.nextEntryId}
        nextAttemptOneIndexed={now.nextAttemptOneIndexed}
      />

      <h2 className={styles.heading}>{getString("phone.order", language)}</h2>
      <p className={styles.hint}>{getString("phone.order-hint", language)}</p>
      <ol className={styles.order}>
        {orderedEntries.map((entry) => {
          const index = attemptOneIndexed - 1;
          const status = statuses(entry)[index];
          const declined = isAttemptDeclined(entry, lift, attemptOneIndexed);
          const stored = weights(entry)[index];
          return (
            <li key={entry.id} className={entry.id === currentEntryId ? styles.currentRow : undefined}>
              <button type="button" className={styles.row} onClick={() => startEditing(entry)}>
                <span className={styles.rowName}>{entry.name}</span>
                <span
                  className={
                    status === 1 ? styles.good : status === -1 ? styles.bad : declined ? styles.declined : undefined
                  }
                >
                  {declined ? getString("lifting.declined", language) : isAttemptDeclared(stored) ? shown(stored) : "–"}
                </span>
              </button>
              {editingId === entry.id && renderEditor(entry)}
            </li>
          );
        })}
      </ol>

      <div className={styles.toolButtons}>
        <button type="button" className={styles.secondary} onClick={() => setShowTable(!showTable)}>
          {getString(showTable ? "phone.hide-table" : "phone.show-table", language)}
        </button>
        <button type="button" className={styles.secondary} onClick={() => setShowTools(!showTools)}>
          {getString("phone.session", language)}
        </button>
        <button type="button" className={styles.secondary} onClick={() => saveMeetCopy(state)}>
          {getString("backup.save-copy", language)}
        </button>
      </div>

      {showTable && (
        <div className={styles.table}>
          <LiftingTable
            attemptOneIndexed={attemptOneIndexed}
            orderedEntries={orderedEntries}
            currentEntryId={currentEntryId}
          />
        </div>
      )}

      {showTools && (
        <div className={styles.tools}>
          <LiftingFooter
            phone
            attemptOneIndexed={attemptOneIndexed}
            orderedEntries={orderedEntries}
            currentEntryId={currentEntryId}
            flightsOnPlatform={flightsOnPlatform}
            toggleReplaceTableWithWeighins={() => undefined}
          />
          <button type="button" className={styles.link} onClick={() => setLayoutChoice("full")}>
            {getString("phone.use-full-layout", language)}
          </button>
        </div>
      )}
    </div>
  );
};

export default PhoneLifting;

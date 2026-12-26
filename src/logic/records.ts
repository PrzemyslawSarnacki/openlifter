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

// Records: organizers import the federation's record list as a CSV file, and
// OpenLifter points out attempts that would break one, on the Lifting page
// and in the stream overlay.
//
// The CSV has a header row and these columns, in any order:
//   Sex, WeightClass, Division, Lift, Kg, Holder, Event
// Sex is M, F or Mx. WeightClass is written as in results, like 75 or 85+,
// or left empty for any class. Division and Event may be empty, for any.
// Lift is a lift name or letter (M, P, D for dips, S; or S, B, D for
// powerlifting), or Total. Kg is the weight added to bodyweight for belt lifts.

import { Csv } from "./export/csv";
import { getFinalEventTotalKg, liftToAttemptFieldName, liftToStatusFieldName } from "./entry";
import { attemptKg, getLiftsInEvent, isAttemptDeclared } from "./sport";
import { getWeightClassStr } from "../reducers/meetReducer";

import { getString, localizeLift } from "./strings";
import { displayWeight, kg2lbs } from "./units";

import { Entry, Event, Language, Lift, MeetRecord, Sex, Sport } from "../types/dataTypes";
import { MeetState } from "../types/stateTypes";

export const RECORDS_CSV_EXAMPLE = [
  "Sex,WeightClass,Division,Lift,Kg,Holder,Event",
  "M,75,Open,M,42.5,Jan Kowalski,",
  "M,75,Open,Total,310,Jan Kowalski,MPDS",
  "F,57,,P,30,Anna Nowak,",
].join("\n");

const LIFT_NAMES: { [name: string]: Lift } = {
  "muscle-up": "M",
  muscleup: "M",
  "pull-up": "P",
  pullup: "P",
  dips: "I",
  dip: "I",
  squat: "S",
  bench: "B",
  "bench press": "B",
  deadlift: "D",
};

// Reads a lift as written in a records file. "D" is dips in streetlifting,
// as in OpenStreetlifting, and the deadlift in powerlifting.
export const parseRecordLift = (text: string, sport: Sport): Lift | "total" | undefined => {
  const t = text.trim().toLowerCase();
  if (t === "total") return "total";
  if (LIFT_NAMES[t] !== undefined) return LIFT_NAMES[t];
  const upper = t.toUpperCase();
  if (sport === "streetlifting") {
    if (upper === "D" || upper === "I") return "I";
    if (upper === "M" || upper === "P" || upper === "S") return upper;
    return undefined;
  }
  if (upper === "S" || upper === "B" || upper === "D") return upper;
  return undefined;
};

// Reads an event as written in a records file, in OpenStreetlifting letters
// (MPDS) or OpenLifter's own (MPIS).
const parseRecordEvent = (text: string, sport: Sport): Event | "" | undefined => {
  const t = text.trim().toUpperCase();
  if (t === "") return "";
  const letters = sport === "streetlifting" ? t.replace(/D/g, "I") : t;
  const order = sport === "streetlifting" ? "MPIS" : "SBD";
  if (!/^[A-Z]+$/.test(letters)) return undefined;
  const sorted = order
    .split("")
    .filter((c) => letters.includes(c))
    .join("");
  if (sorted.length !== letters.length) return undefined;
  return sorted as Event;
};

const parseSex = (text: string): Sex | undefined => {
  const t = text.trim().toUpperCase();
  if (t === "M") return "M";
  if (t === "F" || t === "W" || t === "K") return "F";
  if (t === "MX") return "Mx";
  return undefined;
};

// Reads a records CSV. Returns the records, or an error message naming the
// first row that couldn't be read.
export const parseRecordsCsv = (text: string, sport: Sport): Array<MeetRecord> | string => {
  const csv = new Csv().fromString(text);
  if (typeof csv === "string") return csv;

  const column = (name: string): number => csv.fieldnames.findIndex((f) => f.toLowerCase() === name.toLowerCase());
  const cols = {
    sex: column("Sex"),
    weightClass: column("WeightClass"),
    division: column("Division"),
    lift: column("Lift"),
    kg: column("Kg"),
    holder: column("Holder"),
    event: column("Event"),
  };
  for (const required of ["sex", "lift", "kg"] as const) {
    if (cols[required] === -1)
      return `Missing the ${required === "kg" ? "Kg" : required === "sex" ? "Sex" : "Lift"} column.`;
  }

  const records: Array<MeetRecord> = [];
  for (let i = 0; i < csv.rows.length; i++) {
    const row = csv.rows[i];
    const cell = (index: number): string => (index === -1 ? "" : (row[index] ?? "").trim());
    if (row.every((c) => c.trim() === "")) continue;

    const where = `Row ${i + 2}`;
    const sex = parseSex(cell(cols.sex));
    if (sex === undefined) return `${where}: unknown sex "${cell(cols.sex)}".`;
    const lift = parseRecordLift(cell(cols.lift), sport);
    if (lift === undefined) return `${where}: unknown lift "${cell(cols.lift)}".`;
    const kg = Number(cell(cols.kg).replace(",", "."));
    if (!isFinite(kg) || kg < 0 || cell(cols.kg) === "") return `${where}: "${cell(cols.kg)}" isn't a weight.`;
    const event = parseRecordEvent(cell(cols.event), sport);
    if (event === undefined) return `${where}: unknown event "${cell(cols.event)}".`;

    records.push({
      sex,
      weightClass: cell(cols.weightClass).replace(/kg$/i, "").replace(/^-/, "").trim(),
      division: cell(cols.division),
      lift,
      event,
      kg,
      holder: cell(cols.holder),
    });
  }
  return records;
};

const classesFor = (meet: MeetState, sex: Sex): ReadonlyArray<number> =>
  sex === "M" ? meet.weightClassesKgMen : sex === "F" ? meet.weightClassesKgWomen : meet.weightClassesKgMx;

// The best record the lifter could break in a lift or total: the highest one
// for their sex, class and any of their divisions.
export const findRecord = (
  meet: MeetState,
  entry: Entry,
  lift: Lift | "total",
  event: Event | null = null,
): MeetRecord | undefined => {
  const weightClass = getWeightClassStr(classesFor(meet, entry.sex), entry.bodyweightKg);
  let best: MeetRecord | undefined = undefined;
  for (const r of meet.records ?? []) {
    if (r.lift !== lift || r.sex !== entry.sex) continue;
    if (r.weightClass !== "" && r.weightClass !== weightClass) continue;
    if (r.division !== "" && !entry.divisions.includes(r.division)) continue;
    if (lift === "total" && r.event !== "" && r.event !== event) continue;
    if (best === undefined || r.kg > best.kg) best = r;
  }
  return best;
};

export type RecordAttempt = {
  record: MeetRecord;
  kind: "lift" | "total";
};

// The records an attempt would break if it is good: the lift record, and on
// the lifter's last lift of an event, the total record.
export const getRecordAttempts = (
  meet: MeetState,
  entry: Entry,
  lift: Lift,
  attemptOneIndexed: number,
): Array<RecordAttempt> => {
  if ((meet.records ?? []).length === 0 || entry.guest) return [];
  const storedKg = entry[liftToAttemptFieldName(lift)][attemptOneIndexed - 1];
  if (!isAttemptDeclared(storedKg)) return [];
  const kg = attemptKg(storedKg);

  const found: Array<RecordAttempt> = [];
  const liftRecord = findRecord(meet, entry, lift);
  if (liftRecord !== undefined && kg > liftRecord.kg) found.push({ record: liftRecord, kind: "lift" });

  // The total, counting this attempt as good.
  for (const event of entry.events) {
    const lifts = getLiftsInEvent(event);
    if (lifts[lifts.length - 1] !== lift) continue;
    const statuses = entry[liftToStatusFieldName(lift)].slice();
    const attempts = entry[liftToAttemptFieldName(lift)];
    statuses[attemptOneIndexed - 1] = 1;
    const assumeGood: Entry = {
      ...entry,
      [liftToStatusFieldName(lift)]: statuses,
      [liftToAttemptFieldName(lift)]: attempts,
    };
    const totalKg = getFinalEventTotalKg(meet, assumeGood, event);
    const totalRecord = findRecord(meet, entry, "total", event);
    if (totalKg > 0 && totalRecord !== undefined && totalKg > totalRecord.kg) {
      found.push({ record: totalRecord, kind: "total" });
    }
  }
  return found;
};

// Describes the records an attempt would break, like
// "Muscle-up record: 42.5 kg (Jan Kowalski)". Empty if none.
export const describeRecordAttempts = (
  meet: MeetState,
  attempts: ReadonlyArray<RecordAttempt>,
  lift: Lift,
  language: Language,
): string =>
  attempts
    .map(({ record, kind }) => {
      const what = kind === "total" ? getString("records.total", language) : localizeLift(lift, language);
      const weight = displayWeight(meet.inKg ? record.kg : kg2lbs(record.kg), language) + (meet.inKg ? " kg" : " lb");
      return getString("records.record-of", language)
        .replace("{what}", what)
        .replace("{weight}", weight)
        .replace("{holder}", record.holder !== "" ? ` (${record.holder})` : "");
    })
    .join(" · ");

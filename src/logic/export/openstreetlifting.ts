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

// Exports streetlifting results in the OpenStreetlifting archive format:
// a competition.toml and an entries.csv, as described by its Data Reference,
// <https://docs.openstreetlifting.org/DATA_REFERENCE.html>.
//
// Submitted files are validated by OpenStreetlifting's importer, so this
// exporter reports anything it cannot represent as warnings, which are
// written as comments at the top of competition.toml.

import { csvString, Csv } from "./csv";
import { makeZip, ZipFile } from "./zip";
import { getFinalResults } from "../divisionPlace";
import { getPoints } from "../coefficients/coefficients";
import {
  entryHasLifted,
  getBest3LiftKg,
  getFinalEventTotalKg,
  hasGoodLift,
  liftToAttemptFieldName,
  liftToStatusFieldName,
} from "../entry";
import {
  attemptKg,
  getEventsForSport,
  getFullEventForSport,
  getLiftsInEvent,
  isAttemptDeclared,
  isRisFormula,
} from "../sport";
import { displayWeight } from "../units";

import { Entry, Event, Language, Lift } from "../../types/dataTypes";
import { GlobalState, MeetState } from "../../types/stateTypes";
import { releaseVersion } from "../../versions";

// The streetlifting lifts in OpenStreetlifting's order, with their letters and column names.
// OpenLifter stores Dips as "I", since "D" means Deadlift; OpenStreetlifting uses "D".
const MOVEMENTS: ReadonlyArray<{ lift: Lift; letter: string; column: string; name: string }> = [
  { lift: "M", letter: "M", column: "MuscleUp", name: "muscle-up" },
  { lift: "P", letter: "P", column: "PullUp", name: "pull-up" },
  { lift: "I", letter: "D", column: "Dips", name: "dips" },
  { lift: "S", letter: "S", column: "Squat", name: "squat" },
];

export type OpenStreetliftingExport = {
  event: Event;
  oslEvent: string; // Like "MPDS" or "PD".
  folder: string; // The archive folder, like "fnsl/2026/lomza-street-power-2026".
  competitionToml: string;
  entriesCsv: string;
  warnings: Array<string>;
};

// Converts an OpenLifter event like "MPIS" to an OpenStreetlifting event like "MPDS".
export const toOslEvent = (event: Event): string => {
  return MOVEMENTS.filter((m) => event.includes(m.lift))
    .map((m) => m.letter)
    .join("");
};

// ---------------------------------------------------------------------------
// Countries.
// ---------------------------------------------------------------------------

// Common names that aren't the English or local name of the country.
const COUNTRY_ALIASES: { [name: string]: string } = {
  usa: "US",
  "united states of america": "US",
  america: "US",
  uk: "GB",
  "great britain": "GB",
  britain: "GB",
  england: "GB",
  scotland: "GB",
  wales: "GB",
  "northern ireland": "GB",
  russia: "RU",
  "czech republic": "CZ",
  holland: "NL",
};

const countryNameCache: Map<string, Map<string, string>> = new Map();

// Whether a region code is current, rather than an alias of another code.
const isCanonicalRegion = (code: string): boolean => {
  const Locale = (Intl as any).Locale;
  if (Locale === undefined) return true;
  try {
    return new Locale("und-" + code).region === code;
  } catch (e) {
    return false;
  }
};

// Builds a map from lowercased country name to ISO 3166-1 alpha-2 code,
// using the names that the browser knows in the given language.
const getCountryNames = (language: string): Map<string, string> => {
  const cached = countryNameCache.get(language);
  if (cached !== undefined) return cached;

  const names = new Map<string, string>();
  const DisplayNames = (Intl as any).DisplayNames;
  if (DisplayNames !== undefined) {
    let display: any = null;
    try {
      display = new DisplayNames([language], { type: "region", fallback: "none" });
    } catch (e) {
      display = null;
    }
    if (display !== null) {
      const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      for (const a of alphabet) {
        for (const b of alphabet) {
          const code = a + b;
          const name = display.of(code);
          // Obsolete codes share names with current ones, like DD (East
          // Germany) which ICU names "Germany". Keep only canonical codes.
          if (typeof name === "string" && name !== code && isCanonicalRegion(code)) {
            names.set(name.toLowerCase(), code);
          }
        }
      }
    }
  }
  countryNameCache.set(language, names);
  return names;
};

// Resolves a free-text country, like "Poland", "Polska" or "PL", to its ISO code.
// Returns "" for an empty country and null for one that can't be resolved.
export const toCountryCode = (country: string, language: Language): string | null => {
  const trimmed = country.trim();
  if (trimmed === "") return "";
  if (/^[A-Za-z]{2}$/.test(trimmed)) return trimmed.toUpperCase();

  const key = trimmed.toLowerCase();
  if (COUNTRY_ALIASES[key] !== undefined) return COUNTRY_ALIASES[key];

  for (const lang of ["en", language]) {
    const code = getCountryNames(lang).get(key);
    if (code !== undefined) return code;
  }
  return null;
};

// ---------------------------------------------------------------------------
// Helpers.
// ---------------------------------------------------------------------------

// OpenStreetlifting weights are in kg, with a decimal point.
const kgString = (kg: number): string => displayWeight(kg, "en");

// Puts rows in the order the archive's `prepare` step writes them, so an
// export needs no reformatting: by division, category (M, F, then MX),
// weight class (the open class last), then last and first name.
const sortRowsAsArchive = (csv: Csv): void => {
  const column = (row: Array<string>, name: string): string => {
    const i = csv.fieldnames.indexOf(name);
    return i === -1 ? "" : row[i];
  };
  const categoryRank = (row: Array<string>): number => {
    const sex = column(row, "CategorySex") || column(row, "Sex");
    return sex === "M" ? 0 : sex === "F" ? 1 : 2;
  };
  const classLimit = (row: Array<string>): number => {
    const weightClass = column(row, "WeightClassKg");
    return weightClass === "" || weightClass.endsWith("+") ? Infinity : Number(weightClass);
  };
  const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
  csv.rows.sort(
    (a, b) =>
      compareText(column(a, "Division"), column(b, "Division")) ||
      categoryRank(a) - categoryRank(b) ||
      (classLimit(a) === classLimit(b) ? 0 : classLimit(a) < classLimit(b) ? -1 : 1) ||
      compareText(column(a, "LastName"), column(b, "LastName")) ||
      compareText(column(a, "FirstName"), column(b, "FirstName")) ||
      compareText(column(a, "Disambiguation"), column(b, "Disambiguation")),
  );
};

// Escapes a string for a TOML basic string.
const tomlString = (s: string): string => {
  return '"' + s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, " ") + '"';
};

// Adds days to an ISO 8601 date.
const addDays = (iso8601: string, days: number): string => {
  const [y, m, d] = iso8601.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
};

// Splits a full name into first and last names, at the first space.
// A single name goes into LastName, as OpenStreetlifting requires.
export const splitName = (name: string): { firstName: string; lastName: string } => {
  const trimmed = name.trim().replace(/\s+/g, " ");
  const space = trimmed.indexOf(" ");
  if (space < 0) return { firstName: "", lastName: trimmed };
  return { firstName: trimmed.slice(0, space), lastName: trimmed.slice(space + 1) };
};

// Renders one attempt cell: "100" for a good lift, "100x" for a miss, "" if not taken.
const attemptCell = (entry: Entry, lift: Lift, i: number): string => {
  const storedKg = entry[liftToAttemptFieldName(lift)][i];
  const status = entry[liftToStatusFieldName(lift)][i];
  if (!isAttemptDeclared(storedKg) || status === 0) return "";
  const kg = kgString(attemptKg(storedKg));
  return status === 1 ? kg : kg + "x";
};

// Lowercase ASCII words joined by hyphens, as the archive names its folders.
export const toSlug = (text: string): string => {
  // Letters that don't decompose into a base letter and an accent.
  const special: { [c: string]: string } = {
    ł: "l",
    Ł: "l",
    ø: "o",
    Ø: "o",
    ß: "ss",
    æ: "ae",
    Æ: "ae",
    đ: "d",
    Đ: "d",
    œ: "oe",
    Œ: "oe",
  };
  return text
    .replace(/[łŁøØßæÆđĐœŒ]/g, (c) => special[c])
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
};

// The competition's folder in the archive: {federation}/{year}/{slug}, with
// the year last in the slug, like "fnsl/2025/fnsl-pull-only-2025".
// A meet with several events gets one folder per event.
export const getOslFolder = (meet: MeetState, oslEvent: string, isMultiEvent: boolean): string => {
  const year = meet.date.slice(0, 4);
  const federation = toSlug(meet.federation) || "federation";
  const name = (toSlug(meet.name) || "competition").replace(new RegExp(`-?${year}$`), "") || "competition";
  const event = isMultiEvent ? "-" + oslEvent.toLowerCase() : "";
  return `${federation}/${year}/${name}${event}-${year}`;
};

// The events that lifters entered, in display order (MPDS first).
// OpenStreetlifting stores each event as its own competition.
export const getExportEvents = (state: GlobalState): Array<Event> => {
  const entered = new Set(state.registration.entries.flatMap((entry) => entry.events));
  return getEventsForSport(state.meet.sport).filter((event) => entered.has(event));
};

// ---------------------------------------------------------------------------
// Export.
// ---------------------------------------------------------------------------

const makeCompetitionToml = (
  meet: MeetState,
  competitionName: string,
  oslEvent: string,
  scoring: string | null,
  language: Language,
  warnings: Array<string>,
): string => {
  const lines: Array<string> = [];

  lines.push(`event = ${tomlString(oslEvent)}`);
  lines.push(`sources = [${tomlString(`Official results recorded in OpenLifter ${releaseVersion}`)}]`);
  lines.push("");
  lines.push("[competition]");
  lines.push(`name = ${tomlString(competitionName)}`);
  lines.push(`start_date = ${tomlString(meet.date)}`);
  if (meet.lengthDays > 1) {
    lines.push(`end_date = ${tomlString(addDays(meet.date, meet.lengthDays - 1))}`);
  }
  if (meet.city.trim() !== "") lines.push(`city = ${tomlString(meet.city.trim())}`);
  if (meet.state.trim() !== "") lines.push(`region = ${tomlString(meet.state.trim())}`);

  const country = toCountryCode(meet.country, language);
  if (country === null) {
    warnings.push(`Meet country "${meet.country}" is not a known country: enter its ISO code, like PL.`);
    lines.push(`country = ${tomlString(meet.country)}`);
  } else {
    if (country === "") warnings.push("The meet country is required: set it on the Meet Setup page.");
    lines.push(`country = ${tomlString(country)}`);
  }
  lines.push(`status = "completed"`);
  if (scoring !== null) lines.push(`scoring = ${tomlString(scoring)}`);
  lines.push("");
  lines.push("[federation]");
  lines.push(`name = ${tomlString(meet.federation)}`);

  return lines.join("\n") + "\n";
};

// Exports every event of the meet, each as its own OpenStreetlifting competition.
export const exportAllAsOpenStreetlifting = (state: GlobalState): Array<OpenStreetliftingExport> => {
  const events = getExportEvents(state);
  if (events.length === 0) return [exportAsOpenStreetlifting(state, getFullEventForSport(state.meet.sport))];
  return events.map((event) => exportAsOpenStreetlifting(state, event));
};

// Exports one event of the meet as an OpenStreetlifting competition.
export const exportAsOpenStreetlifting = (state: GlobalState, event: Event): OpenStreetliftingExport => {
  const meet = state.meet;
  const language = state.language;
  const warnings: Array<string> = [];

  const eventLifts = getLiftsInEvent(event);
  const oslEvent = toOslEvent(event);
  const isFullEvent = event === "MPIS";

  // Only RIS and Total exist in OpenStreetlifting. RIS ranking requires all four lifts.
  const useRis = isRisFormula(meet.formula) && isFullEvent;
  const risEdition = useRis ? meet.formula.replace("RIS ", "") : "";

  const results = getFinalResults(state.registration.entries, meet).filter((r) => r.category.event === event);

  // A meet with several events becomes several competitions, which the
  // archive tells apart by name, like "Only Dips" next to "Only Squat".
  const allEvents = getExportEvents(state);
  const competitionName = allEvents.length > 1 ? `${meet.name} (${oslEvent})` : meet.name;
  if (allEvents.length > 1) {
    warnings.push(
      `The meet held ${allEvents.length} events (${allEvents.map(toOslEvent).join(", ")}), and OpenStreetlifting ` +
        `stores each as its own competition. This is the ${oslEvent} competition, named "${competitionName}": ` +
        "rename it if the federation uses another name.",
    );
  }

  const hasDivisions = new Set(results.map((r) => r.category.division)).size > 1;
  const hasWeightClasses = results.some((r) => r.category.weightClassStr !== "");
  const hasMixed = results.some((r) => r.category.sex === "Mx");

  // Mixed contests need a ranking metric.
  const scoring = hasMixed ? (useRis ? "ris" : "total") : null;

  const csv = new Csv();
  csv.fieldnames = [
    ...(hasDivisions ? ["Division"] : []),
    "Sex",
    ...(hasMixed ? ["CategorySex"] : []),
    ...(hasWeightClasses ? ["WeightClassKg"] : []),
    "FirstName",
    "LastName",
    "Disambiguation",
    "Country",
    "BodyweightKg",
    "ReportedRis",
    "TotalKg",
    "Status",
    "StatusReason",
    ...(useRis ? ["ReportedRisEdition"] : []),
  ];
  for (const movement of MOVEMENTS) {
    for (let i = 1; i <= 3; i++) csv.fieldnames.push(`${movement.column}${i}Kg`);
    csv.fieldnames.push(`Best${movement.column}Kg`);
  }

  for (const { category, orderedEntries } of results) {
    for (const entry of orderedEntries) {
      // Mx lifters have no RIS formula, and OpenStreetlifting needs Sex M or F.
      if (entry.sex === "Mx") {
        warnings.push(
          `${entry.name}: OpenStreetlifting records each athlete as M or F. ` +
            `Fill in their Sex and set CategorySex=MX for the mixed contest.`,
        );
      }

      const row: Array<string> = Array(csv.fieldnames.length).fill("");
      const set = (column: string, value: string) => {
        row[csv.index(column)] = value;
      };

      if (hasDivisions) set("Division", csvString(category.division));
      set("Sex", entry.sex === "Mx" ? "" : entry.sex);
      if (hasWeightClasses) {
        // Once the column exists, every row needs a class.
        if (category.weightClassStr === "") {
          warnings.push(
            `${entry.name}: no weight class, since they have no bodyweight or their sex has no classes. ` +
              "Fill in WeightClassKg, as the archive requires it on every row.",
          );
        }
        set("WeightClassKg", category.weightClassStr);
      }
      if (hasMixed && category.sex === "Mx") set("CategorySex", "MX");

      const { firstName, lastName } = splitName(entry.name);
      set("FirstName", csvString(firstName));
      set("LastName", csvString(lastName));

      const country = toCountryCode(entry.country, language);
      if (country === null) {
        warnings.push(`${entry.name}: country "${entry.country}" is not a known country, so it was left empty.`);
      } else {
        set("Country", country);
      }

      if (entry.bodyweightKg > 0) set("BodyweightKg", kgString(entry.bodyweightKg));

      // Attempts for the lifts of the event. Lifts outside it stay empty.
      for (const movement of MOVEMENTS) {
        if (!eventLifts.includes(movement.lift)) continue;
        for (let i = 0; i < 3; i++) {
          set(`${movement.column}${i + 1}Kg`, attemptCell(entry, movement.lift, i));
        }
        if (hasGoodLift(entry, movement.lift)) {
          set(`Best${movement.column}Kg`, kgString(getBest3LiftKg(entry, movement.lift)));
        }
      }

      if (!entryHasLifted(entry)) {
        // A no-show must have no attempts, best lifts or total.
        set("Status", "no_show");
        set("StatusReason", "Did not lift");
        for (const movement of MOVEMENTS) {
          for (let i = 1; i <= 3; i++) set(`${movement.column}${i}Kg`, "");
          set(`Best${movement.column}Kg`, "");
        }
      } else {
        const bombed = eventLifts.find((lift) => !hasGoodLift(entry, lift));
        if (bombed !== undefined) {
          // Disqualified rows keep their lifts, but have no total or RIS.
          const movement = MOVEMENTS.find((m) => m.lift === bombed);
          set("Status", "disqualified");
          set("StatusReason", `Bombed the ${movement ? movement.name : "lift"}`);
        } else {
          const totalKg = getFinalEventTotalKg(meet, entry, event);
          set("Status", "competed");
          set("TotalKg", kgString(totalKg));

          // The meet's own RIS scores are the published ones.
          if (useRis && entry.sex !== "Mx" && entry.bodyweightKg > 0) {
            const ris = getPoints(meet.formula, entry, event, totalKg, true);
            // Written as the archive does: no trailing zeros (56.8, not 56.80).
            set("ReportedRis", String(Number(ris.toFixed(2))));
            set("ReportedRisEdition", risEdition);
          }
        }
      }

      csv.rows.push(row);
    }
  }
  sortRowsAsArchive(csv);

  // The archive's results come from the meet director, so mention it.
  if (state.meet.name.trim() === "") warnings.push("The meet name is required: set it on the Meet Setup page.");
  if (state.meet.federation.trim() === "") {
    warnings.push("The federation is required: set it on the Meet Setup page.");
  }

  let competitionToml = makeCompetitionToml(meet, competitionName, oslEvent, scoring, language, warnings);
  if (warnings.length > 0) {
    const unique = Array.from(new Set(warnings));
    const header = [
      "# Exported by OpenLifter. Review these before submitting to OpenStreetlifting,",
      "# then delete this comment:",
      ...unique.map((w) => "#  - " + w),
      "",
    ].join("\n");
    competitionToml = header + "\n" + competitionToml;
  }

  return {
    event,
    oslEvent,
    folder: getOslFolder(meet, oslEvent, allEvents.length > 1),
    competitionToml,
    entriesCsv: csv.toString(),
    warnings: Array.from(new Set(warnings)),
  };
};

// Packs every competition of the meet into one ZIP, laid out as the archive's
// backend/data/competitions folder, so it can be dropped into a fork of the
// repository or sent to the maintainer as it is.
export const makeOpenStreetliftingZip = (
  state: GlobalState,
): { zip: Uint8Array; fileName: string; exports: Array<OpenStreetliftingExport> } => {
  const exports = exportAllAsOpenStreetlifting(state);
  const files: Array<ZipFile> = [];
  for (const e of exports) {
    files.push({ path: `${e.folder}/competition.toml`, content: e.competitionToml });
    files.push({ path: `${e.folder}/entries.csv`, content: e.entriesCsv });
  }
  const meetSlug = getOslFolder(state.meet, "", false).split("/")[2];
  return { zip: makeZip(files), fileName: `openstreetlifting-${meetSlug}.zip`, exports };
};

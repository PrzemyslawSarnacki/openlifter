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

import rootReducer from "../../reducers/rootReducer";
import { setSport, updateMeet } from "../../actions/meetSetupActions";
import { newDefaultEntry } from "../entry";
import { BODYWEIGHT_ATTEMPT_KG } from "../sport";
import {
  exportAllAsOpenStreetlifting,
  exportAsOpenStreetlifting,
  getOslFolder,
  makeOpenStreetliftingZip,
  toSlug,
  splitName,
  toCountryCode,
  toOslEvent,
} from "./openstreetlifting";

import { Entry, LiftStatus } from "../../types/dataTypes";
import { releaseVersion } from "../../versions";
import { GlobalState } from "../../types/stateTypes";

const BW = BODYWEIGHT_ATTEMPT_KG;
const pad = (xs: Array<number>): Array<number> => [...xs, 0, 0, 0, 0, 0].slice(0, 5);
const padStatus = (xs: Array<LiftStatus>): Array<LiftStatus> => [...xs, 0, 0, 0, 0, 0].slice(0, 5) as Array<LiftStatus>;

const makeState = (entries: Array<Entry>, meetChanges: object = {}): GlobalState => {
  let state: GlobalState = rootReducer(undefined, { type: "@@INIT" } as any);
  state = rootReducer(state, setSport("streetlifting"));
  state = rootReducer(
    state,
    updateMeet({
      name: "Lomza Street Power",
      federation: "Test Federation",
      country: "Poland",
      city: "Łomża",
      date: "2026-06-13",
      ...meetChanges,
    }),
  );
  const lookup: { [id: number]: number } = {};
  entries.forEach((e, i) => (lookup[e.id] = i));
  return { ...state, registration: { nextEntryId: entries.length, entries, lookup } };
};

const lifter = (id: number, name: string, changes: Partial<Entry>): Entry => ({
  ...newDefaultEntry(id),
  name,
  sex: "M",
  bodyweightKg: 65.8,
  country: "France",
  events: ["MPIS"],
  equipment: "Bare",
  divisions: ["Open"],
  ...changes,
});

const parseCsv = (csv: string): Array<{ [column: string]: string }> => {
  const [header, ...rows] = csv.trim().split("\n");
  const columns = header.split(",");
  return rows.map((row) => {
    const cells = row.split(",");
    const obj: { [column: string]: string } = {};
    columns.forEach((c, i) => (obj[c] = cells[i]));
    return obj;
  });
};

describe("toOslEvent", () => {
  it("translates Dips to OpenStreetlifting's letter", () => {
    expect(toOslEvent("MPIS")).toEqual("MPDS");
    expect(toOslEvent("PI")).toEqual("PD");
    expect(toOslEvent("S")).toEqual("S");
  });
});

describe("toCountryCode", () => {
  it("accepts codes and English names", () => {
    expect(toCountryCode("PL", "en")).toEqual("PL");
    expect(toCountryCode("fr", "en")).toEqual("FR");
    expect(toCountryCode("Poland", "en")).toEqual("PL");
    expect(toCountryCode("  germany ", "en")).toEqual("DE");
    expect(toCountryCode("USA", "en")).toEqual("US");
    expect(toCountryCode("", "en")).toEqual("");
    expect(toCountryCode("Atlantis", "en")).toBeNull();
  });

  it("accepts names in the interface language", () => {
    expect(toCountryCode("Allemagne", "fr")).toEqual("DE");
  });
});

describe("splitName", () => {
  it("splits at the first space, putting single names in LastName", () => {
    expect(splitName("Julien Capdeville")).toEqual({ firstName: "Julien", lastName: "Capdeville" });
    expect(splitName("Anne-Sophie Le Gall")).toEqual({ firstName: "Anne-Sophie", lastName: "Le Gall" });
    expect(splitName("Madonna")).toEqual({ firstName: "", lastName: "Madonna" });
  });
});

describe("exportAsOpenStreetlifting", () => {
  // Julien Capdeville's Ace Cup 2025 results, from the OpenStreetlifting archive.
  const julien = lifter(0, "Julien Capdeville", {
    muscleupKg: pad([22.5, 25, 26.25]),
    muscleupStatus: padStatus([1, -1, 1]),
    pullupKg: pad([68.75, 72.5, 76.25]),
    pullupStatus: padStatus([1, 1, 1]),
    dipsKg: pad([125, 132.5, 138.25]),
    dipsStatus: padStatus([1, 1, 1]),
    squatKg: pad([185, 195, 202.5]),
    squatStatus: padStatus([1, 1, 1]),
  });

  const bodyweightLifter = lifter(1, "Jan Kowalski", {
    country: "PL",
    bodyweightKg: 60,
    muscleupKg: pad([BW, 5]),
    muscleupStatus: padStatus([1, -1]),
    pullupKg: pad([40]),
    pullupStatus: padStatus([1]),
    dipsKg: pad([60]),
    dipsStatus: padStatus([1]),
    squatKg: pad([120]),
    squatStatus: padStatus([1]),
  });

  const bombed = lifter(2, "Bob Bomb", {
    muscleupKg: pad([10, 10, 10]),
    muscleupStatus: padStatus([-1, -1, -1]),
    pullupKg: pad([40]),
    pullupStatus: padStatus([1]),
  });

  const noShow = lifter(3, "No Show", { muscleupKg: pad([10]) });

  it("writes entries in the archive format", () => {
    const state = makeState([julien, bodyweightLifter, bombed, noShow], { formula: "RIS 2024" });
    const { entriesCsv } = exportAsOpenStreetlifting(state, "MPIS");
    const rows = parseCsv(entriesCsv);

    const header = entriesCsv.split("\n")[0];
    expect(header).toEqual(
      "Sex,WeightClassKg,FirstName,LastName,Disambiguation,Country,BodyweightKg,ReportedRis,TotalKg,Status," +
        "StatusReason,ReportedRisEdition," +
        "MuscleUp1Kg,MuscleUp2Kg,MuscleUp3Kg,BestMuscleUpKg,PullUp1Kg,PullUp2Kg,PullUp3Kg,BestPullUpKg," +
        "Dips1Kg,Dips2Kg,Dips3Kg,BestDipsKg,Squat1Kg,Squat2Kg,Squat3Kg,BestSquatKg",
    );

    const j = rows.find((r) => r.LastName === "Capdeville");
    expect(j).toMatchObject({
      Sex: "M",
      WeightClassKg: "66",
      FirstName: "Julien",
      Country: "FR",
      BodyweightKg: "65.8",
      TotalKg: "443.25",
      ReportedRis: "108.5",
      ReportedRisEdition: "2024",
      Status: "competed",
      MuscleUp1Kg: "22.5",
      MuscleUp2Kg: "25x",
      MuscleUp3Kg: "26.25",
      BestMuscleUpKg: "26.25",
      Dips3Kg: "138.25",
      BestSquatKg: "202.5",
    });

    // A successful bodyweight attempt is a recorded 0, not a missing value.
    const k = rows.find((r) => r.LastName === "Kowalski");
    expect(k).toMatchObject({
      Country: "PL",
      MuscleUp1Kg: "0",
      MuscleUp2Kg: "5x",
      MuscleUp3Kg: "",
      BestMuscleUpKg: "0",
      TotalKg: "220",
      Status: "competed",
    });

    const b = rows.find((r) => r.LastName === "Bomb");
    expect(b).toMatchObject({
      Status: "disqualified",
      StatusReason: "Bombed the muscle-up",
      TotalKg: "",
      ReportedRis: "",
      MuscleUp1Kg: "10x",
      PullUp1Kg: "40",
    });

    const n = rows.find((r) => r.LastName === "Show");
    expect(n).toMatchObject({ Status: "no_show", TotalKg: "", MuscleUp1Kg: "", BestMuscleUpKg: "" });
  });

  it("writes the competition details", () => {
    const state = makeState([julien], { lengthDays: 2, state: "Podlaskie" });
    const { competitionToml, warnings } = exportAsOpenStreetlifting(state, "MPIS");
    expect(warnings).toEqual([]);
    expect(competitionToml).toEqual(
      [
        'event = "MPDS"',
        `sources = ["Official results recorded in OpenLifter ${releaseVersion}"]`,
        "",
        "[competition]",
        'name = "Lomza Street Power"',
        'start_date = "2026-06-13"',
        'end_date = "2026-06-14"',
        'city = "Łomża"',
        'region = "Podlaskie"',
        'country = "PL"',
        'status = "completed"',
        "",
        "[federation]",
        'name = "Test Federation"',
        "",
      ].join("\n"),
    );
  });

  it("omits RIS unless the meet scores by RIS", () => {
    const state = makeState([julien], { formula: "Total" });
    const { entriesCsv } = exportAsOpenStreetlifting(state, "MPIS");
    expect(entriesCsv).not.toContain("ReportedRisEdition");
    expect(parseCsv(entriesCsv)[0].ReportedRis).toEqual("");
  });

  it("warns about what the archive can't hold", () => {
    const state = makeState([julien, bodyweightLifter], { country: "" });
    const { competitionToml, warnings } = exportAsOpenStreetlifting(state, "MPIS");
    expect(warnings).toEqual(["The meet country is required: set it on the Meet Setup page."]);
    expect(competitionToml.startsWith("# Exported by OpenLifter")).toBe(true);
  });

  it("exports each event as its own competition", () => {
    const pd = lifter(4, "Pull Dip", {
      events: ["PI"],
      pullupKg: pad([40]),
      pullupStatus: padStatus([1]),
      dipsKg: pad([60]),
      dipsStatus: padStatus([1]),
    });
    const exports = exportAllAsOpenStreetlifting(makeState([julien, pd]));
    expect(exports.map((e) => e.oslEvent)).toEqual(["MPDS", "PD"]);

    const [all4, pullDip] = exports;
    expect(all4.competitionToml).toContain('name = "Lomza Street Power (MPDS)"');
    expect(parseCsv(all4.entriesCsv).map((r) => r.LastName)).toEqual(["Capdeville"]);

    expect(pullDip.competitionToml).toContain('event = "PD"');
    expect(pullDip.competitionToml).toContain('name = "Lomza Street Power (PD)"');
    const [row] = parseCsv(pullDip.entriesCsv);
    expect(row.LastName).toEqual("Dip");
    expect(row.TotalKg).toEqual("100");
    expect(row.Status).toEqual("competed");
    // RIS only scores MPDS.
    expect(row.ReportedRis).toEqual("");
    expect(pullDip.entriesCsv).not.toContain("ReportedRisEdition");
    // Movements outside the event stay as empty columns.
    expect(row.MuscleUp1Kg).toEqual("");
    expect(row.Squat1Kg).toEqual("");

    for (const e of exports) {
      expect(e.warnings.some((w) => w.includes("held 2 events (MPDS, PD)"))).toBe(true);
    }
  });

  it("exports a single-lift meet", () => {
    const muscleUp = lifter(5, "Solo Muscle", {
      events: ["M"],
      muscleupKg: pad([BW, 20]),
      muscleupStatus: padStatus([1, 1]),
    });
    const [only] = exportAllAsOpenStreetlifting(makeState([muscleUp]));
    expect(only.oslEvent).toEqual("M");
    expect(only.competitionToml).toContain('name = "Lomza Street Power"');
    expect(only.warnings).toEqual([]);
    const [row] = parseCsv(only.entriesCsv);
    expect([row.MuscleUp1Kg, row.MuscleUp2Kg, row.BestMuscleUpKg, row.TotalKg]).toEqual(["0", "20", "20", "20"]);
  });

  it("warns about rows without a weight class", () => {
    const mx = lifter(6, "Alex Mixed", { sex: "Mx", pullupKg: pad([40]), pullupStatus: padStatus([1]) });
    const { warnings } = exportAsOpenStreetlifting(makeState([julien, mx]), "MPIS");
    expect(warnings.some((w) => w.includes("Alex Mixed: no weight class"))).toBe(true);
  });

  it("orders rows as the archive does: men, women, classes ascending, then by name", () => {
    const pull = { pullupKg: pad([40]), pullupStatus: padStatus([1]) };
    const entries = [
      lifter(1, "Zoe Heavy", { ...pull, sex: "F", bodyweightKg: 75 }),
      lifter(2, "Ann Light", { ...pull, sex: "F", bodyweightKg: 50 }),
      lifter(3, "Max Open", { ...pull, bodyweightKg: 120 }),
      lifter(4, "Bob Zed", { ...pull, bodyweightKg: 65 }),
      lifter(5, "Al Abel", { ...pull, bodyweightKg: 64 }),
    ];
    const rows = parseCsv(exportAsOpenStreetlifting(makeState(entries), "MPIS").entriesCsv);
    expect(rows.map((r) => `${r.Sex} ${r.WeightClassKg} ${r.LastName}`)).toEqual([
      "M 66 Abel",
      "M 66 Zed",
      "M 101+ Open",
      "F 52 Light",
      "F 70+ Heavy",
    ]);
  });

  it("adds a Division column only when there are several divisions", () => {
    const junior = lifter(5, "Young Lifter", {
      divisions: ["Junior"],
      pullupKg: pad([40]),
      pullupStatus: padStatus([1]),
    });
    const state = makeState([julien, junior]);
    const rows = parseCsv(exportAsOpenStreetlifting(state, "MPIS").entriesCsv);
    expect(rows.map((r) => r.Division).sort()).toEqual(["Junior", "Open"]);
  });
});

describe("archive folders", () => {
  it("names folders as the archive does", () => {
    expect(toSlug("Łomża Street Power")).toEqual("lomza-street-power");
    expect(toSlug("Interrégionale Nord-Est")).toEqual("interregionale-nord-est");
    expect(toSlug("  FNSL!! ")).toEqual("fnsl");

    const meet = makeState([]).meet;
    expect(getOslFolder(meet, "MPDS", false)).toEqual("test-federation/2026/lomza-street-power-2026");
    expect(getOslFolder(meet, "PD", true)).toEqual("test-federation/2026/lomza-street-power-pd-2026");
    // A year already in the name isn't repeated.
    expect(getOslFolder({ ...meet, name: "Lomza Street Power 2026" }, "MPDS", false)).toEqual(
      "test-federation/2026/lomza-street-power-2026",
    );
  });

  it("packs every competition into one ZIP in the archive layout", () => {
    const pd = lifter(4, "Pull Dip", { events: ["PI"], pullupKg: pad([40]), pullupStatus: padStatus([1]) });
    const all4 = lifter(1, "All Four", { muscleupKg: pad([10]), muscleupStatus: padStatus([1]) });
    const { zip, fileName, exports } = makeOpenStreetliftingZip(makeState([all4, pd]));
    expect(fileName).toEqual("openstreetlifting-lomza-street-power-2026.zip");
    expect(exports.map((e) => e.folder)).toEqual([
      "test-federation/2026/lomza-street-power-mpds-2026",
      "test-federation/2026/lomza-street-power-pd-2026",
    ]);

    // A ZIP starts with a local file header and ends with the end record,
    // which counts four files: two per competition.
    const view = new DataView(zip.buffer);
    expect(view.getUint32(0, true)).toEqual(0x04034b50);
    const end = zip.length - 22;
    expect(view.getUint32(end, true)).toEqual(0x06054b50);
    expect(view.getUint16(end + 10, true)).toEqual(4);
  });
});

describe("custom weight classes", () => {
  const withBodyweight = (id: number, name: string, bodyweightKg: number) =>
    lifter(id, name, { bodyweightKg, pullupKg: pad([40]), pullupStatus: padStatus([1]) });

  it("exports classes like -75, -85 and +85", () => {
    const state = makeState(
      [withBodyweight(1, "Light One", 70), withBodyweight(2, "Middle One", 85), withBodyweight(3, "Heavy One", 92)],
      { weightClassesKgMen: [75, 85] },
    );
    const rows = parseCsv(exportAsOpenStreetlifting(state, "MPIS").entriesCsv);
    expect(rows.map((r) => r.WeightClassKg)).toEqual(["75", "85", "85+"]);
  });

  it("leaves the class column out of an open meet without classes", () => {
    const state = makeState([withBodyweight(1, "Light One", 70), withBodyweight(2, "Heavy One", 92)], {
      weightClassesKgMen: [],
    });
    const { entriesCsv, warnings } = exportAsOpenStreetlifting(state, "MPIS");
    expect(entriesCsv).not.toContain("WeightClassKg");
    expect(warnings).toEqual([]);
  });
});

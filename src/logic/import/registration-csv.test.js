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

import { Csv } from "../export/csv";
import { makeExampleRegistrationsCsv, loadRegistrations } from "./registration-csv";
import { getString } from "../strings";

import rootReducer from "../../reducers/rootReducer";

const makeState = (language) => {
  const state = rootReducer({}, "OVERWRITE_STORE"); // Get a default global state.
  state.meet.divisions = [
    getString("import.example-division1", language),
    getString("import.example-division2", language),
  ];
  return state;
};

describe("loadRegistrations", () => {
  it("can load the example in German", () => {
    const example = makeExampleRegistrationsCsv("de");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("de"), csv, "de");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("can load the example in Greek", () => {
    const example = makeExampleRegistrationsCsv("el");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("el"), csv, "el");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("can load the example in English", () => {
    const example = makeExampleRegistrationsCsv("en");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("en"), csv, "en");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("can load the example in Esperanto", () => {
    const example = makeExampleRegistrationsCsv("eo");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("eo"), csv, "eo");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("can load the example in Spanish", () => {
    const example = makeExampleRegistrationsCsv("es");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("es"), csv, "es");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("can load the example in Estonian", () => {
    const example = makeExampleRegistrationsCsv("et");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("et"), csv, "et");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("can load the example in French", () => {
    const example = makeExampleRegistrationsCsv("fr");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("fr"), csv, "fr");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("can load the example in Croatian", () => {
    const example = makeExampleRegistrationsCsv("hr");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("hr"), csv, "hr");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("can load the example in Italian", () => {
    const example = makeExampleRegistrationsCsv("it");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("it"), csv, "it");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("can load the example in Lithuanian", () => {
    const example = makeExampleRegistrationsCsv("lt");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("lt"), csv, "lt");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("can load the example in Dutch", () => {
    const example = makeExampleRegistrationsCsv("nl");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("nl"), csv, "nl");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("can load the example in Portuguese", () => {
    const example = makeExampleRegistrationsCsv("pt");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("pt"), csv, "pt");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("can load the example in Russian", () => {
    const example = makeExampleRegistrationsCsv("ru");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("ru"), csv, "ru");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("can load the example in Turkish", () => {
    const example = makeExampleRegistrationsCsv("tr");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("tr"), csv, "tr");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("can load the example in Ukrainian", () => {
    const example = makeExampleRegistrationsCsv("uk");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("uk"), csv, "uk");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("can load the example in Simplified Chinese", () => {
    const example = makeExampleRegistrationsCsv("zh-Hans");
    expect(typeof example).toEqual("string");

    const csv = new Csv();
    expect(typeof csv.fromString(example)).toEqual("object");

    const entries = loadRegistrations(makeState("zh-Hans"), csv, "zh-Hans");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations", () => {
  it("should ignore rows where every field is empty", () => {
    const example = makeExampleRegistrationsCsv("en");
    const csv = new Csv().fromString(example);

    const emptyRow = Array(csv.fieldnames.length).fill("");
    csv.rows.push(emptyRow);

    const entries = loadRegistrations(makeState("en"), csv, "en");
    expect(typeof entries).toEqual("object");
  });
});

describe("loadRegistrations for streetlifting", () => {
  const makeStreetState = (language) => {
    // Copy, since the default state shares the reducer's initial objects.
    const state = makeState(language);
    return { ...state, meet: { ...state.meet, sport: "streetlifting" } };
  };

  it("loads the streetlifting example, with a bodyweight muscle-up opener", () => {
    const csv = new Csv().fromString(makeExampleRegistrationsCsv("en", "streetlifting"));
    const entries = loadRegistrations(makeStreetState("en"), csv, "en");
    expect(Array.isArray(entries)).toBe(true);

    const entry = entries[0];
    expect(entry.events).toEqual(["MPIS"]);
    expect(entry.equipment).toEqual("Bare");
    expect(entry.muscleupKg[0]).toBeLessThan(0); // Declared at bodyweight.
    expect(entry.pullupKg[0]).toEqual(40);
    expect(entry.dipsKg[0]).toEqual(60);
    expect(entry.squatKg[0]).toEqual(150);
  });

  it("reads D as Dips in streetlifting events", () => {
    const csv = new Csv().fromString(makeExampleRegistrationsCsv("en", "streetlifting"));
    csv.rows[0][csv.index("Event1")] = "PD";
    const entries = loadRegistrations(makeStreetState("en"), csv, "en");
    expect(entries[0].events).toEqual(["PI"]);
    // Openers for lifts outside the event are ignored.
    expect(entries[0].muscleupKg[0]).toEqual(0);
    expect(entries[0].squatKg[0]).toEqual(0);
  });

  it("rejects powerlifting events, listing the streetlifting ones", () => {
    const csv = new Csv().fromString(makeExampleRegistrationsCsv("en", "streetlifting"));
    csv.rows[0][csv.index("Event1")] = "SBD";
    const error = loadRegistrations(makeStreetState("en"), csv, "en");
    expect(typeof error).toEqual("string");
    expect(error).toContain("MPDS");
  });

  it("still requires Equipment for powerlifting", () => {
    const csv = new Csv().fromString(makeExampleRegistrationsCsv("en", "streetlifting"));
    const error = loadRegistrations(makeState("en"), csv, "en");
    expect(typeof error).toEqual("string");
  });
});

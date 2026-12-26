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

import { getLayoutChoice, isPhoneLayout, setLayoutChoice } from "./phoneLayout";

const setScreenWidth = (narrow: boolean) => {
  window.matchMedia = ((query: string) => ({ matches: narrow, media: query })) as any;
};

describe("phone layout", () => {
  afterEach(() => setLayoutChoice("auto"));

  it("follows the screen width by default", () => {
    setScreenWidth(true);
    expect(isPhoneLayout()).toBe(true);
    setScreenWidth(false);
    expect(isPhoneLayout()).toBe(false);
  });

  it("keeps the layout the person chose", () => {
    setScreenWidth(true);
    setLayoutChoice("full");
    expect(getLayoutChoice()).toBe("full");
    expect(isPhoneLayout()).toBe(false);

    setScreenWidth(false);
    setLayoutChoice("phone");
    expect(isPhoneLayout()).toBe(true);

    setLayoutChoice("auto");
    expect(getLayoutChoice()).toBe("auto");
    expect(isPhoneLayout()).toBe(false);
  });
});

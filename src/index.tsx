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

import React from "react";
import ReactDOM from "react-dom";

import * as serviceWorker from "./serviceWorker";
import App from "./App";
import { UPDATE_EVENT } from "./components/UpdateBanner";
import { getDisplayWindow } from "./logic/displayWindows";

import "./bootstrap-custom/bootstrap.scss";
import "react-datepicker/dist/react-datepicker.css";
import "./phone.scss";

const rootElement = document.getElementById("root");
if (rootElement !== null) {
  ReactDOM.render(<App />, rootElement);
}

// Keep the app working offline, so a meet survives the venue's Wi-Fi
// dropping. New versions wait until the user chooses to reload.
serviceWorker.register({
  onUpdate: (registration: ServiceWorkerRegistration) => {
    // Phones, tablets and screens (referees, lifters, overlays) keep nothing
    // of their own, so they start a new version straight away: otherwise
    // they would keep running the old one, with nobody to press a button.
    const waiting = registration.waiting;
    if (getDisplayWindow() !== null && waiting !== null) {
      let reloaded = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloaded) return;
        reloaded = true;
        window.location.reload();
      });
      waiting.postMessage({ type: "SKIP_WAITING" });
      return;
    }
    // The scoring computer asks first, so a meet is never interrupted.
    window.dispatchEvent(new CustomEvent(UPDATE_EVENT, { detail: registration }));
  },
});

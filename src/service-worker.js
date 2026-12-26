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

/* eslint-disable no-restricted-globals */

// Lets OpenLifter keep working without a network: once the app has loaded,
// every file it needs is kept in the browser, so a meet can go on when the
// venue's Wi-Fi drops. Create React App builds this file into the site.
//
// A new version is downloaded in the background but only starts when the
// page asks for it (see UpdateBanner), never in the middle of a meet.

import { clientsClaim } from "workbox-core";
import { precacheAndRoute, createHandlerBoundToURL } from "workbox-precaching";
import { registerRoute, NavigationRoute } from "workbox-routing";

clientsClaim();

// The app's own files, as listed by the build.
precacheAndRoute(self.__WB_MANIFEST);

// Every page of the app is the same index.html, which then shows the page
// named in the address, like "?lifting".
registerRoute(new NavigationRoute(createHandlerBoundToURL(process.env.PUBLIC_URL + "/index.html")));

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

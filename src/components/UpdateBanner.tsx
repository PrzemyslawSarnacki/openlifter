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

// Offers to start a new version of OpenLifter once it has downloaded in the
// background. It never reloads by itself, so a meet in progress isn't
// interrupted; the meet is saved in the browser either way.

import React from "react";
import { FormattedMessage } from "react-intl";

import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";

export const UPDATE_EVENT = "openlifter-update-ready";

interface State {
  waiting: ServiceWorker | null;
}

class UpdateBanner extends React.Component<{}, State> {
  constructor(props: {}) {
    super(props);
    this.state = { waiting: null };
  }

  componentDidMount() {
    window.addEventListener(UPDATE_EVENT, this.handleUpdate);
  }

  componentWillUnmount() {
    window.removeEventListener(UPDATE_EVENT, this.handleUpdate);
  }

  handleUpdate = (event: Event) => {
    const registration = (event as CustomEvent<ServiceWorkerRegistration>).detail;
    if (registration && registration.waiting) this.setState({ waiting: registration.waiting });
  };

  handleReload = () => {
    const waiting = this.state.waiting;
    if (waiting === null) return;
    navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload());
    waiting.postMessage({ type: "SKIP_WAITING" });
  };

  render() {
    if (this.state.waiting === null) return null;
    return (
      <Alert variant="info" style={{ margin: "8px 20px" }} onClose={() => this.setState({ waiting: null })} dismissible>
        <FormattedMessage
          id="update.ready"
          defaultMessage="A new version of OpenLifter is ready. Your meet is saved; reload when it suits you."
        />{" "}
        <Button size="sm" variant="info" onClick={this.handleReload}>
          <FormattedMessage id="update.reload" defaultMessage="Reload now" />
        </Button>
      </Alert>
    );
  }
}

export default UpdateBanner;

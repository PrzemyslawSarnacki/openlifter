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

// The results of the whole meet, laid out to print or save as a PDF.

import React from "react";
import { connect } from "react-redux";
import { FormattedMessage } from "react-intl";

import Button from "react-bootstrap/Button";

import ByDivision from "../results/ByDivision";
import MeetHeader from "./MeetHeader";

import styles from "./Print.module.scss";

class PrintResults extends React.Component {
  componentDidMount() {
    document.body.style.background = "#ffffff";
  }

  render() {
    return (
      <div className={styles.page}>
        <div className={styles.screenOnly}>
          <Button onClick={() => window.print()}>
            <FormattedMessage id="print.print-button" defaultMessage="Print or save as PDF" />
          </Button>
        </div>
        <MeetHeader />
        <ByDivision day={0} />
      </div>
    );
  }
}

export default connect()(PrintResults);

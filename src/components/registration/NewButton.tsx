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

// Defines the button that adds a new entry to the registrations table.

import React from "react";
import { connect } from "react-redux";
import { FormattedMessage } from "react-intl";

import Button from "react-bootstrap/Button";

import { newRegistration } from "../../actions/registrationActions";

import { Entry, Sport } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";
import { getDefaultEquipment, getFullEventForSport } from "../../logic/sport";
import { Dispatch } from "redux";

interface StateProps {
  sport: Sport;
}

interface DispatchProps {
  newRegistration: (obj: Partial<Entry>) => void;
}

type Props = StateProps & DispatchProps;

class NewButton extends React.Component<Props> {
  constructor(props: Props) {
    super(props);
    this.handleClick = this.handleClick.bind(this);
  }

  handleClick = () => {
    if (this.props.sport === "streetlifting") {
      // Most streetlifters compete in all four lifts.
      const sport = this.props.sport;
      this.props.newRegistration({ equipment: getDefaultEquipment(sport), events: [getFullEventForSport(sport)] });
    } else {
      this.props.newRegistration({});
    }
  };

  render() {
    return (
      <Button onClick={this.handleClick} variant="primary" size="lg" block>
        <FormattedMessage id="registration.button-new-lifter" defaultMessage="New Lifter" />
      </Button>
    );
  }
}

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => {
  return {
    newRegistration: (obj: Partial<Entry>) => dispatch(newRegistration(obj)),
  };
};

const mapStateToProps = (state: GlobalState): StateProps => ({
  sport: state.meet.sport,
});

export default connect(mapStateToProps, mapDispatchToProps)(NewButton);

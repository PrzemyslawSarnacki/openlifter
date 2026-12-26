// vim: set ts=2 sts=2 sw=2 et:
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

// Chooses and loads an example meet: any event of either sport, in kg or lb.

import React from "react";
import { connect } from "react-redux";
import { Dispatch } from "redux";

import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import Modal from "react-bootstrap/Modal";
import { LinkContainer } from "react-router-bootstrap";

import { overwriteStore } from "../../actions/globalActions";
import {
  buildExampleMeet,
  ExampleChoice,
  getExampleChoices,
  LOMZA_EXAMPLE_ID,
  makeLomzaExample,
} from "../../logic/exampleMeet";
import { getLiftsInEvent, getFullEventForSport, liftToTranslationId } from "../../logic/sport";
import { getString, localizeEvent, localizeSport } from "../../logic/strings";
import { Event, Language, Sport } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

interface OwnProps {
  show: boolean;
  close: () => void;
}

interface StateProps {
  meetName: string;
  lifters: number;
  language: Language;
}

interface DispatchProps {
  load: (state: GlobalState) => void;
}

type Props = OwnProps & StateProps & DispatchProps;

interface InternalState {
  sport: Sport;
  choice: string;
  inKg: boolean;
}

const SPORTS: ReadonlyArray<Sport> = ["streetlifting", "powerlifting"];

class ExampleMeetModal extends React.Component<Props, InternalState> {
  state: InternalState = { sport: "streetlifting", choice: LOMZA_EXAMPLE_ID, inKg: true };

  // "MPDS: Muscle-up, Pull-up, Dips, Squat".
  describeEvent = (event: Event): string => {
    const language = this.props.language;
    const lifts = getLiftsInEvent(event).map((lift) => getString(liftToTranslationId(lift), language));
    return `${localizeEvent(event, language)}: ${lifts.join(", ")}`;
  };

  describeChoice = (choice: ExampleChoice): string => {
    if (choice.events.length === 1) return this.describeEvent(choice.events[0]);
    const events = choice.events.map((e) => localizeEvent(e, this.props.language)).join(" + ");
    return getString("examples.mixed", this.props.language).replace("{events}", events);
  };

  chooseSport = (sport: Sport) => {
    const choice = sport === "streetlifting" ? LOMZA_EXAMPLE_ID : `${sport}-${getFullEventForSport(sport)}`;
    this.setState({ sport, choice });
  };

  load = () => {
    const { language } = this.props;
    const { sport, choice, inKg } = this.state;
    if (choice === LOMZA_EXAMPLE_ID) {
      this.props.load(makeLomzaExample(language, inKg));
    } else {
      const picked = getExampleChoices(sport).find((c) => c.id === choice);
      if (picked === undefined) return;
      this.props.load(buildExampleMeet({ sport, events: picked.events, inKg }, language));
    }
    this.props.close();
  };

  render() {
    const { language, meetName, lifters } = this.props;
    const { sport, choice, inKg } = this.state;
    const choices = getExampleChoices(sport);
    const replaces = meetName !== "" || lifters > 0;
    return (
      <Modal show={this.props.show} onHide={this.props.close}>
        <Modal.Header closeButton>
          <Modal.Title>{getString("examples.title", language)}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>{getString("examples.intro", language)}</p>
          <Form.Group>
            <Form.Label>{getString("examples.sport", language)}</Form.Label>
            <Form.Control
              as="select"
              className="custom-select"
              value={sport}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => this.chooseSport(e.currentTarget.value as Sport)}
            >
              {SPORTS.map((s) => (
                <option key={s} value={s}>
                  {localizeSport(s, language)}
                </option>
              ))}
            </Form.Control>
          </Form.Group>
          <Form.Group>
            <Form.Label>{getString("examples.event", language)}</Form.Label>
            <Form.Control
              as="select"
              className="custom-select"
              value={choice}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => this.setState({ choice: e.currentTarget.value })}
            >
              {sport === "streetlifting" && (
                <option value={LOMZA_EXAMPLE_ID}>{getString("examples.lomza", language)}</option>
              )}
              {choices.map((c) => (
                <option key={c.id} value={c.id}>
                  {this.describeChoice(c)}
                </option>
              ))}
            </Form.Control>
            {choice === LOMZA_EXAMPLE_ID && (
              <Form.Text className="text-muted">{getString("examples.lomza-help", language)}</Form.Text>
            )}
          </Form.Group>
          <Form.Group>
            <Form.Label>{getString("examples.units", language)}</Form.Label>
            <div>
              <Form.Check
                inline
                type="radio"
                id="example-kg"
                label={getString("common.kilograms", language)}
                checked={inKg}
                onChange={() => this.setState({ inKg: true })}
              />
              <Form.Check
                inline
                type="radio"
                id="example-lb"
                label={getString("common.pounds", language)}
                checked={!inKg}
                onChange={() => this.setState({ inKg: false })}
              />
            </div>
          </Form.Group>
          {replaces && <Alert variant="warning">{getString("examples.replace-warning", language)}</Alert>}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={this.props.close}>
            {getString("common.button-close", language)}
          </Button>
          <LinkContainer to="/lifting">
            <Button variant="primary" onClick={this.load}>
              {getString("examples.load", language)}
            </Button>
          </LinkContainer>
        </Modal.Footer>
      </Modal>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({
  meetName: state.meet.name,
  lifters: state.registration.entries.length,
  language: state.language,
});

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  load: (state: GlobalState) => dispatch(overwriteStore(state)),
});

export default connect(mapStateToProps, mapDispatchToProps)(ExampleMeetModal);

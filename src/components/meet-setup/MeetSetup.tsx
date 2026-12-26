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
import { connect } from "react-redux";
import { FormattedMessage } from "react-intl";

import Card from "react-bootstrap/Card";
import Col from "react-bootstrap/Col";
import Container from "react-bootstrap/Container";
import Form from "react-bootstrap/Form";
import FormControl from "react-bootstrap/FormControl";
import FormGroup from "react-bootstrap/FormGroup";
import Row from "react-bootstrap/Row";

import ValidatedInput from "../ValidatedInput";

import MeetDate from "./MeetDate";
import MeetLength from "./MeetLength";
import PlatformCounts from "./PlatformCounts";
import AutoFillRules from "./AutoFillRules";
import DivisionSelect from "./DivisionSelect";
import WeightClassesSelect from "./WeightClassesSelect";
import BarAndCollarsWeightKg from "./BarAndCollarsWeightKg";
import Plates from "./Plates";
import YesNoButton from "../common/YesNoButton";
import ExampleMeetModal from "../home/ExampleMeetModal";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import RulesPresets from "./RulesPresets";
import RecordsSetup from "./RecordsSetup";

import { getString, localizeEvent, localizeFormula, localizeSport } from "../../logic/strings";
import {
  getEventsForSport,
  getFormulasForSport,
  getFullEventForSport,
  getMeetEvents,
  getMeetLifts,
  isRisFormula,
} from "../../logic/sport";
import { updateMeet, setInKg, setMeetEvents, setSport } from "../../actions/meetSetupActions";

import { GlobalState, MeetState } from "../../types/stateTypes";
import { Dispatch } from "redux";
import { assertString, assertFormula, assertAgeCoefficients, assertSport } from "../../types/utils";
import { Event, Language, Sport, Validation } from "../../types/dataTypes";
import { formatClock } from "../../logic/declarationClock";
import { displayWeight } from "../../logic/units";

// The choices for the declaration clock, in seconds; 0 is off.
const DECLARATION_TIMER_CHOICES = [0, 30, 60, 90, 120, 180];

// The choices for the increase given when time runs out, in kg.
const DECLARATION_INCREASE_CHOICES = [0.5, 1, 1.25, 2.5, 5];

// The choices for the least increase after a good lift, in kg; 0 is none.
const MIN_INCREASE_CHOICES = [0, 0.5, 1, 1.25, 2.5, 5];

interface StateProps {
  meet: MeetState;
  lifters: number;
  language: Language;
}

interface DispatchProps {
  setSport: (sport: Sport) => void;
  setMeetEvents: (sport: Sport, events: ReadonlyArray<Event>) => void;
  setMeetName: (name: string) => void;
  setCountry: (country: string) => void;
  setState: (state: string) => void;
  setCity: (city: string) => void;
  setFederation: (fed: string) => void;
  setCombineSleevesAndWraps: (bool: boolean) => void;
  setCombineSingleAndMulti: (bool: boolean) => void;
  setAllow4thAttempts: (bool: boolean) => void;
  setDeclarationTimerSeconds: (seconds: number) => void;
  setDeclarationIncreaseKg: (kg: number) => void;
  setMinAttemptIncreaseKg: (kg: number) => void;
  setInKg: (bool: boolean) => void;
  setShowAlternateUnits: (bool: boolean) => void;
  setFormula: (event: React.BaseSyntheticEvent) => void;
  setAgeCoefficients: (event: React.BaseSyntheticEvent) => void;
  setRoundTotalsDown: (bool: boolean) => void;
}

type Props = StateProps & DispatchProps;

interface InternalState {
  // This is a number used to derive a `key` for many widgets.
  // Incrementing the ticker can be used to force a re-render.
  // This is used to re-render things after the "Auto-Fill" button is pressed.
  ticker: number;
  showExamples: boolean;
}

class MeetSetup extends React.Component<Props, InternalState> {
  constructor(props: Props) {
    super(props);

    this.state = {
      ticker: 0,
      showExamples: false,
    };
  }

  validateRequiredText = (value?: string): Validation => {
    if (!value) return "warning";
    if (value.includes('"')) return "error";
    return "success";
  };

  // Checkboxes for the events a streetlifting meet holds, like MPDS or PD.
  renderEventsPicker = () => {
    const meet = this.props.meet;
    const language = this.props.language;
    const chosen = getMeetEvents(meet);

    const toggle = (event: Event) => {
      const next = chosen.includes(event) ? chosen.filter((e) => e !== event) : [...chosen, event];
      // A meet holds at least one event.
      if (next.length > 0) this.props.setMeetEvents(meet.sport, next);
    };

    return (
      <FormGroup>
        <Form.Label>
          <FormattedMessage id="meet-setup.events" defaultMessage="Events at this meet" />
        </Form.Label>
        <div>
          {getEventsForSport(meet.sport).map((event) => (
            <Form.Check
              inline
              key={event}
              id={"meet-event-" + event}
              type="checkbox"
              label={localizeEvent(event, language)}
              checked={chosen.includes(event)}
              onChange={() => toggle(event)}
            />
          ))}
        </div>
        <Form.Text className="text-muted">
          <FormattedMessage
            id="meet-setup.events-help"
            defaultMessage="New lifters start in the first event checked. Lifts outside these events are hidden."
          />
        </Form.Text>
      </FormGroup>
    );
  };

  render() {
    // This is used as a key to force unit-dependent components to re-initialize state.
    const inKg = String(this.props.meet.inKg);
    const language = this.props.language;

    const stringMeetName = getString("meet-setup.meet-name", language);
    const stringFederation = getString("common.federation", language);
    const stringCountry = getString("common.country", language);
    const stringStateProvince = getString("meet-setup.state-province", language);
    const stringCityTown = getString("meet-setup.city-town", language);

    const stringKilograms = getString("common.kilograms", language);
    const stringPounds = getString("common.pounds", language);

    const stringMensClasses = getString("meet-setup.label-classes-men", language);
    const stringWomensClasses = getString("meet-setup.label-classes-women", language);
    const stringMxClasses = getString("meet-setup.label-classes-mx", language);
    const stringTotalRounding = getString("meet-setup.label-round-attempts-in-total", language);
    const sport = this.props.meet.sport;
    const isPowerlifting = sport === "powerlifting";
    const risSkipsSomeEvents =
      isRisFormula(this.props.meet.formula) &&
      getMeetEvents(this.props.meet).some((event) => event !== getFullEventForSport(sport));
    const stringNone = getString("age-coefficients.none", language);
    const stringFosterMcCulloch = getString("age-coefficients.foster-mcculloch", language);
    const stringNo = getString("common.response-no", language);
    const stringYes = getString("common.response-yes", language);

    const stringAlsoKilograms = getString("meet-setup.label-also-show-kilograms", language);
    const stringAlsoPounds = getString("meet-setup.label-also-show-pounds", language);

    return (
      <Container>
        {this.props.lifters === 0 && (
          <Alert variant="info" style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ flex: "1 1 auto" }}>{getString("examples.setup-hint", language)}</span>
            <Button variant="outline-primary" size="sm" onClick={() => this.setState({ showExamples: true })}>
              {getString("examples.button", language)}
            </Button>
          </Alert>
        )}
        <ExampleMeetModal show={this.state.showExamples} close={() => this.setState({ showExamples: false })} />
        <Row>
          <Col md={4}>
            <Card>
              <Card.Header>
                <FormattedMessage id="meet-setup.header-sanction-info" defaultMessage="Sanction Information" />
              </Card.Header>
              <Card.Body>
                <FormGroup>
                  <Form.Label>
                    <FormattedMessage id="meet-setup.sport" defaultMessage="Sport" />
                  </Form.Label>
                  <FormControl
                    as="select"
                    value={sport}
                    onChange={(e: React.BaseSyntheticEvent) => {
                      const value = e.currentTarget.value;
                      if (assertString(value) && assertSport(value)) {
                        this.props.setSport(value);
                        // Re-render the rules, which the sport's defaults replaced.
                        this.setState({ ticker: this.state.ticker + 1 });
                      }
                    }}
                    className="custom-select"
                  >
                    <option value="powerlifting">{localizeSport("powerlifting", language)}</option>
                    <option value="streetlifting">{localizeSport("streetlifting", language)}</option>
                  </FormControl>
                </FormGroup>
                {!isPowerlifting && this.renderEventsPicker()}
                <ValidatedInput
                  label={stringMeetName}
                  placeholder={stringMeetName}
                  initialValue={this.props.meet.name}
                  validate={this.validateRequiredText}
                  onSuccess={this.props.setMeetName}
                  keepMargin={true}
                />
                <ValidatedInput
                  label={stringFederation}
                  placeholder={stringFederation}
                  initialValue={this.props.meet.federation}
                  validate={this.validateRequiredText}
                  onSuccess={this.props.setFederation}
                  keepMargin={true}
                />
                <ValidatedInput
                  label={stringCountry}
                  placeholder={stringCountry}
                  initialValue={this.props.meet.country}
                  validate={this.validateRequiredText}
                  onSuccess={this.props.setCountry}
                  keepMargin={true}
                />
                <ValidatedInput
                  label={stringStateProvince}
                  placeholder={stringStateProvince}
                  initialValue={this.props.meet.state}
                  validate={this.validateRequiredText}
                  onSuccess={this.props.setState}
                  keepMargin={true}
                />
                <ValidatedInput
                  label={stringCityTown}
                  placeholder={stringCityTown}
                  initialValue={this.props.meet.city}
                  validate={this.validateRequiredText}
                  onSuccess={this.props.setCity}
                  keepMargin={true}
                />
                <MeetDate />
                <MeetLength />
                <PlatformCounts />
              </Card.Body>
            </Card>
          </Col>

          <Col md={4}>
            <Card>
              <Card.Header>
                <FormattedMessage id="meet-setup.header-rules" defaultMessage="Competition Rules" />
              </Card.Header>
              <Card.Body>
                {isPowerlifting && <AutoFillRules onChange={() => this.setState({ ticker: this.state.ticker + 1 })} />}
                {!isPowerlifting && <RulesPresets onChange={() => this.setState({ ticker: this.state.ticker + 1 })} />}
                <DivisionSelect key={this.state.ticker + "-divselect"} />
                <WeightClassesSelect sex="M" label={stringMensClasses} key={this.state.ticker + "-M"} />
                <WeightClassesSelect sex="F" label={stringWomensClasses} key={this.state.ticker + "-F"} />
                <WeightClassesSelect sex="Mx" label={stringMxClasses} key={this.state.ticker + "-Mx"} />
                {!isPowerlifting && (
                  <Form.Text className="text-muted" style={{ marginTop: "-10px", marginBottom: "16px" }}>
                    <FormattedMessage
                      id="meet-setup.weight-classes-help"
                      defaultMessage="Type each class's limit and press Enter, like -75 or 75; several at once work too, like -75 -85 +85. Lifters above the last limit form the open class (+85). Remove every class to run one open category without weight classes."
                    />
                  </Form.Text>
                )}

                <FormGroup key={this.state.ticker + "-formula"}>
                  <Form.Label>
                    <FormattedMessage id="meet-setup.formula" defaultMessage="Best Lifter Formula" />
                  </Form.Label>
                  <FormControl
                    as="select"
                    value={this.props.meet.formula}
                    onChange={this.props.setFormula}
                    className="custom-select"
                  >
                    {getFormulasForSport(sport).map((formula) => (
                      <option key={formula} value={formula}>
                        {localizeFormula(formula, language)}
                      </option>
                    ))}
                  </FormControl>
                  {risSkipsSomeEvents && (
                    <Form.Text className="text-muted">
                      <FormattedMessage
                        id="meet-setup.ris-full-event-only"
                        defaultMessage="RIS only scores lifters doing all four lifts ({event}). Lifters in other events get no points and are ranked by total."
                        values={{ event: localizeEvent(getFullEventForSport(sport), language) }}
                      />
                    </Form.Text>
                  )}
                </FormGroup>

                <FormGroup key={this.state.ticker + "-ageCoefficients"}>
                  <Form.Label>
                    <FormattedMessage
                      id="meet-setup.age-coefficients"
                      defaultMessage="Age Coefficients for Best Juniors/Masters Lifter"
                    />
                  </Form.Label>
                  <FormControl
                    as="select"
                    value={this.props.meet.ageCoefficients}
                    onChange={this.props.setAgeCoefficients}
                    className="custom-select"
                  >
                    <option key="None" value="None">
                      {stringNone}
                    </option>
                    <option key="FosterMcCulloch" value="FosterMcCulloch">
                      {stringFosterMcCulloch}
                    </option>
                  </FormControl>
                </FormGroup>

                {isPowerlifting && (
                  <>
                    <FormGroup key={this.state.ticker + "-sleeves-wraps"}>
                      <YesNoButton
                        label={
                          <FormattedMessage
                            id="meet-setup.combine-sleeves-wraps"
                            defaultMessage="Should Sleeves and Wraps be combined for placing?"
                          />
                        }
                        value={this.props.meet.combineSleevesAndWraps}
                        setValue={this.props.setCombineSleevesAndWraps}
                        yes={stringYes}
                        no={stringNo}
                      />
                    </FormGroup>

                    <FormGroup key={this.state.ticker + "-single-multi"}>
                      <YesNoButton
                        label={
                          <FormattedMessage
                            id="meet-setup.combine-single-multi"
                            defaultMessage="Should Single-ply and Multi-ply be combined for placing?"
                          />
                        }
                        value={this.props.meet.combineSingleAndMulti}
                        setValue={this.props.setCombineSingleAndMulti}
                        yes={stringYes}
                        no={stringNo}
                      />
                    </FormGroup>
                  </>
                )}

                <FormGroup key={this.state.ticker + "-4th-attempts"}>
                  <YesNoButton
                    label={
                      <FormattedMessage
                        id="meet-setup.allow-4th-attempts"
                        defaultMessage="Can lifters take 4th attempts for records?"
                      />
                    }
                    value={this.props.meet.allow4thAttempts}
                    setValue={this.props.setAllow4thAttempts}
                    yes={stringYes}
                    no={stringNo}
                  />
                </FormGroup>

                <FormGroup key={this.state.ticker + "-declaration-timer"}>
                  <Form.Label>
                    <FormattedMessage
                      id="meet-setup.declaration-timer"
                      defaultMessage="Time to declare the 2nd and 3rd attempts"
                    />
                  </Form.Label>
                  <FormControl
                    as="select"
                    value={String(this.props.meet.declarationTimerSeconds)}
                    onChange={(e: React.BaseSyntheticEvent) =>
                      this.props.setDeclarationTimerSeconds(Number(e.currentTarget.value))
                    }
                    className="custom-select"
                  >
                    {DECLARATION_TIMER_CHOICES.map((seconds) => (
                      <option key={seconds} value={String(seconds)}>
                        {seconds === 0 ? getString("meet-setup.declaration-timer-off", language) : formatClock(seconds)}
                      </option>
                    ))}
                  </FormControl>
                  <Form.Text className="text-muted">
                    <FormattedMessage
                      id="meet-setup.declaration-timer-help"
                      defaultMessage="The clock starts when an attempt is judged and stops once the lifter's next weight is entered. If time runs out, the attempt is set for them: the increase below after a good lift, or the same weight after a miss. It shows on the Lifting page and in the stream overlay."
                    />
                  </Form.Text>
                </FormGroup>

                {this.props.meet.declarationTimerSeconds > 0 && (
                  <FormGroup key={this.state.ticker + "-declaration-increase"}>
                    <Form.Label>
                      <FormattedMessage
                        id="meet-setup.declaration-increase"
                        defaultMessage="Increase after a good lift when time runs out"
                      />
                    </Form.Label>
                    <FormControl
                      as="select"
                      value={String(this.props.meet.declarationIncreaseKg)}
                      onChange={(e: React.BaseSyntheticEvent) =>
                        this.props.setDeclarationIncreaseKg(Number(e.currentTarget.value))
                      }
                      className="custom-select"
                    >
                      {DECLARATION_INCREASE_CHOICES.map((kg) => (
                        <option key={kg} value={String(kg)}>
                          {displayWeight(kg, language)} kg
                        </option>
                      ))}
                    </FormControl>
                  </FormGroup>
                )}

                <FormGroup key={this.state.ticker + "-min-increase"}>
                  <Form.Label>
                    <FormattedMessage
                      id="meet-setup.min-attempt-increase"
                      defaultMessage="Least increase after a good lift"
                    />
                  </Form.Label>
                  <FormControl
                    as="select"
                    value={String(this.props.meet.minAttemptIncreaseKg)}
                    onChange={(e: React.BaseSyntheticEvent) =>
                      this.props.setMinAttemptIncreaseKg(Number(e.currentTarget.value))
                    }
                    className="custom-select"
                  >
                    {MIN_INCREASE_CHOICES.map((kg) => (
                      <option key={kg} value={String(kg)}>
                        {kg === 0
                          ? getString("meet-setup.min-attempt-increase-none", language)
                          : displayWeight(kg, language) + " kg"}
                      </option>
                    ))}
                  </FormControl>
                  <Form.Text className="text-muted">
                    <FormattedMessage
                      id="meet-setup.min-attempt-increase-help"
                      defaultMessage="A smaller increase is highlighted in the lifting table, but still allowed."
                    />
                  </Form.Text>
                </FormGroup>

                <FormGroup>
                  <YesNoButton
                    label={stringTotalRounding}
                    value={this.props.meet.roundTotalsDown}
                    setValue={this.props.setRoundTotalsDown}
                    yes={stringYes}
                    no={stringNo}
                  />
                </FormGroup>

                <RecordsSetup />
              </Card.Body>
            </Card>
          </Col>

          <Col md={4}>
            <Card>
              <Card.Header>
                <FormattedMessage id="meet-setup.header-loading" defaultMessage="Weights and Loading" />
              </Card.Header>
              <Card.Body>
                <FormGroup>
                  <YesNoButton
                    label={
                      <FormattedMessage
                        id="meet-setup.units"
                        defaultMessage="In what units are attempts and bodyweights?"
                      />
                    }
                    value={this.props.meet.inKg}
                    setValue={this.props.setInKg}
                    yes={stringKilograms}
                    no={stringPounds}
                  />
                </FormGroup>
                <FormGroup>
                  <YesNoButton
                    label={this.props.meet.inKg ? stringAlsoPounds : stringAlsoKilograms}
                    value={this.props.meet.showAlternateUnits}
                    setValue={this.props.setShowAlternateUnits}
                    yes={stringYes}
                    no={stringNo}
                  />
                </FormGroup>
                {getMeetLifts(this.props.meet).map((lift) => (
                  <BarAndCollarsWeightKg key={lift + inKg} lift={lift} />
                ))}
                <Plates />
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({
  meet: state.meet,
  lifters: state.registration.entries.length,
  language: state.language,
});

const mapDispatchToProps = (dispatch: Dispatch): DispatchProps => ({
  setSport: (sport: Sport) => dispatch(setSport(sport)),
  setMeetEvents: (sport: Sport, events: ReadonlyArray<Event>) => dispatch(setMeetEvents(sport, events)),
  setMeetName: (name: string) => dispatch(updateMeet({ name: name })),
  setCountry: (country: string) => dispatch(updateMeet({ country: country })),
  setState: (state: string) => dispatch(updateMeet({ state: state })),
  setCity: (city: string) => dispatch(updateMeet({ city: city })),
  setFederation: (fed: string) => dispatch(updateMeet({ federation: fed })),
  setCombineSleevesAndWraps: (bool) => dispatch(updateMeet({ combineSleevesAndWraps: bool })),
  setCombineSingleAndMulti: (bool) => dispatch(updateMeet({ combineSingleAndMulti: bool })),
  setAllow4thAttempts: (bool) => dispatch(updateMeet({ allow4thAttempts: bool })),
  setDeclarationTimerSeconds: (seconds) => dispatch(updateMeet({ declarationTimerSeconds: seconds })),
  setDeclarationIncreaseKg: (kg) => dispatch(updateMeet({ declarationIncreaseKg: kg })),
  setMinAttemptIncreaseKg: (kg) => dispatch(updateMeet({ minAttemptIncreaseKg: kg })),
  setInKg: (bool) => dispatch(setInKg(bool)),
  setShowAlternateUnits: (bool) => dispatch(updateMeet({ showAlternateUnits: bool })),
  setFormula: (event) =>
    assertString(event.currentTarget.value) &&
    assertFormula(event.currentTarget.value) &&
    dispatch(updateMeet({ formula: event.currentTarget.value })),
  setAgeCoefficients: (event) =>
    assertString(event.currentTarget.value) &&
    assertAgeCoefficients(event.currentTarget.value) &&
    dispatch(updateMeet({ ageCoefficients: event.currentTarget.value })),
  setRoundTotalsDown: (bool) => {
    dispatch(updateMeet({ roundTotalsDown: bool }));
  },
});

export default connect(mapStateToProps, mapDispatchToProps)(MeetSetup);

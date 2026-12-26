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

// A sheet of QR codes, one per lifter, to hand out at weigh-ins. Each opens
// that lifter's own page, where they declare their attempts.

import React from "react";
import { connect } from "react-redux";

import Button from "react-bootstrap/Button";

import { loadRelayConfig, makeLifterLink } from "../../logic/relay";
import { deriveLifterSecret } from "../../logic/relayCrypto";
import { makeQrCode, qrSvgPath } from "../../logic/qr";
import { getString } from "../../logic/strings";

import { Entry, Language } from "../../types/dataTypes";
import { GlobalState } from "../../types/stateTypes";

import printStyles from "../print/Print.module.scss";
import styles from "./LifterCards.module.scss";

interface StateProps {
  entries: ReadonlyArray<Entry>;
  meetName: string;
  language: Language;
}

type Card = { entry: Entry; link: string; path: string; size: number };

class LifterCards extends React.Component<StateProps, { cards: Array<Card> | null; problem: string }> {
  constructor(props: StateProps) {
    super(props);
    this.state = { cards: null, problem: "" };
  }

  async componentDidMount() {
    document.body.style.background = "#ffffff";
    const config = loadRelayConfig();
    if (config === null || !config.live || !config.lifters || config.lifterSecret === "") {
      this.setState({ problem: getString("lifter-cards.not-ready", this.props.language) });
      return;
    }
    const sorted = [...this.props.entries].sort(
      (a, b) =>
        a.day - b.day || a.platform - b.platform || a.flight.localeCompare(b.flight) || a.name.localeCompare(b.name),
    );
    const cards: Array<Card> = [];
    for (const entry of sorted) {
      const link = makeLifterLink(config, entry.id, await deriveLifterSecret(config.lifterSecret, entry.id));
      const modules = makeQrCode(link);
      cards.push({ entry, link, path: qrSvgPath(modules), size: modules.length + 8 });
    }
    this.setState({ cards });
  }

  render() {
    const language = this.props.language;
    if (this.state.problem !== "") return <div className={printStyles.page}>{this.state.problem}</div>;
    if (this.state.cards === null)
      return <div className={printStyles.page}>{getString("live.connecting", language)}</div>;
    return (
      <div className={printStyles.page}>
        <div className={printStyles.screenOnly}>
          <Button onClick={() => window.print()}>{getString("print.print-button", language)}</Button>{" "}
          {getString("lifter-cards.keep-private", language)}
        </div>
        <div className={styles.grid}>
          {this.state.cards.map(({ entry, link, path, size }) => (
            <div key={entry.id} className={styles.card}>
              <svg viewBox={`0 0 ${size} ${size}`} className={styles.qr} shapeRendering="crispEdges" aria-label={link}>
                <rect width={size} height={size} fill="#ffffff" />
                <path d={path} fill="#000000" />
              </svg>
              <div className={styles.text}>
                <div className={styles.name}>{entry.name}</div>
                <div className={styles.meet}>{this.props.meetName}</div>
                <div className={styles.flight}>
                  {getString("lifter-cards.flight", language)
                    .replace("{day}", String(entry.day))
                    .replace("{flight}", entry.flight)}
                </div>
                <div className={styles.help}>{getString("lifter-cards.help", language)}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({
  entries: state.registration.entries,
  meetName: state.meet.name,
  language: state.language,
});

export default connect(mapStateToProps)(LifterCards);

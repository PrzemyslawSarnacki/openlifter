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

// Share cards: a picture of each lifter's result, sized for Instagram
// (1080×1350), drawn in the browser so nothing is uploaded anywhere.

import React from "react";
import { connect } from "react-redux";
import { saveAs } from "file-saver";

import Button from "react-bootstrap/Button";

import { describeMeet } from "./MeetHeader";
import { describeLifts, weightText } from "./resultText";
import { getLifterResults, LifterResult } from "../results/lifterResults";
import { makeZip } from "../../logic/export/zip";
import { toSlug } from "../../logic/export/openstreetlifting";
import { getString } from "../../logic/strings";
import { displayPlaceOrdinal, displayPoints } from "../../logic/units";

import { Language } from "../../types/dataTypes";
import { GlobalState, MeetState } from "../../types/stateTypes";

import styles from "./Print.module.scss";

const WIDTH = 1080;
const HEIGHT = 1350;
const GOLD = "#f2cc60";

interface StateProps {
  meet: MeetState;
  results: Array<LifterResult>;
  language: Language;
}

interface Card {
  name: string; // File name.
  dataUrl: string;
}

// Shrinks the font until the text fits the width.
const fitText = (ctx: CanvasRenderingContext2D, text: string, weight: string, maxPx: number, width: number) => {
  let size = maxPx;
  do {
    ctx.font = `${weight} ${size}px "Helvetica Neue", Arial, sans-serif`;
    size -= 4;
  } while (ctx.measureText(text).width > width && size > 16);
};

export const drawShareCard = (meet: MeetState, r: LifterResult, language: Language): string => {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (ctx === null) return "";

  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  gradient.addColorStop(0, "#1c2128");
  gradient.addColorStop(1, "#0f1115");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 0, WIDTH, 16);

  const left = 90;
  const width = WIDTH - 2 * left;
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = "#8b949e";
  fitText(ctx, meet.name.toUpperCase(), "bold", 44, width);
  ctx.fillText(meet.name.toUpperCase(), left, 150);
  fitText(ctx, describeMeet(meet), "normal", 34, width);
  ctx.fillText(describeMeet(meet), left, 200);

  ctx.fillStyle = "#ffffff";
  fitText(ctx, r.entry.name, "bold", 110, width);
  ctx.fillText(r.entry.name, left, 400);

  const placeText =
    r.place === null
      ? getString("print.share-guest", language).replace("{category}", r.title)
      : getString("print.share-place", language)
          .replace("{place}", displayPlaceOrdinal(r.place, r.entry, language))
          .replace("{category}", r.title);
  ctx.fillStyle = GOLD;
  fitText(ctx, placeText, "bold", 48, width);
  ctx.fillText(placeText, left, 480);

  ctx.fillStyle = "#8b949e";
  ctx.font = `bold 40px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText(getString("overlay.total", language).toUpperCase(), left, 640);
  ctx.fillStyle = "#ffffff";
  fitText(ctx, weightText(meet, r.totalKg, language), "bold", 200, width);
  ctx.fillText(weightText(meet, r.totalKg, language), left, 830);

  ctx.font = `normal 46px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillStyle = "#c9d1d9";
  const lines = r.lifts.length > 1 ? describeLifts(meet, r, language) : [];
  if (r.points > 0) lines.push(`${displayPoints(r.points, language)} ${getString("print.points", language)}`);
  lines.slice(0, 5).forEach((line, i) => ctx.fillText(line, left, 950 + i * 66));

  ctx.fillStyle = "#57606a";
  ctx.font = `normal 28px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText("OpenLifter", left, HEIGHT - 60);

  return canvas.toDataURL("image/png");
};

const dataUrlBytes = (dataUrl: string): Uint8Array => {
  const binary = atob(dataUrl.split(",")[1]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

class ShareCards extends React.Component<StateProps, { cards: Array<Card> }> {
  constructor(props: StateProps) {
    super(props);
    this.state = { cards: [] };
  }

  componentDidMount() {
    document.body.style.background = "#e9ecef";
    const used = new Set<string>();
    const cards = this.props.results.map((r) => {
      let name = toSlug(r.entry.name) || "lifter";
      while (used.has(name)) name += "-" + r.entry.id;
      used.add(name);
      return { name: name + ".png", dataUrl: drawShareCard(this.props.meet, r, this.props.language) };
    });
    this.setState({ cards });
  }

  handleDownloadAll = () => {
    const zip = makeZip(this.state.cards.map((c) => ({ path: c.name, content: dataUrlBytes(c.dataUrl) })));
    saveAs(new Blob([zip], { type: "application/zip" }), `share-cards-${toSlug(this.props.meet.name) || "meet"}.zip`);
  };

  render() {
    const { language } = this.props;
    const { cards } = this.state;
    return (
      <div>
        <div className={styles.screenOnly}>
          <Button onClick={this.handleDownloadAll} disabled={cards.length === 0}>
            {getString("print.share-download-all", language)}
          </Button>
          <span>
            {cards.length === 0
              ? getString("print.no-results", language)
              : getString("print.share-count", language).replace("{count}", String(cards.length))}
          </span>
        </div>
        <div className={styles.cards}>
          {cards.map((card) => (
            <figure key={card.name}>
              <a href={card.dataUrl} download={card.name}>
                <img src={card.dataUrl} alt={card.name} />
              </a>
            </figure>
          ))}
        </div>
      </div>
    );
  }
}

const mapStateToProps = (state: GlobalState): StateProps => ({
  meet: state.meet,
  results: getLifterResults(state.registration.entries, state.meet, state.language),
  language: state.language,
});

export default connect(mapStateToProps)(ShareCards);

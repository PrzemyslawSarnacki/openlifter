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

// Explains how to get an exported meet into the OpenStreetlifting archive.
//
// The archive takes no uploads: results arrive by email to its maintainer or
// as a pull request on GitHub. The export ZIP already holds the archive's
// folder layout, so either way it can be sent as it is.

import React from "react";
import { FormattedMessage } from "react-intl";

import Button from "react-bootstrap/Button";
import Modal from "react-bootstrap/Modal";

import { getString } from "../../logic/strings";
import { Language } from "../../types/dataTypes";

const REPOSITORY_URL = "https://github.com/openstreetlifting/openstreetlifting";
const CONTACT_EMAIL = "contact@openstreetlifting.org";

export type OpenStreetliftingExportSummary = {
  meetName: string;
  fileName: string;
  folders: Array<string>; // Like "fnsl/2026/lomza-street-power-2026".
  warnings: Array<string>;
};

interface Props {
  summary: OpenStreetliftingExportSummary | null;
  language: Language;
  close: () => void;
}

const link = (href: string, text: React.ReactNode) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {text}
  </a>
);

const OpenStreetliftingModal = (props: Props): JSX.Element => {
  const summary = props.summary;
  const federationFolder = summary?.folders[0]?.split("/")[0] ?? "";
  const mailto = `mailto:${CONTACT_EMAIL}?subject=` + encodeURIComponent(`Results: ${summary?.meetName ?? ""}`.trim());

  return (
    <Modal show={summary !== null} onHide={props.close} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>
          <FormattedMessage id="results.osl-submit-title" defaultMessage="Submit to OpenStreetlifting" />
        </Modal.Title>
      </Modal.Header>
      {summary !== null && (
        <Modal.Body>
          <p>
            <FormattedMessage
              id="results.osl-submit-saved"
              defaultMessage="Saved {fileName}. It holds the results laid out as the archive stores them:"
              values={{ fileName: <code>{summary.fileName}</code> }}
            />
          </p>
          <ul>
            {summary.folders.map((folder) => (
              <li key={folder}>
                <code>{folder}/</code>
              </li>
            ))}
          </ul>

          {summary.warnings.length > 0 && (
            <>
              <h6>{getString("results.export-warnings-title", props.language)}</h6>
              <ul>
                {summary.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
              <p>
                <FormattedMessage
                  id="results.osl-submit-notes"
                  defaultMessage="The same notes are at the top of each competition.toml. Fix what they ask, then delete them."
                />
              </p>
            </>
          )}

          <h6>
            <FormattedMessage id="results.osl-submit-how" defaultMessage="Then send it in one of two ways" />
          </h6>
          <ol>
            <li>
              <FormattedMessage
                id="results.osl-submit-email"
                defaultMessage="Email the ZIP to {email}, with a link to where the official results are published."
                values={{ email: link(mailto, CONTACT_EMAIL) }}
              />
            </li>
            <li>
              <FormattedMessage
                id="results.osl-submit-github"
                defaultMessage="Or open a pull request: {fork} the repository on GitHub. In your copy, open {path}, choose Add file, then Upload files, and drag in the {folder} folder from the unzipped file. Commit it to a new branch and open a pull request."
                values={{
                  fork: link(`${REPOSITORY_URL}/fork`, getString("results.osl-submit-fork", props.language)),
                  path: <code>backend/data/competitions</code>,
                  folder: <code>{federationFolder}</code>,
                }}
              />
            </li>
          </ol>
          <p className="text-muted">
            <FormattedMessage
              id="results.osl-submit-public"
              defaultMessage="OpenStreetlifting publishes names, bodyweights and results, so let your athletes know."
            />
          </p>
        </Modal.Body>
      )}
      <Modal.Footer>
        <Button variant="info" onClick={props.close}>
          {getString("common.button-close", props.language)}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default OpenStreetliftingModal;

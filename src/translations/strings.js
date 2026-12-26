// vim: set ts=2 sts=2 sw=2 et:
//
// This file is part of OpenLifter, simple Powerlifting meet software.
// Copyright (C) 2020 The OpenPowerlifting Project.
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

// This defines translation IDs that aren't provided by a <FormattedMessage/>.
//
// Because they're not defined in the source code itself, the automatic scanner
// won't pick them up. So they're defined here instead.
//
// The "manage.js" script picks these up and combines them with the automatically
// detected messages to create the JSON translation files.

let strings = [];

/* eslint-disable */

// Generic strings for common nouns that aren't really particular to a context.
strings = strings.concat([
  { id: "common.age", defaultMessage: "Age" },
  { id: "common.button-close", defaultMessage: "Close" },
  { id: "common.button-continue", defaultMessage: "Continue" },
  { id: "common.country", defaultMessage: "Country" },
  { id: "common.danger-allcaps", defaultMessage: "DANGER!!!" },
  { id: "common.federation", defaultMessage: "Federation" },
  { id: "common.kilograms", defaultMessage: "Kilograms" },
  { id: "common.name", defaultMessage: "Name" },
  { id: "common.pounds", defaultMessage: "Pounds" },
  { id: "common.response-no", defaultMessage: "No" },
  { id: "common.response-yes", defaultMessage: "Yes" },
  { id: "common.select-placeholder", defaultMessage: "Select..." },
  { id: "common.unnamed-filename", defaultMessage: "Unnamed-Meet" },
]);

// Strings for the Equipment type.
strings = strings.concat([
  { id: "equipment.bare", defaultMessage: "Bare" },
  { id: "equipment.sleeves", defaultMessage: "Sleeves" },
  { id: "equipment.wraps", defaultMessage: "Wraps" },
  { id: "equipment.single-ply", defaultMessage: "Single-ply" },
  { id: "equipment.multi-ply", defaultMessage: "Multi-ply" },
  { id: "equipment.unlimited", defaultMessage: "Unlimited" },
]);

// Strings for the Event type.
strings = strings.concat([
  { id: "event.s", defaultMessage: "S" },
  { id: "event.b", defaultMessage: "B" },
  { id: "event.d", defaultMessage: "D" },
  { id: "event.sb", defaultMessage: "SB" },
  { id: "event.sd", defaultMessage: "SD" },
  { id: "event.bd", defaultMessage: "BD" },
  { id: "event.sbd", defaultMessage: "SBD" },
]);

// Strings for the Flight type.
strings = strings.concat([
  { id: "flight.a", defaultMessage: "A" },
  { id: "flight.b", defaultMessage: "B" },
  { id: "flight.c", defaultMessage: "C" },
  { id: "flight.d", defaultMessage: "D" },
  { id: "flight.e", defaultMessage: "E" },
  { id: "flight.f", defaultMessage: "F" },
  { id: "flight.g", defaultMessage: "G" },
  { id: "flight.h", defaultMessage: "H" },
  { id: "flight.i", defaultMessage: "I" },
  { id: "flight.j", defaultMessage: "J" },
  { id: "flight.k", defaultMessage: "K" },
  { id: "flight.l", defaultMessage: "L" },
  { id: "flight.m", defaultMessage: "M" },
  { id: "flight.n", defaultMessage: "N" },
  { id: "flight.o", defaultMessage: "O" },
  { id: "flight.p", defaultMessage: "P" },
]);

// Strings for the Formula type.
strings = strings.concat([
  { id: "formula.ah", defaultMessage: "AH (Haleczko)" },
  { id: "formula.bodyweight-multiple", defaultMessage: "Bodyweight Multiple" },
  { id: "formula.dots", defaultMessage: "Dots" },
  { id: "formula.glossbrenner", defaultMessage: "Glossbrenner" },
  { id: "formula.ipf-gl-points", defaultMessage: "IPF GL Points" },
  { id: "formula.ipf-points", defaultMessage: "IPF Points" },
  { id: "formula.nasa-points", defaultMessage: "NASA Points" },
  { id: "formula.reshel", defaultMessage: "Reshel" },
  { id: "formula.schwartz-malone", defaultMessage: "Schwartz/Malone" },
  { id: "formula.total", defaultMessage: "Total" },
  { id: "formula.wilks", defaultMessage: "Wilks" },
  { id: "formula.wilks2020", defaultMessage: "Wilks2020" },
]);

// Strings for the AgeCoefficients type.
strings = strings.concat([
  { id: "age-coefficients.none", defaultMessage: "None" },
  { id: "age-coefficients.foster-mcculloch", defaultMessage: "Foster-McCulloch" },
]);

// Strings for the Sex type.
strings = strings.concat([
  { id: "sex.m", defaultMessage: "M" },
  { id: "sex.f", defaultMessage: "F" },
  { id: "sex.mx", defaultMessage: "Mx" },
]);

// Strings for error messages.
strings = strings.concat([
  { id: "error.invalid-openlifter", defaultMessage: "That didn't look like a valid OpenLifter file!" },
  { id: "error.csv-unknown-header", defaultMessage: "Unknown header {name} in column {ABC}. Here's a list of all accepted column names: {validList}." },
  { id: "error.csv-duplicate-header", defaultMessage: "The header {name} appears twice, in columns {firstABC} and {secondABC}." },
  { id: "error.csv-missing-header", defaultMessage: "The mandatory column {name} is missing." },
  { id: "error.csv-day-platform-order", defaultMessage: "The {day} column must precede the {platform} column." },
  { id: "error.csv-field-prefix", defaultMessage: "Invalid {cellType} '{cellValue}' in row {rowNumber}: " },
  { id: "error.csv-field-suffix-integer", defaultMessage: "expected an integer." },
  { id: "error.csv-field-suffix-positive", defaultMessage: "can't be less than 1." },
  { id: "error.csv-field-suffix-day-overflow", defaultMessage: "the Meet Setup page specifices only {numDays} days." },
  { id: "error.csv-field-suffix-platform-overflow", defaultMessage: "Day {dayNumber} only has {numPlatforms} platforms." },
  { id: "error.csv-field-suffix-flight-invalid", defaultMessage: "expected a valid flight." },
  { id: "error.csv-field-suffix-name-blank", defaultMessage: "every lifter must have a name." },
  { id: "error.csv-field-suffix-sex-invalid", defaultMessage: "valid sexes are {M}, {F}, and {Mx}." },
  { id: "error.csv-field-suffix-equipment-invalid", defaultMessage: "valid Equipment values are {bare}, {sleeves}, {wraps}, {single}, and {multi}." },
  { id: "error.csv-field-suffix-division-blank", defaultMessage: "the first division is mandatory." },
  { id: "error.csv-field-suffix-division-invalid", defaultMessage: "not a valid division per the Meet Setup page." },
  { id: "error.csv-field-suffix-division-duplicate", defaultMessage: "the lifter was already registered in that division by another column." },
  { id: "error.csv-field-suffix-event-blank", defaultMessage: "the first event is mandatory." },
  { id: "error.csv-field-suffix-event-duplicate", defaultMessage: "the lifter was already registered in that event by another column." },
  { id: "error.csv-field-suffix-event-invalid", defaultMessage: "valid events are {SBD}, {BD}, {SB}, {SD}, {S}, {B}, and {D}." },
  { id: "error.csv-field-suffix-date-format", defaultMessage: "date must be in the unambiguous international standard: YYYY-MM-DD." },
  { id: "error.csv-field-empty-or-positive", defaultMessage: "expected an empty cell or a positive integer." },
  { id: "error.csv-field-empty-or-positive-float", defaultMessage: "expected an empty cell or a positive decimal number." },
  { id: "error.csv-field-unknown-boolean", defaultMessage: "expected '{Yes}', '{No}', or a blank field." },
  { id: "error.internal-error", defaultMessage: "An unexpected internal error occurred." },
  { id: "error.version-mismatch", defaultMessage: "This meet uses data version {thisVersion}, but the selected file uses data version {otherVersion}." },
  { id: "error.meetname-mismatch", defaultMessage: "This meet is named '{thisName}', but the selected file is for a meet named '{otherName}'. As a safety check, the names much match for merging to be allowed." },
  { id: "error.no-platform-data", defaultMessage: "The selected file does not have any lifting data for Day {day} Platform {platform}." },
  { id: "error.not-json", defaultMessage: "Could not parse file as JSON." },
]);

// Strings for the Home page.
strings = strings.concat([
  { id: "home.error-load-popup-title", defaultMessage: "Load from File Error" },
]);

// Strings for the Meet Setup page.
strings = strings.concat([
  { id: "meet-setup.bar-weight-bench-kg", defaultMessage: "Bench Bar + Collars weight (kg)" },
  { id: "meet-setup.bar-weight-bench-lbs", defaultMessage: "Bench Bar + Collars weight (lbs)" },
  { id: "meet-setup.bar-weight-deadlift-kg", defaultMessage: "Deadlift Bar + Collars weight (kg)" },
  { id: "meet-setup.bar-weight-deadlift-lbs", defaultMessage: "Deadlift Bar + Collars weight (lbs)" },
  { id: "meet-setup.bar-weight-squat-kg", defaultMessage: "Squat Bar + Collars weight (kg)" },
  { id: "meet-setup.bar-weight-squat-lbs", defaultMessage: "Squat Bar + Collars weight (lbs)" },
  { id: "meet-setup.city-town", defaultMessage: "City/Town" },
  { id: "meet-setup.divisions-placeholder", defaultMessage: "Type a division and press Enter..." },
  { id: "meet-setup.label-also-show-kilograms", defaultMessage: "Also show attempts in kilograms?" },
  { id: "meet-setup.label-also-show-pounds", defaultMessage: "Also show attempts in pounds?" },
  { id: "meet-setup.label-classes-men", defaultMessage: "Men's Weight Classes (kg), omit SHW" },
  { id: "meet-setup.label-classes-mx", defaultMessage: "Mx Weight Classes (kg), omit SHW" },
  { id: "meet-setup.label-classes-women", defaultMessage: "Women's Weight Classes (kg), omit SHW" },
  { id: "meet-setup.label-round-attempts-in-total", defaultMessage: "Remove fractional weights from totals?" },
  { id: "meet-setup.meet-name", defaultMessage: "Meet Name" },
  { id: "meet-setup.placeholder-classes", defaultMessage: "Type a weight class and press Enter..." },
  { id: "meet-setup.plates-kg", defaultMessage: "Weight (kg)" },
  { id: "meet-setup.plates-lbs", defaultMessage: "Weight (lbs)" },
  { id: "meet-setup.rules-365strong", defaultMessage: "365Strong Rules" },
  { id: "meet-setup.rules-bp", defaultMessage: "BP Rules" },
  { id: "meet-setup.rules-gpc", defaultMessage: "GPC Rules" },
  { id: "meet-setup.rules-rps", defaultMessage: "RPS Rules" },
  { id: "meet-setup.rules-spf", defaultMessage: "SPF Rules" },
  { id: "meet-setup.rules-traditional", defaultMessage: "Traditional Rules" },
  { id: "meet-setup.rules-upa", defaultMessage: "UPA Rules" },
  { id: "meet-setup.rules-usapl", defaultMessage: "USAPL Rules" },
  { id: "meet-setup.rules-uspa", defaultMessage: "USPA Rules" },
  { id: "meet-setup.rules-uspc", defaultMessage: "USPC Rules" },
  { id: "meet-setup.rules-wabdl", defaultMessage: "WABDL Rules" },
  { id: "meet-setup.rules-wp", defaultMessage: "WP Rules" },
  { id: "meet-setup.rules-wpc", defaultMessage: "WPC Rules" },
  { id: "meet-setup.rules-wppo", defaultMessage: "WPPO Rules" },
  { id: "meet-setup.rules-wrpf", defaultMessage: "WRPF Rules" },
  { id: "meet-setup.state-province", defaultMessage: "State/Province" },
]);

// Strings for the Registration page.
strings = strings.concat([
  { id: "registration.birthdate-placeholder", defaultMessage: "YYYY-MM-DD" },
  { id: "registration.button-delete", defaultMessage: "Delete" },
  { id: "registration.importation-error", defaultMessage: "Importation Error" },
  { id: "registration.member-id-placeholder", defaultMessage: "ID" },
  { id: "registration.state-province", defaultMessage: "State" },
]);

// Strings for the CSV import/export feature on the Registration page.
strings = strings.concat([
  { id: "import.template-filename", defaultMessage: "registration-template" },
  { id: "import.export-filename", defaultMessage: "{MeetName}-Registrations" },
  { id: "import.example-name", defaultMessage: "Emily Example" },
  { id: "import.example-division1", defaultMessage: "Open" },
  { id: "import.example-division2", defaultMessage: "J20-23" },
  { id: "import.example-instagram", defaultMessage: "emily_example_" },
  { id: "import.example-notes", defaultMessage: "emily@example.com: she's the best!" },
  { id: "import.example-sex", defaultMessage: "F" },
  { id: "import.example-country", defaultMessage: "USA" },
  { id: "import.example-state", defaultMessage: "NY" },
  { id: "import.example-birthdate", defaultMessage: "1998-02-16" },
  { id: "import.column-day", defaultMessage: "Day" },
  { id: "import.column-platform", defaultMessage: "Platform" },
  { id: "import.column-flight", defaultMessage: "Flight" },
  { id: "import.column-name", defaultMessage: "Name" },
  { id: "import.column-sex", defaultMessage: "Sex" },
  { id: "import.column-equipment", defaultMessage: "Equipment" },
  { id: "import.column-division-n", defaultMessage: "Division{N}" },
  { id: "import.column-event-n", defaultMessage: "Event{N}" },
  { id: "import.column-birthdate", defaultMessage: "BirthDate" },
  { id: "import.column-age", defaultMessage: "Age" },
  { id: "import.column-bodyweight", defaultMessage: "Bodyweight" },
  { id: "import.column-squatOpener", defaultMessage: "SquatOpener" },
  { id: "import.column-squatRack", defaultMessage: "SquatRack" },
  { id: "import.column-benchOpener", defaultMessage: "BenchOpener" },
  { id: "import.column-benchRack", defaultMessage: "BenchRack" },
  { id: "import.column-deadliftOpener", defaultMessage: "DeadliftOpener" },
  { id: "import.column-memberid", defaultMessage: "MemberID" },
  { id: "import.column-country", defaultMessage: "Country" },
  { id: "import.column-state", defaultMessage: "State" },
  { id: "import.column-lot", defaultMessage: "Lot" },
  { id: "import.column-guest", defaultMessage: "Guest" },
  { id: "import.column-team", defaultMessage: "Team" },
  { id: "import.column-instagram", defaultMessage: "Instagram" },
  { id: "import.column-notes", defaultMessage: "Notes" },
]);

// Strings for the Weigh-ins page.
strings = strings.concat([
  { id: "weigh-ins.bodyweight-header-kg", defaultMessage: "Bodyweight Kg" },
  { id: "weigh-ins.bodyweight-header-lbs", defaultMessage: "Bodyweight Lbs" },
  { id: "weigh-ins.squat-header-kg", defaultMessage: "Squat Opener Kg" },
  { id: "weigh-ins.squat-header-lbs", defaultMessage: "Squat Opener Lbs" },
  { id: "weigh-ins.bench-header-kg", defaultMessage: "Bench Opener Kg" },
  { id: "weigh-ins.bench-header-lbs", defaultMessage: "Bench Opener Lbs" },
  { id: "weigh-ins.deadlift-header-kg", defaultMessage: "Deadlift Opener Kg" },
  { id: "weigh-ins.deadlift-header-lbs", defaultMessage: "Deadlift Opener Lbs" },
  { id: "weigh-ins.bodyweight-placeholder", defaultMessage: "Bwt" },
  { id: "weigh-ins.squat-rack-placeholder", defaultMessage: "S.Rack" },
  { id: "weigh-ins.squat-placeholder", defaultMessage: "Squat" },
  { id: "weigh-ins.bench-rack-placeholder", defaultMessage: "B.Rack" },
  { id: "weigh-ins.bench-placeholder", defaultMessage: "Bench" },
  { id: "weigh-ins.deadlift-placeholder", defaultMessage: "Dead" },
]);

// Strings for the Flight Order page.
strings = strings.concat([
  { id: "flight-order.squat-column-header", defaultMessage: "Squat" },
  { id: "flight-order.bench-column-header", defaultMessage: "Bench" },
  { id: "flight-order.deadlift-column-header", defaultMessage: "Deadlift" },
  { id: "flight-order.kilograms-header", defaultMessage: "Kg" },
  { id: "flight-order.pounds-header", defaultMessage: "Lbs" },
]);

// Strings for the Lifting page.
strings = strings.concat([
  { id: "lifting.column-age", defaultMessage: "Age" },
  { id: "lifting.column-b1", defaultMessage: "B1" },
  { id: "lifting.column-b2", defaultMessage: "B2" },
  { id: "lifting.column-b3", defaultMessage: "B3" },
  { id: "lifting.column-b4", defaultMessage: "B4" },
  { id: "lifting.column-bestbench", defaultMessage: "Bench" },
  { id: "lifting.column-bestsquat", defaultMessage: "Squat" },
  { id: "lifting.column-bodyweight", defaultMessage: "Bwt" },
  { id: "lifting.column-d1", defaultMessage: "D1" },
  { id: "lifting.column-d2", defaultMessage: "D2" },
  { id: "lifting.column-d3", defaultMessage: "D3" },
  { id: "lifting.column-d4", defaultMessage: "D4" },
  { id: "lifting.column-division", defaultMessage: "Division" },
  { id: "lifting.column-equipment", defaultMessage: "Equip" },
  { id: "lifting.column-finaltotal", defaultMessage: "Total" },
  { id: "lifting.column-finalpoints", defaultMessage: "Points" },
  { id: "lifting.column-lifter", defaultMessage: "Lifter" },
  { id: "lifting.column-lot", defaultMessage: "Lot" },
  { id: "lifting.column-place", defaultMessage: "Place" },
  { id: "lifting.column-projectedtotal", defaultMessage: "Total" },
  { id: "lifting.column-projectedpoints", defaultMessage: "Points" },
  { id: "lifting.column-s1", defaultMessage: "S1" },
  { id: "lifting.column-s2", defaultMessage: "S2" },
  { id: "lifting.column-s3", defaultMessage: "S3" },
  { id: "lifting.column-s4", defaultMessage: "S4" },
  { id: "lifting.column-weightclass", defaultMessage: "Class" },
  { id: "lifting.current-weight-kg-lbs", defaultMessage: "{kg}kg / {lbs}lb" },
  { id: "lifting.current-weight-kg", defaultMessage: "{kg}kg" },
  { id: "lifting.current-weight-lbs-kg", defaultMessage: "{lbs}lb / {kg}kg" },
  { id: "lifting.current-weight-lbs", defaultMessage: "{lbs}lb" },
  { id: "lifting.flight-complete", defaultMessage: "Flight Complete" },
  { id: "lifting.footer-day-template", defaultMessage: "Day {N}" },
  { id: "lifting.footer-platform-template", defaultMessage: "Platform {N}" },
  { id: "lifting.footer-flight-template", defaultMessage: "Flight {flight}" },
  { id: "lifting.footer-attempt-template", defaultMessage: "Attempt {N}" },
  { id: "lifting.footer-squat", defaultMessage: "Squat" },
  { id: "lifting.footer-bench", defaultMessage: "Bench" },
  { id: "lifting.footer-deadlift", defaultMessage: "Deadlift" },
  { id: "lifting.footer-no-flights", defaultMessage: "No Flights" },
  { id: "lifting.footer-no-lifters", defaultMessage: "No Lifters" },
  { id: "lifting.division-column-width-label", defaultMessage: "Division Column Width" },
]);

// Strings for the Results page.
strings = strings.concat([
  { id: "results.combine-platforms-header", defaultMessage: "Combine Platforms for Day {N}" },
  { id: "results.merge-platform", defaultMessage: "Merge Day {day} Platform {platform}" },
  { id: "results.export-platform", defaultMessage: "Export Day {day} Platform {platform}" },
  { id: "results.merge-error-title", defaultMessage: "Merge Error" },
  { id: "results.best-juniors-lifter", defaultMessage: "Best Juniors Lifter" },
  { id: "results.best-masters-lifter", defaultMessage: "Best Masters Lifter" },
  { id: "results.best-lifter", defaultMessage: "Best Lifter" },
  { id: "results.by-division", defaultMessage: "By Division" },
  { id: "results.all-days-together", defaultMessage: "All Days Together" },
  { id: "results.just-day-n", defaultMessage: "Just Day {N}" },
  { id: "results.platform-export-filename", defaultMessage: "{meetName}-Day-{day}-Platform-{platform}" },
  { id: "results.column-rank", defaultMessage: "Rank" },
  { id: "results.column-sex", defaultMessage: "Sex" },
  { id: "results.column-equipment", defaultMessage: "Equipment" },
  { id: "results.column-age-points", defaultMessage: "Age-Points" },
  { id: "results.value-not-applicable", defaultMessage: "N/A" },
  { id: "results.lifter-disqualified", defaultMessage: "DQ" },
  { id: "results.lifter-guest", defaultMessage: "G" },
  { id: "results.mens", defaultMessage: "Men's" },
  { id: "results.womens", defaultMessage: "Women's" },
  { id: "results.mxs", defaultMessage: "Mx" },
  { id: "results.combined-sleeves-wraps", defaultMessage: "Sleeves + Wraps" },
  { id: "results.combined-single-multi", defaultMessage: "Single-ply + Multi-ply" },
  { id: "results.spoken-unit-kilo", defaultMessage: "kilo" },
  { id: "results.spoken-unit-pound", defaultMessage: "pound" },
  { id: "results.division-template", defaultMessage: "{sex} {weightClass} {spokenUnits} {equipment} {division} {event}" },
  { id: "results.category-template", defaultMessage: "{sex} {equipment} {event}" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "lift.squat", defaultMessage: "Squat" },
  { id: "lift.bench", defaultMessage: "Bench" },
  { id: "lift.deadlift", defaultMessage: "Deadlift" },
  { id: "lift.muscleup", defaultMessage: "Muscle-up" },
  { id: "lift.pullup", defaultMessage: "Pull-up" },
  { id: "lift.dips", defaultMessage: "Dips" },
  { id: "lift.squat-short", defaultMessage: "S" },
  { id: "lift.bench-short", defaultMessage: "B" },
  { id: "lift.deadlift-short", defaultMessage: "D" },
  { id: "lift.muscleup-short", defaultMessage: "MU" },
  { id: "lift.pullup-short", defaultMessage: "PU" },
  { id: "lift.dips-short", defaultMessage: "Dip" },
  { id: "event.m", defaultMessage: "M" },
  { id: "event.p", defaultMessage: "P" },
  { id: "event.i", defaultMessage: "D" },
  { id: "event.mp", defaultMessage: "MP" },
  { id: "event.mi", defaultMessage: "MD" },
  { id: "event.ms", defaultMessage: "MS" },
  { id: "event.pi", defaultMessage: "PD" },
  { id: "event.ps", defaultMessage: "PS" },
  { id: "event.is", defaultMessage: "DS" },
  { id: "event.mpi", defaultMessage: "MPD" },
  { id: "event.mps", defaultMessage: "MPS" },
  { id: "event.mis", defaultMessage: "MDS" },
  { id: "event.pis", defaultMessage: "PDS" },
  { id: "event.mpis", defaultMessage: "MPDS" },
  { id: "formula.ris-2024", defaultMessage: "RIS (2024)" },
  { id: "formula.ris-2025", defaultMessage: "RIS (2025)" },
  { id: "formula.ris-2026", defaultMessage: "RIS (2026)" },
  { id: "sport.powerlifting", defaultMessage: "Powerlifting" },
  { id: "sport.streetlifting", defaultMessage: "Streetlifting" },
  { id: "meet-setup.belt-weight-muscleup-kg", defaultMessage: "Muscle-up Belt + Chain weight (kg)" },
  { id: "meet-setup.belt-weight-muscleup-lbs", defaultMessage: "Muscle-up Belt + Chain weight (lbs)" },
  { id: "meet-setup.belt-weight-pullup-kg", defaultMessage: "Pull-up Belt + Chain weight (kg)" },
  { id: "meet-setup.belt-weight-pullup-lbs", defaultMessage: "Pull-up Belt + Chain weight (lbs)" },
  { id: "meet-setup.belt-weight-dips-kg", defaultMessage: "Dips Belt + Chain weight (kg)" },
  { id: "meet-setup.belt-weight-dips-lbs", defaultMessage: "Dips Belt + Chain weight (lbs)" },
  { id: "error.csv-field-suffix-event-invalid-sport", defaultMessage: "valid events are {events}." },
  { id: "weigh-ins.opener-added-header-kg", defaultMessage: "{lift} Opener +Kg" },
  { id: "weigh-ins.opener-added-header-lbs", defaultMessage: "{lift} Opener +Lbs" },
  { id: "results.export-warnings-title", defaultMessage: "Check Before Submitting" },
  { id: "import.column-muscleupOpener", defaultMessage: "MuscleUpOpener" },
  { id: "import.column-pullupOpener", defaultMessage: "PullUpOpener" },
  { id: "import.column-dipsOpener", defaultMessage: "DipsOpener" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "results.osl-submit-fork", defaultMessage: "Fork" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "overlay.bodyweight", defaultMessage: "BW" },
  { id: "overlay.lift-attempt", defaultMessage: "{lift} · Attempt {attempt}" },
  { id: "overlay.total", defaultMessage: "Total" },
  { id: "overlay.place", defaultMessage: "Place" },
  { id: "overlay.next", defaultMessage: "Next" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "lifting.declarations-title", defaultMessage: "Time to declare the next attempt" },
  { id: "lifting.declaration-attempt", defaultMessage: "Attempt {attempt}" },
  { id: "lifting.declaration-time-up", defaultMessage: "Time!" },
  { id: "meet-setup.declaration-timer-off", defaultMessage: "Off" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "lifting.declaration-timed-out", defaultMessage: "Time! Set to {weight}" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "lifting.attempt-not-a-weight", defaultMessage: "This isn't a weight." },
  { id: "lifting.attempt-lower", defaultMessage: "An attempt can't be lighter than an earlier one." },
  { id: "lifting.attempt-already-made", defaultMessage: "This weight was already lifted. The next attempt must be heavier." },
  { id: "lifting.attempt-repeat", defaultMessage: "Same weight as an earlier attempt that isn't judged yet." },
  { id: "lifting.attempt-below-min-increase", defaultMessage: "Less than this meet's minimum increase after a good lift." },
  { id: "lifting.attempt-odd-increment", defaultMessage: "This weight can't be loaded with the usual plates." },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "lifting.undo-tooltip", defaultMessage: "Undo the decision on {lifter}: {lift}, attempt {attempt}" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "meet-setup.preset-applied", defaultMessage: "Applied \"{name}\"." },
  { id: "meet-setup.preset-saved", defaultMessage: "Saved \"{name}\" in this browser." },
  { id: "meet-setup.preset-import-failed", defaultMessage: "That file doesn't contain any rules presets." },
  { id: "meet-setup.preset-imported", defaultMessage: "Imported {count} preset(s)." },
  { id: "meet-setup.presets-built-in", defaultMessage: "Built in" },
  { id: "meet-setup.presets-saved", defaultMessage: "Saved in this browser" },
  { id: "meet-setup.preset-name-placeholder", defaultMessage: "Name for these rules, e.g. Polish League 2027" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "meet-setup.min-attempt-increase-none", defaultMessage: "None" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "lifting.belt-plates", defaultMessage: "Belt: {plates}" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "meet-setup.records-count", defaultMessage: "{count} record(s) loaded." },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "records.record-attempt", defaultMessage: "Record attempt" },
  { id: "records.total", defaultMessage: "Total" },
  { id: "records.record-of", defaultMessage: "{what} record: {weight}{holder}" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "announce.title", defaultMessage: "Warm-up Screen" },
  { id: "announce.now-lifting", defaultMessage: "Now lifting" },
  { id: "announce.on-deck", defaultMessage: "On deck" },
  { id: "announce.in-the-hole", defaultMessage: "In the hole" },
  { id: "announce.nobody", defaultMessage: "Waiting for the next lifter" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "print.certificate-place", defaultMessage: "{place} place" },
  { id: "print.no-results", defaultMessage: "No finished results yet." },
  { id: "print.certificate-count", defaultMessage: "{count} certificate(s), one per page. Print on A4 landscape." },
  { id: "print.certificate-heading", defaultMessage: "Certificate" },
  { id: "print.certificate-signature", defaultMessage: "Meet director" },
  { id: "print.points", defaultMessage: "points" },
  { id: "print.share-count", defaultMessage: "{count} card(s). Click a card to download it, or download them all." },
  { id: "print.share-place", defaultMessage: "{place} · {category}" },
  { id: "print.share-guest", defaultMessage: "Guest · {category}" },
  { id: "print.share-download-all", defaultMessage: "Download all (.zip)" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "backup.storage-nearly-full", defaultMessage: "This browser's storage for OpenLifter is nearly full, and new results may not be kept. Save a copy to a file now." },
  { id: "backup.save-copy", defaultMessage: "Save a copy" },
  { id: "backup.failed", defaultMessage: "The automatic backup couldn't write its file. Choose the backup file again on the Home page." },
  { id: "backup.status-on", defaultMessage: "Backing up to {file} every 2 minutes." },
  { id: "backup.status-last", defaultMessage: "Last written at {time}." },
  { id: "backup.unsupported", defaultMessage: "This browser can't save backups by itself. OpenLifter will remind you to save a copy every 30 minutes." },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "live.bad-link", defaultMessage: "This link is incomplete. Ask the scoring table for a new one." },
  { id: "live.connecting", defaultMessage: "Connecting to the meet…" },
  { id: "referee.left", defaultMessage: "Left referee" },
  { id: "referee.center", defaultMessage: "Center referee" },
  { id: "referee.right", defaultMessage: "Right referee" },
  { id: "referee.good", defaultMessage: "Good lift" },
  { id: "referee.no-lift", defaultMessage: "No lift" },
  { id: "referee.sent", defaultMessage: "Sent. You can change it until the lights show." },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "live.title", defaultMessage: "Live & Referees" },
  { id: "live.bad-database", defaultMessage: "That isn't a Firebase Realtime Database address. It ends in firebaseio.com or firebasedatabase.app." },
  { id: "live.copy", defaultMessage: "Copy" },
  { id: "live.viewer-links", defaultMessage: "Links for viewers" },
  { id: "live.view-overlay", defaultMessage: "Stream overlay" },
  { id: "live.view-results", defaultMessage: "Results" },
  { id: "live.referee-links", defaultMessage: "Links for referees" },
  { id: "live.referee-links-private", defaultMessage: "Give each referee only their own link: anyone with it can send decisions." },
  { id: "live.referee-input", defaultMessage: "Referee lights" },
  { id: "live.referee-off", defaultMessage: "Off: the scoring table presses Good Lift or No Lift" },
  { id: "live.referee-keyboard", defaultMessage: "Keypads on this computer" },
  { id: "live.referee-phones", defaultMessage: "Referees' phones (needs the live relay)" },
  { id: "live.referee-keyboard-help", defaultMessage: "Left referee: 1 good, 2 no lift. Center: 4 and 5. Right: 7 and 8. When all three have decided, the lights show for 3 seconds and the majority decision is recorded." },
  { id: "live.referee-help", defaultMessage: "When all three referees have decided, the lights show for 3 seconds and the majority decision is recorded. Undo works as usual." },
  { id: "live.relay", defaultMessage: "Live relay (optional)" },
  { id: "live.relay-intro", defaultMessage: "Lets spectators follow the meet, OBS run on another computer, referees judge from their phones, and lifters declare their attempts from theirs. Without it, everything else works offline." },
  { id: "live.api-key-placeholder", defaultMessage: "Web API key (optional, for anonymous sign-in)" },
  { id: "live.connected", defaultMessage: "Live: the meet is being shared." },
  { id: "live.go-live", defaultMessage: "Go Live" },
  { id: "live.stop", defaultMessage: "Stop Sharing" },
  { id: "live.forget", defaultMessage: "Forget These Settings" },
  { id: "live.how-to", defaultMessage: "How do I set this up?" },
  { id: "live.help-1", defaultMessage: "Create a free project at console.firebase.google.com, then add a Realtime Database to it." },
  { id: "live.help-2", defaultMessage: "Copy the database address shown at the top of its Data tab into the first field." },
  { id: "live.help-3", defaultMessage: "Recommended: under Authentication, enable Anonymous sign-in, and copy the Web API key from Project settings into the second field." },
  { id: "live.help-4", defaultMessage: "Paste these rules into the database's Rules tab and publish them. They let anyone with the meet's link watch, but only this computer change the meet." },
  { id: "live.help-free", defaultMessage: "Firebase's free plan allows 100 viewers at once, which suits most meets." },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "declare.already-lifted", defaultMessage: "That attempt has already been lifted." },
  { id: "declare.on-platform", defaultMessage: "You're on the platform for that attempt. Ask the table to change it." },
  { id: "declare.previous-first", defaultMessage: "Wait until your previous attempt has been judged." },
  { id: "declare.too-late", defaultMessage: "Time to declare has run out. The table set your attempt." },
  { id: "declare.not-allowed", defaultMessage: "Declarations from phones are switched off for this meet. Declare at the table." },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "lifter.bodyweight-short", defaultMessage: "BW" },
  { id: "lifter.accepted", defaultMessage: "Accepted. The table has your attempt." },
  { id: "lifter.no-answer", defaultMessage: "No answer from the table yet. Check your internet, or declare at the table." },
  { id: "lifter.sending", defaultMessage: "Sending…" },
  { id: "lifter.all-done", defaultMessage: "All your attempts are done. Well lifted!" },
  { id: "lifter.time-up", defaultMessage: "Time to declare is up" },
  { id: "lifter.time-left", defaultMessage: "{time} left to declare" },
  { id: "lifter.weight", defaultMessage: "Weight" },
  { id: "lifter.on-platform", defaultMessage: "On the platform" },
  { id: "lifter.on-deck", defaultMessage: "On deck" },
  { id: "lifter.in-the-hole", defaultMessage: "In the hole" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "lifter-cards.not-ready", defaultMessage: "Start live sharing and switch on declarations from lifters' phones first, in Lifting → Live & Referees." },
  { id: "lifter-cards.keep-private", defaultMessage: "Give each lifter only their own card: anyone with it can declare their attempts." },
  { id: "lifter-cards.flight", defaultMessage: "Day {day} · Flight {flight}" },
  { id: "lifter-cards.help", defaultMessage: "Scan with your phone's camera to see your attempts and declare your next one." },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "live.no-crypto", defaultMessage: "This browser can't make the keys the public relay needs. Use a current browser, on a page opened over https or from this computer." },
  { id: "live.lifters", defaultMessage: "Lifters' phones" },
  { id: "live.lifters-check", defaultMessage: "Lifters can declare their attempts from their phones" },
  { id: "live.lifters-help", defaultMessage: "Each lifter scans their own QR code. A declaration goes in by itself when it follows the meet's rules: no lower than before, the minimum increase, and before the declaration clock runs out. The table can still change any attempt." },
  { id: "live.print-lifter-cards", defaultMessage: "Print Lifter QR Codes" },
  { id: "live.public", defaultMessage: "Public relay: no setup" },
  { id: "live.public-server", defaultMessage: "Through {name}'s free public server" },
  { id: "live.public-help", defaultMessage: "Free servers run by others, with no guarantee: fine for most meets. Everything is encrypted before it leaves this computer, so the server can't read the meet, and only this computer can change it." },
  { id: "live.firebase", defaultMessage: "My own Firebase database" },
  { id: "live.firebase-help", defaultMessage: "More dependable, for big meets: your own free Firebase Realtime Database." },
  { id: "live.connecting-relay", defaultMessage: "Connecting to the relay…" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "lifting.phone-declared", defaultMessage: "{name} declared {weight} for {lift} attempt {attempt} from a phone or the tablet." },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "lifter.same", defaultMessage: "Same" },
  { id: "lifter.less", defaultMessage: "Less weight" },
  { id: "lifter.more", defaultMessage: "More weight" },
  { id: "lifter.type-exact", defaultMessage: "Type an exact weight" },
  { id: "lifter.tap-to-type", defaultMessage: "Tap the weight to type an exact one." },
  { id: "lifter.tap-to-type-belt", defaultMessage: "Tap the weight to type an exact one; 0 is a bodyweight attempt." },
  { id: "lifter.declare-weight", defaultMessage: "Declare {weight}" },
  { id: "lifter.change-weight", defaultMessage: "Change to {weight}" },
  { id: "lifter.attempts-before", defaultMessage: "{count} attempts before yours" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "lifting.attempt-arrows-tip", defaultMessage: "↑ and ↓ change the weight by one step; with Shift, by four." },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "kiosk.done", defaultMessage: "Done" },
  { id: "kiosk.title", defaultMessage: "Declare your next attempt" },
  { id: "kiosk.no-camera", defaultMessage: "The camera isn't available. Allow it for this page, or tap your name below." },
  { id: "kiosk.other-card", defaultMessage: "That card isn't for this meet." },
  { id: "kiosk.stop-scanning", defaultMessage: "Stop Scanning" },
  { id: "kiosk.scan", defaultMessage: "Scan My Card" },
  { id: "kiosk.search", defaultMessage: "Find your name" },
  { id: "kiosk.no-scanner", defaultMessage: "This browser can't read QR codes. Scan your card with your own phone's camera instead." },
  { id: "live.kiosk", defaultMessage: "Self-service tablet" },
  { id: "live.kiosk-help", defaultMessage: "Open this on a tablet at the scoring table. Lifters scan their card or tap their name, then declare. It can declare for any lifter, so keep it on that tablet." },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "declare.waiting-approval", defaultMessage: "That weight is between the usual steps, so the table has to approve it. Waiting for the table…" },
  { id: "declare.refused-by-table", defaultMessage: "The table didn't approve that weight. Choose another one." },
  { id: "lifting.approval-title", defaultMessage: "Waiting for approval" },
  { id: "lifting.approval-row", defaultMessage: "{name}: {lift} attempt {attempt}, {weight}" },
  { id: "lifting.approve", defaultMessage: "Approve" },
  { id: "lifting.refuse", defaultMessage: "Refuse" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "examples.meet-name", defaultMessage: "Example {sport} Meet ({events})" },
  { id: "examples.title", defaultMessage: "Example Meets" },
  { id: "examples.intro", defaultMessage: "Load a made-up meet to practice with or to show others. Its lifters are registered and weighed in with openers entered, so you can start lifting right away." },
  { id: "examples.sport", defaultMessage: "Sport" },
  { id: "examples.event", defaultMessage: "Events" },
  { id: "examples.mixed", defaultMessage: "Several events at once: {events}" },
  { id: "examples.units", defaultMessage: "Units" },
  { id: "examples.lomza", defaultMessage: "Łomża Street Power" },
  { id: "examples.lomza-help", defaultMessage: "A local streetlifting meet: MPDS, men -75/-85/+85, women -63/+63, a 3-minute declaration clock." },
  { id: "examples.replace-warning", defaultMessage: "This replaces the meet you have open. Save it to a file first if you want to keep it." },
  { id: "examples.load", defaultMessage: "Load Example" },
  { id: "examples.button", defaultMessage: "Example Meets" },
  { id: "examples.setup-hint", defaultMessage: "Not sure where to start? Load an example meet and change it to suit you." },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "lifter.declared-label", defaultMessage: "The table has your attempt" },
  { id: "lifter.declared-note", defaultMessage: "You can still change it until time runs out or you are called to the platform." },
  { id: "lifter.declared-locked", defaultMessage: "It can no longer be changed from here. Ask the scoring table if something is wrong." },
  { id: "lifter.change-button", defaultMessage: "Change Weight" },
  { id: "lifter.keep-weight", defaultMessage: "Keep {weight}" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "live.lifter-links-show", defaultMessage: "Each Lifter's Own Link" },
  { id: "live.lifter-links", defaultMessage: "Each lifter's own link" },
  { id: "live.lifter-links-help", defaultMessage: "Send each lifter their own link, for example by text message, instead of or as well as a printed card. A link declares only for that lifter, so send it to them alone." },
  { id: "live.lifter-links-search", defaultMessage: "Find a lifter" },
  { id: "live.copied", defaultMessage: "Copied" },
  { id: "live.share", defaultMessage: "Share" },
  { id: "live.share-text", defaultMessage: "{name}, here is your link to declare your attempts at {meet}." },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "lifting.phone-declined", defaultMessage: "{name} declined {lift} attempt {attempt} from a phone or the tablet." },
  { id: "lifting.button-decline", defaultMessage: "Decline" },
  { id: "lifting.button-decline-confirm", defaultMessage: "Confirm Decline" },
  { id: "lifting.decline-tooltip", defaultMessage: "{lifter} declines {lift} attempt {attempt}: it gets no weight and no decision, and lifting goes on. Typing a weight in that attempt later undoes it." },
  { id: "lifting.declined", defaultMessage: "Declined" },
  { id: "lifter.decline-button", defaultMessage: "Decline This Attempt" },
  { id: "lifter.decline-confirm", defaultMessage: "Tap again to decline {lift} attempt {attempt}" },
  { id: "lifter.declined-ok", defaultMessage: "Declined. The table knows you are not taking that attempt." },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "live.referee-phones-off", defaultMessage: "Referee lights aren't set to referees' phones, so the scoring table ignores these links." },
  { id: "live.referee-phones-use", defaultMessage: "Use Referees' Phones" },
  { id: "referee.not-listening", defaultMessage: "The scoring table isn't taking decisions from phones. Ask it to set Referee lights to Referees' phones in Live & Referees." },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "phone.lift-done", defaultMessage: "No attempts left in this lift." },
  { id: "phone.attempt-of", defaultMessage: "{lift}, attempt {attempt}" },
  { id: "phone.weight", defaultMessage: "Weight" },
  { id: "phone.save-weight", defaultMessage: "Save Weight" },
  { id: "phone.put-up", defaultMessage: "Put on the Platform" },
  { id: "phone.screen-on", defaultMessage: "Screen stays on" },
  { id: "phone.screen-may-lock", defaultMessage: "The screen may lock: turn off auto-lock" },
  { id: "phone.nobody-up", defaultMessage: "Nobody is up" },
  { id: "phone.order", defaultMessage: "Lifting Order" },
  { id: "phone.order-hint", defaultMessage: "Tap a lifter to change their next attempt." },
  { id: "phone.show-table", defaultMessage: "Full Table" },
  { id: "phone.hide-table", defaultMessage: "Hide Table" },
  { id: "phone.session", defaultMessage: "Day, Flight & Live" },
  { id: "phone.use-full-layout", defaultMessage: "Use the full layout on this device" },
  { id: "phone.use-phone-layout", defaultMessage: "Use the phone layout" },
]);

// Strings added for streetlifting support.
strings = strings.concat([
  { id: "lights.title", defaultMessage: "Lights Screen" },
  { id: "spectators.title", defaultMessage: "Spectators' Screen" },
  { id: "spectators.total", defaultMessage: "Total" },
  { id: "spectators.place", defaultMessage: "Place" },
  { id: "spectators.up-next", defaultMessage: "Up next" },
  { id: "spectators.standings", defaultMessage: "Standings" },
  { id: "lifting.button-spectator-screen", defaultMessage: "Spectators' Screen" },
  { id: "lifting.button-lights-screen", defaultMessage: "Lights Screen" },
]);

/* eslint-enable */

exports.strings = strings;

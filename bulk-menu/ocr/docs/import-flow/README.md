# Simplified vendor import flow

The current-run review identified two main obstacles: every recognized spreadsheet still went through a 13-field mapping screen, and the card layout required opening individual dialogs for common corrections. The application now opens recognized files directly in a grouped editable table. Column setup is an exception path.

## Verified flow

1. **Upload and automatic extraction — working for recognized tabular sheets.** The example has a title and blank row above its headings. The app detects header row 3, fills the names/prices/categories, and keeps missing values visibly empty. Unknown or ambiguous name/price headings require one file-level confirmation. [Captured table with missing fields](01-automatic-table.png).
2. **Correct only what needs attention — working.** The browser test edits one price inline, filters to the item missing preparation time, applies a bulk preparation time, attaches three photos together by filename, and changes a category directly. Three records then pass validation. Details and photos also survive refresh. [Captured corrected table](02-corrected-table.png).
3. **Review generated requests — working.** All edits appear in per-item multipart field previews and in the image-free debug JSON. Required field validation remains enforced. [Captured request preview](03-requests.png).
4. **Submit individual items — working against local mocks.** Three local mock creations are reported explicitly as mock results. Separate browser coverage checks authenticated multipart requests intercepted by Playwright, backend rejection, failure-only retry, and preserved successful outcomes. No Train Dhaba backend was contacted. [Captured mock results](04-results.png).

## UX and accessibility observations

- Missing numeric fields show an error outline, an action placeholder, and “Required” text; users do not have to interpret a repeated list of backend error keys for every record.
- Inline fields have item-specific accessible labels. Tab or Enter commits a cell. The table has a focusable horizontal-scroll region; the mobile test confirms the overall page does not overflow.
- Bulk controls appear when items are selected. Missing-field filters and Select filtered items avoid manually finding each affected row.
- Category assignment is automatic from spreadsheet values. Misplaced items are corrected in the table or with select-and-move.
- Photo matching uses unique names, not guesses. Ambiguous and unmatched filenames are reported. Advanced optional fields remain available under More details.

## Limits

These screenshots use test menu data. Header detection examines the first 50 rows, and unsupported headings or visually arranged/merged worksheets may need manual column setup. This is deterministic spreadsheet parsing, not an AI interpretation of arbitrary document layouts. Screenshots do not establish full accessibility compliance; full screen-reader and touch-device testing was not performed. Live authentication format, multipart null encoding, and creation-response settings still require the confirmed backend contract.

Validation: 72 unit/component tests, 5 real-browser tests, TypeScript checking, and the production build passed.

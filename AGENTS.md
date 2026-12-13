# AGENTS.md — Web Form Lapor Kerusakan Fasilitas Asrama

One-page static form (Cloudflare Pages) plus a Google Apps Script backend. Residents report broken dorm facilities from their phones, with no login. Reports go to Google Sheets and photos go to Google Drive. Built for Bidang Kesejahteraan, PRTA Asrama UM. Pengurus work directly in the Sheet; there is no admin UI.

## Read first

1. `docs/PRD.md` is the baseline spec v1.0, in Indonesian. Read only the sections your task needs: §8.4 sheet rules, §9.2 API contract, §10 business rules, §11 UI, §13.1 config, §14 error cases, §16 tests.
2. `docs/solution.md` is a stress test of the PRD. It has 13 findings (Problem → Proof → Fix), tests T16–T23, and 3 open decisions.

Precedence, highest first: the human's latest instruction, the Decision log below, `solution.md`, the PRD. Numbers marked *(est.)* in `solution.md` are estimates. Never present them as measured.

## Hard rules (apply to every change, no exceptions)

- The frontend MUST stay a single `index.html` with plain HTML, CSS and JS. No framework, no build step, no npm dependency.
- Cost MUST stay Rp0: Cloudflare Pages, Apps Script, Sheets and Drive free tiers only.
- All user-facing text is simple Indonesian in the active voice. Button labels name the action. Error messages state the cause and the fix, never an apology. Server errors and network errors MUST NOT be worded as the same problem (PRD §11.6).
- The POST uses `Content-Type: text/plain;charset=utf-8` so the browser sends no CORS preflight.
- `doPost` and `doGet` MUST always return JSON via `ContentService`, with the whole body inside `try/catch`.
- Every user-supplied string written to the Sheet MUST be safe from formula interpretation (PRD R5). Drive links are written as plain text.
- Write only the cells a report changes. Never touch columns outside the six PRD headers.
- `SCRIPT_URL` is public by design. Real IDs, passcodes and tokens MUST NOT appear in code, docs, logs or commit messages you write. Read them from Script Properties. Do not copy the existing `FOLDER_ID` or `SHEET_ID` values into new files.
- Update the existing Apps Script deployment with a new version. A new deployment changes the `/exec` URL and breaks the form (PRD R4).

## Decision log

| ID | Question | Recommended in solution.md | Status |
| :-- | :-- | :-- | :-- |
| D1 | Data model | One row per report, with a read-only summary tab | OPEN |
| D2 | Unknown room numbers | Reject them, using pre-filled room lists per dorm | OPEN |
| D3 | Photo access | Pengurus-only (share the folder, drop `setSharing`) | OPEN |

Gated work, while the decision is OPEN:
- D1 gates findings 1 and 12, the lock-removal part of finding 3, the concurrent-edit row of finding 13, PRD rules B1–B5, and tests T3–T6.
- D2 gates finding 6's room-rejection part and PRD rule B7.
- D3 gates finding 8, PRD §8.3 sharing, and risk R3.

For gated work, follow the PRD as written. Do not implement, remove or half-emulate the proposed behavior. When your task reaches a gated item, ask the human one question that includes the recommendation, then continue with ungated work. When a decision is answered, set its Status here in the same change and update every PRD or solution section it changes.

## Work order (ungated findings, by solution.md severity)

2 abuse control, 3 lock reorder (validate → save photos → `waitLock` → write sheet → release in `finally`), 4 idempotent retry via `request_id`, 5 photos at 1600 px and quality 0.75 with upload progress, 7 orphan-photo cleanup, 9 JSON-only errors plus client timeout, 6 strict room-format validation, 10 dropdown filtering and caching, 11 Script Properties and a permanent spreadsheet, 13 remaining small items.

Two items need input from the human. Ask for them and never invent values:
- The real room-number format (finding 6).
- The dorm passcode values (finding 2).

## Code conventions

- Apps Script: V8 runtime, timezone `Asia/Jakarta`, exact Indonesian error strings from PRD §8.2, small single-purpose functions. Keep pure logic (room normalization, priority merge, validation, filename sanitizing) in functions that do not call `SpreadsheetApp` or `DriveApp`, so Node can test them.
- Frontend: CSS variables for the PRD §11.2 palette, Playfair Display and DM Sans with system fallbacks, usable from 360 px width, form max width about 520 px. Accessibility per PRD §12: labels on every input, visible focus, `aria-live` status messages, labelled photo-remove buttons.
- Photos: accept JPG, PNG and WebP, re-encode as JPEG on a canvas, process one at a time, at most 3 per report.

## Verification

- Run what the sandbox supports: `node --check` on JS, `node:test` with no dependencies for the pure functions, and a local static serve for layout checks.
- Tests that need the real Sheet, Drive, deployment, or a phone (PRD T1, T11, T15 and similar) cannot be run by you. List them as a manual checklist for the human and mark them *unverified*.
- Report only results you saw in command output. Never claim a test passed without running it.
- When behavior changes, update the matching PRD section and test table in the same change. Add tests T16–T23 from `solution.md` as the related fixes land.

## Stop and ask before

- Deploying anything (Apps Script or Cloudflare), or creating a new Apps Script deployment.
- Deleting a file, adding a dependency or build step, or adding an external script.
- Changing sheet headers or columns, or the API contract in PRD §9.2.
- Touching real spreadsheet data, the real Drive folder, or any credential.
- Choosing an open decision (D1–D3) yourself.

## Scope and reporting

Do only what the task or the finding asks. Add no features, refactors or abstractions beyond it, and keep PRD §4.2 (out of scope) out of scope. Work one finding at a time and name its number in the change. End each task with a short report: files changed, findings addressed, tests run with their output, tests left for the human, and any open decision you touched.

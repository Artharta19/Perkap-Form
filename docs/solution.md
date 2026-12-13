# Stress Test — PRD Web Form Lapor Kerusakan Fasilitas Asrama (v1.0)

Each finding has: **Problem → Proof → Basic fix**.
"Proof" is either a script I ran (marked ▶ ran) or an argument you can check yourself in a few minutes.
Numbers marked *(est.)* are estimates; verify them with test T15 (Network tab in DevTools).

Ordered by severity. 🔴 breaks a stated goal · 🟠 will bite in real use · 🟡 polish / hygiene.

---

## 🔴 1. One row per room breaks the core goal ("see what is unhandled")

**Problem.** Rules B1–B5 merge every report for a room into one row, with one status, one priority and one date. Once pengurus marks a room `Selesai`, any new report for that room is invisible: status stays `Selesai` (B4), priority is inherited from the old, fixed problem (B3), and the original report date is overwritten (B5). Photos from different problems are also mixed in one cell with no way to tell which belongs to which.

**Proof (▶ ran, simulating B1–B5 exactly as written).**
Room 101: lamp reported `Tinggi`, pengurus sets `Selesai`, 19 days later a leaky tap is reported `Rendah`:

```
status = Selesai   <-- filter "Belum Ditangani" will NOT show the new report
prio   = Tinggi    <-- a leaky tap is now "Tinggi"
tgl    = 2026-12-20  (first-report date lost)
```

**Basic fix (recommended).** Switch to an append-only log: **one row per report** in each dorm tab (or one `Laporan` tab with an `Asrama` column).
Columns: `Waktu | Asrama | Kamar | Keterangan | Foto | Prioritas | Status`.
- Code becomes `sheet.appendRow([...])`: no room matching, no header search for the room, no merge rules, no concurrency hazard on shared cells.
- Status, priority and date are per report, so nothing is inherited or lost.
- Keep the "one row per room" view as a **summary tab** built with a formula (`QUERY`/pivot grouped by room, `MAX` of priority, count of `Belum Ditangani`). The summary is read-only, so it cannot corrupt data.

**Minimal patch if you refuse to change the model.** When the existing status is `Selesai`, move the old row's content to a `Riwayat` tab, clear the row, and start fresh (status `Belum Ditangani`, new priority, new date).

---

## 🔴 2. Public endpoint with no abuse control (R6 is rated too low)

**Problem.** `SCRIPT_URL` sits in `index.html`, so anyone can read it and POST valid JSON from a script. The only server checks are "asrama exists" and "prioritas valid", and a bot passes both. Because the script runs as **Me**, every junk photo is stored in the owner's Drive and counts against the owner's storage. Spam also destroys the "0 manual work" goal.

**Proof.** Nothing in the request is secret or user-specific (see §9.2). Any client that copies the JSON shape is indistinguishable from the form. Quick check: open the deployed page → View Source → the URL is there.

**Basic fix (cheap, no login).**
1. **Dorm passcode**: a short code per dorm (e.g. posted on the dorm notice board), sent as a field and checked in `doPost`. Wrong code → `Kode asrama salah.` Stops casual and drive-by abuse.
2. **Honeypot field**: a hidden input real users never fill; if filled, silently return `ok` without saving.
3. **Rate limit** per room with `CacheService` (e.g. max 5 reports per room per hour).
4. Next step if needed: Cloudflare Turnstile (free), verified server-side with `UrlFetchApp`.

---

## 🔴 3. The lock is held during slow Drive uploads

**Problem.** §6.3 takes the lock at step 1 and saves photos at step 4, so the lock is held for the whole slow part. `waitLock(30s)` then fails when several residents submit at once (typical right after an announcement).

**Proof (▶ ran).** Assuming ~3 s per `DriveApp` save and ~2 s of sheet work *(assumption, measure it)*: lock held ≈ 11 s per report, so only ~3 simultaneous reports fit inside 30 s; the 4th gets a lock error. If photos are saved before the lock (held ≈ 2 s), ~16 fit.

**Basic fix.** Reorder: validate → save photos → `waitLock` → write sheet → `releaseLock`. Wrap `waitLock` in `try/catch` and return JSON `Server sedang sibuk, coba lagi.` (With fix #1 the lock is almost unnecessary, because `appendRow` is atomic per call.)

---

## 🔴 4. Retry after a "failed" send creates duplicates

**Problem.** The PRD prevents double-clicks (T10) but not this case: the server succeeds, the response is lost (weak signal), the client shows "gagal", the resident taps send again. Result: two reports and six photos in Drive. §14 says "isi form tetap" and invites a retry, so this will happen.

**Proof.** Argument: the double-click guard only disables the button *during* a request. After a failure the button is enabled again, and nothing in the POST body identifies a repeat (§9.2).

**Basic fix.** Client generates `request_id = crypto.randomUUID()` when the form is filled and reuses it on retries. Server first checks a hidden `_log` sheet (or `CacheService`, 6 h max) for that id; if found, return the previous `{status:"ok"}` without writing again.
```js
const seen = logSheet.createTextFinder(req.request_id).matchEntireCell(true).findNext();
if (seen) return json({status:"ok", duplicate:true});
```

---

## 🔴 5. Photo size vs the "under 2 minutes" metric

**Problem.** 3 photos at 2560 px / quality 0.9, plus +33% for Base64, is heavy for dorm Wi-Fi or mobile data. The PRD itself lists this as R1 but the mitigation ("test with real photos") is not a design decision. The documented Apps Script limits cap execution at 6 min per run and the quota page lists no inbound `doPost` size cap, so test the real limit rather than assume.

**Proof (▶ ran).** Estimated at 1.5 MB/photo *(est.)*:

| Setting | Payload (3 photos, Base64) | Upload @ 1 Mbps | @ 3 Mbps |
| :-- | --: | --: | --: |
| 2560 px, q0.9 (PRD) | ~6.0 MB | ~48 s | ~16 s |
| 1600 px, q0.75 | ~1.4 MB | ~11 s | ~4 s |

Add Drive saves, and the PRD setting misses the 2-minute target on weak signal.

**Basic fix.** Use **1600 px, quality 0.75** (still readable for damage evidence). Show an upload progress indicator (`XMLHttpRequest` upload progress). Confirm with T15 on a real phone and note the real payload size.

---

## 🟠 6. Room number: numeric normalization is looser than the PRD thinks

**Problem.** "Normalize to a number" accepts strings that are not room numbers, and fails on real formats like `A12` (what then?). Because new rooms are accepted (B7), a typo (`1010` for `101`) creates a ghost row, and the "0 wrong room" metric cannot be enforced when the resident types the room.

**Proof (▶ ran, JS `Number()`).**

```
"1e3"  -> 1000     "0x1F" -> 31     "0101" -> 101     "" -> 0     "A12" -> NaN
```

**Basic fix.**
- Validate with a strict pattern on **both** client and server (e.g. `^[0-9]{1,4}$`, or your real room format).
- **Decision needed:** pre-fill valid room numbers per dorm in each tab and **reject unknown rooms** (flip B7). If you keep B7, flag new-room rows with a highlight "perlu dicek" via conditional formatting.

---

## 🟠 7. Partial failure leaves orphan photos

**Problem.** §12 says failure does not record a partial report, but if photo 2 of 3 fails (or the sheet write fails after photos are saved), photo 1 stays in Drive with no row pointing to it.

**Proof.** §8.3 and §6.3 save each file immediately with no cleanup step; the exceptions in §14 list no cleanup.

**Basic fix.** Collect created files in an array. In `catch`, call `file.setTrashed(true)` on each, then return the error JSON.

---

## 🟠 8. Photos open to "anyone with the link" (R3)

**Problem.** Dorm-room photos can show residents or personal items. Links are just text in a sheet and will be copied into chats. In a Workspace/campus account the admin may also block "anyone with link", in which case `setSharing` throws and **all** reports fail.

**Proof.** Argument: a link in a cell is a plain URL; sharing it is the same as sharing the photo. Check yourself: open one link in an incognito window.

**Basic fix.** Do not call `setSharing`. Share the Drive folder with the pengurus accounts (or a Google Group) only. Links in the sheet still open for them. Photos from `canvas` also lose EXIF/GPS, which already helps.

---

## 🟠 9. "Server error" vs "network error" cannot be told apart as promised (§11.6)

**Problem.** If Apps Script fails before your code runs (quota, internal error), the response is typically an HTML error page without CORS headers. `fetch` then throws the same `TypeError` as being offline, so the UI says "check your connection" when the problem is the server. *(Expected behavior; verify with a test that throws outside your `try/catch`.)*

**Basic fix.**
- Wrap the whole `doPost` in `try/catch` and always return JSON.
- Client uses `AbortController` with a 60 s timeout and a neutral message: *"Belum pasti terkirim. Coba kirim lagi, laporan tidak akan dobel."* This is only honest because of fix #4 (idempotent retry).

---

## 🟡 10. Dropdown lists every tab; cold-start delay (R8)

**Problem.** `doGet` returns all tab names, including hidden or helper tabs (and the `_log` tab from fix #4). Apps Script cold starts can take a couple of seconds, so the dropdown may sit on "Memuat…" and the "<3 s" metric is ambiguous.

**Basic fix.** Skip tabs where `sheet.isSheetHidden()` is true or the name starts with `_`. Cache the list with `CacheService` (10 min). Define the 3 s metric as *page shell visible*, and render the fallback list immediately, replacing it when `doGet` answers.

---

## 🟡 11. Semester-bound file name forces a new URL every semester

**Problem.** The file is "Pencatatan Fasilitas **S.Ganjil**". The script is bound to that spreadsheet; a new semester means a new spreadsheet, a new script, a new `/exec` URL, an edit to `index.html` and a re-upload, plus hardcoded IDs in `Code.gs`.

**Basic fix.** Keep **one** spreadsheet permanently. At semester end: File → Make a copy as archive, then clear data (or move old rows to an `Arsip` tab). Put `FOLDER_ID` and `SHEET_ID` in Script Properties instead of code. The URL never changes.

---

## 🟡 12. Header detection by "contains" can pick the wrong column

**Problem.** Matching headers with `includes("kamar")` hits "Keterangan Kerusakan Fasilitas **Kamar**" as well as "Nomor **Kamar**". A missing header is skipped silently, and then data lands in the wrong place.

**Proof.** `"keterangan kerusakan fasilitas kamar".includes("kamar")` is `true`.

**Basic fix.** Match whole header text (trimmed, case-insensitive). If any of the 6 expected headers is missing, return `Header tidak ditemukan: <nama>` and write nothing. (Not needed with fix #1, except for column order.)

---

## 🟡 13. Smaller items

| Item | Fix |
| :-- | :-- |
| `Tanggal Lapor` written as the string "2026-12-13" gets auto-parsed by Sheets using locale rules | Write a `Date` object and set `setNumberFormat("yyyy-mm-dd")` |
| Filename built from user input (`nomor_kamar`, extension from client `mimeType`) | Sanitize to `[A-Za-z0-9]`, whitelist `image/jpeg` only (the client re-encodes to JPEG anyway) and reject anything else |
| No receipt: "Laporan terkirim" with no reference → residents re-report or chat pengurus | Show a reference code from the timestamp, e.g. `Tulip-101-20261213-0815`; with one row per report it is searchable in the sheet |
| Metrics ("<2% failed", "<2 min") cannot be measured today | Append every request to `_log` (time, status, duration, error text) |
| Personal data (photos, room) with no notice | One line under the form: what is collected, who sees it, when photos are deleted (e.g. end of semester) |
| Concurrent manual edit: writing whole rows back can overwrite a pengurus edit | Write only the cells that change (disappears with fix #1) |
| iOS: large 48 MP / HEIC photos | Process photos one at a time, restrict `accept` to `image/jpeg,image/png,image/webp`, test on a real iPhone |

---

## Tests to add to §16

| No | Scenario | Expected |
| :-- | :-- | :-- |
| T16 | Room 101 `Selesai`, then a new report | New report visible as `Belum Ditangani` with its own priority |
| T17 | Request fails after server success, user retries (same `request_id`) | One report, one set of photos |
| T18 | Room `1e3`, `0x1F`, empty, `A12` | Rejected with a clear message |
| T19 | 6 simultaneous submits with 3 photos each | All recorded, no lock error |
| T20 | Bot POST without passcode / with honeypot filled | Nothing saved |
| T21 | Photo 2 of 3 forced to fail | No orphan photo in Drive |
| T22 | Open a photo link in incognito | Access denied (after fix #8) |
| T23 | Hidden tab and `_log` tab | Not shown in dropdown |

---

## Decisions I need from you (they change the design)

1. **Data model:** row per report (recommended) or keep one row per room with the `Riwayat` patch?
2. **Unknown rooms:** reject them (pre-filled room lists) or accept and flag them?
3. **Photo access:** pengurus-only (recommended) or "anyone with link"? Check whether your campus Workspace admin allows external sharing and "Anyone" web apps at all.

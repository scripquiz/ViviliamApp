# Analysis: Bible data stored in `src/assets/data/*.ts`

**Short answer:** Partly. Building a SQLite DB from the data at build time is the right idea, and the release pipeline already does it. But the data files themselves are named wrong, sit in the wrong folder, and are in a weak format. One runtime code path also still depends on them and will break.

## How it works today

- `src/assets/data/1–13.ts` aren't TypeScript. They're plain JSON in the shape `{"data":{"inserts":{"<table>":[rows]}}}` (about 83 MB in total).
- `scripts/build-prebuilt-db.mjs` uses sql.js to read them and writes `src/assets/databases/viviliamSQLite.db` (75 MB). It also creates the indexes, runs `VACUUM`, and marks `versefilled` as filled. The release scripts run it before `ionic build`.
- `angular.json` leaves `data/[0-9]*.ts` out of the web bundle, then copies 14.ts and 15.ts back in. So the phone gets the prebuilt DB, not the raw files. The `.db` is gitignored and regenerated each build.

That part is good: there's no 20 MB `JSON.parse` in the WebView on first launch, and no row-by-row import on the device.

### File inventory

| File | Contents | Size |
|---|---|---|
| 1.ts | `vers`: WEB (bibleid 1) | 6.4 MB |
| 2.ts | `vers`: KJV (bibleid 2) | 6.5 MB |
| 3.ts | `vers`: BSI Tamil (bibleid 3) | 14.9 MB |
| 4.ts | `vers`: ERV Tamil (bibleid 4) | 17.1 MB |
| 5.ts | `books` | small |
| 6.ts | `vers`: ETB Catholic (bibleid **5**), pretty-printed | 22.5 MB |
| 7.ts | `fonts` | small |
| 8.ts | `config` | small |
| 9.ts | quiz of the day: **missing** | — |
| 10.ts | `verseoftheday` | small |
| 11.ts | `quoteoftheday` | small |
| 12.ts | `books_etb` (73 books) | small |
| 13.ts | `vers`: TCV (bibleid **6**) | 15.6 MB |
| 14.ts | Bible topics (plain array) | small |
| 15.ts | Life events (plain array) | small |
| bibles.ts | Bible version catalog (plain array) | small |
| verseaudio.json | Verse audio timings | — |

## Problems

### 1. The `.ts` extension is misleading and risky
- Lint covers `src/**/*.ts`, so ESLint, the IDE and type-checking may try to process files of 6–22 MB as TypeScript.
- Anyone reading the code expects modules. Nothing imports these files; they're fetched as text and parsed.
- `verseaudio.json` already uses the right extension, so the folder is inconsistent.

### 2. A runtime path depends on files that aren't shipped (likely bug)
- `getstarted.page.ts` still loads `assets/data/<n>.ts` over HTTP for the first-run import and for the `_IS_UPDATE_BIBLE == 1` Bible update (the `versTemp` backup and restore).
- The `ignore` rule is in the shared build `options`, so those files are missing in `ionic serve` and in prod builds. Only the Karma test config copies them.
- If either path ever runs, it gets a 404 and silently stops, because errors are only sent to `console.log`.

### 3. The source data lives in a served folder
Build-only input (83 MB) sits in `src/assets/`, and an ignore rule is the only thing keeping it out of the app. That's fragile: the test config already ships all of it. Build inputs belong outside `src/assets`, for example in `data-src/` or `scripts/data/`.

### 4. Data quality issues
- File numbers don't match Bible IDs: `6.ts` holds bibleid 5 and `13.ts` holds bibleid 6. `9.ts` (quiz) is referenced but missing.
- Every number is stored as a string. SQLite's column types convert them back to integers in the DB, so it works, but the JSON is bigger than it needs to be.
- `6.ts` is pretty-printed, one key per line (22.5 MB). Minified, it would be much smaller.
- HTML entities like `&apos;` and `&quot;` are stored in the WEB text instead of real characters.
- Key casing differs between tables: `Mnth/Date` in `verseoftheday`, `mnth/date` in `quoteoftheday`.
- The build script treats every `\d+.ts` except 14 as an insert file. `15.ts` is a plain array, so it only gets skipped because `?.data?.inserts ?? {}` happens to return an empty object.
- `DB_VERSION` is hardcoded as `'40804'` and isn't tied to the data that was actually loaded.

### 5. User data is mixed in with Bible text
The `vers` table holds both verse text and the user's `textHighlight`, `bookMark` and `notes`. That's why updating a Bible needs the fragile copy-delete-restore through `versTemp`.

## Recommended approach

1. **Move and rename the source files.** Put them in `data-src/` with names like `bible-web.json`, `bible-kjv.json`, `books.json` and `verse-of-the-day.json`. NDJSON or CSV is also fine for the verse tables. Minify them, use real numbers, and decode the HTML entities once.
2. **Keep the prebuilt DB as the only thing that ships.** The `build-prebuilt-db.mjs` approach is correct; point it at the new folder and map files to tables explicitly.
3. **Keep small runtime JSON** (14, 15, bibles) under `src/assets/data/` with descriptive `.json` names. 14.ts is already seeded into the DB, so check whether `bible-topics.page.ts` still needs to fetch it at runtime and rebuild the tables.
4. **Store highlights, notes and bookmarks in their own table**, keyed by `(bibleid, booknumber, cnumber, vnumber)`. Then a Bible update just swaps in the content DB or table, and `versTemp` goes away.
5. **Remove the runtime HTTP import in `getstarted`**, or replace it with copying a fresh prebuilt DB. As it stands, that code can't work in a real build.

## Bottom line

Shipping a prebuilt SQLite DB is the right design. Keeping the source as `.ts` files in `src/assets` is not, and the leftover runtime import is a latent bug.

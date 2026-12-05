# User Annotations: separate table + local Backup & Restore

Goal: move notes, highlights and bookmarks out of the `vers` content table into a dedicated
`user_annotations` table, drop the user columns from `vers`, remove the old cloud and `versTemp` code,
then add a local backup and restore (a JSON file exported through the share sheet, restored with a file picker).

> The online backup was removed about 2 years ago, but the app **still saves annotations locally** in the
> `vers` columns. Existing users have data there, so it **must be copied** before the columns are dropped.

Key used to identify a verse everywhere: `(bibleid, booknumber, cnumber, vnumber)`. Never use `vid`, which changes when the DB is rebuilt.

> **Data fix that must land first (TCV, bibleid 6):** in older DBs, Psalms 115 and 116 were stored as
> `cnumber = 11` (Psalm 11 had 44 rows and 18 duplicate keys). The source data `src/assets/data/13.ts`
> and the prebuilt DB were corrected on 2026-12-05. Only those 37 rows changed. Their text is the same,
> only the chapter number moved. Installed phones still have the wrong rows, so Step 2 fixes them **before**
> it copies annotations; otherwise those annotations land on the wrong key.

> **Open decision:** are annotations per translation (the key includes `bibleid`, which is the current behaviour)
> or shared across translations? This plan assumes **per translation**.

---

## Step 1: Prebuilt DB schema (fresh installs)

File: `scripts/build-prebuilt-db.mjs`

- [ ] Remove `textHighlight, bookMark, notes, highlightOn, bookMarkOn, notesOn` from the `vers` CREATE TABLE
- [ ] Remove the `versTemp` CREATE TABLE
- [ ] Add the `user_annotations` table:
  ```sql
  CREATE TABLE IF NOT EXISTS user_annotations (
    bibleid INTEGER NOT NULL, booknumber INTEGER NOT NULL,
    cnumber INTEGER NOT NULL, vnumber REAL NOT NULL,
    highlight TEXT, bookmark INTEGER NOT NULL DEFAULT 0, note TEXT,
    highlight_on TEXT, bookmark_on TEXT, note_on TEXT,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (bibleid, booknumber, cnumber, vnumber)
  );
  ```
- [ ] Insert the `config` row for `USERDATA_MIGRATED = 1`, so fresh installs skip the migration
- [ ] Make `idx_verse_data` **UNIQUE** (`CREATE UNIQUE INDEX ... ON vers (bibleid, booknumber, cnumber, vnumber)`),
      so the build fails if any data file ever has duplicate verse keys again.
      The index also speeds up the `vers` ↔ `user_annotations` joins.
- [x] TCV Psalm 115/116 fixed in `13.ts`, prebuilt DB rebuilt (2026-12-05): 150 chapters, 0 duplicate keys
- [ ] Run `npm run build:prebuilt-db` and check the generated DB (no user columns in `vers`, new table present)

## Step 2: One-time migration (existing installs)

New: a migration method, called at startup before any annotation read or write (from `startup.page.ts`, or a small `core/annotation-migration.service.ts`)

- [ ] Skip if the `config` flag `USERDATA_MIGRATED` is already set
- [ ] Check device SQLite version with `SELECT sqlite_version()` (`DROP COLUMN` needs 3.35 or newer); log it
- [ ] In one transaction:
  - [ ] **Fix TCV Psalms 115/116 first.** Run this only if `(6, 19, 11)` has exactly 44 rows, and check that
        the 8th row by `vid` starts with `எங்களுக்கு அல்ல` (115:1) and the 26th starts with `நான் யெகோவாவிடம்` (116:1).
        In `vid` order, rows 1–7 are Psalm 11, rows 8–25 are Psalm 115 and rows 26–44 are Psalm 116.
        Their `vnumber` values are already correct:
    ```sql
    UPDATE vers SET cnumber = CASE
        WHEN (SELECT count(*) FROM vers v2 WHERE v2.bibleid = 6 AND v2.booknumber = 19
              AND v2.cnumber = 11 AND v2.vid <= vers.vid) BETWEEN 8 AND 25 THEN 115 ELSE 116 END
    WHERE bibleid = 6 AND booknumber = 19 AND cnumber = 11
      AND (SELECT count(*) FROM vers v2 WHERE v2.bibleid = 6 AND v2.booknumber = 19
           AND v2.cnumber = 11 AND v2.vid <= vers.vid) > 7;
    ```
        Afterwards: chapter 11 should have 7 rows, 115 should have 18 and 116 should have 19. Running it again does nothing, because the 44-row check fails.
  - [ ] `CREATE TABLE IF NOT EXISTS user_annotations (...)`
  - [ ] Copy existing data only if the old columns exist (check `PRAGMA table_info(vers)`):
    ```sql
    INSERT OR IGNORE INTO user_annotations
      (bibleid, booknumber, cnumber, vnumber, highlight, bookmark, note,
       highlight_on, bookmark_on, note_on, updated_at)
    SELECT bibleid, booknumber, cnumber, vnumber,
           nullif(textHighlight,''),
           CASE WHEN ifnull(bookMark,'0') NOT IN ('0','') THEN 1 ELSE 0 END,
           nullif(notes,''), highlightOn, bookMarkOn, notesOn, CURRENT_TIMESTAMP
    FROM vers
    WHERE ifnull(textHighlight,'') <> '' OR ifnull(notes,'') <> '' OR ifnull(bookMark,'0') NOT IN ('0','');
    ```
  - [ ] Set the `config` flag `USERDATA_MIGRATED = 1`
- [ ] After the commit, try `ALTER TABLE vers DROP COLUMN ...` for each of the 6 columns.
      On error, log it and continue. The data is already copied, and leftover columns do no harm.
- [ ] `DROP TABLE IF EXISTS versTemp`
- [ ] Try `DROP INDEX idx_verse_data` + `CREATE UNIQUE INDEX idx_verse_data ...`; on error (duplicates on an
      old device DB) log it and keep the non-unique index
- [ ] Optional: `VACUUM`
- [ ] Before writing the copy SQL, check the actual values stored in `bookMark` / `textHighlight` on a real device

## Step 3: Annotation repository

New: `src/app/core/annotation.repository.ts` (`providedIn: 'root'`, `inject()`, signals)

- [ ] `version` signal, bumped after every write
- [ ] `getForChapter(bibleid, booknumber, cnumber)`
- [ ] `setHighlight(key, color)` / `clearHighlight(key)`
- [ ] `toggleBookmark(key)` / `setBookmark(key, on)`
- [ ] `saveNote(key, text)` (500-character limit, no `'` → `’` replacement needed) / `clearNote(key)`
- [ ] `listByType('notes' | 'highlights' | 'bookmarks')`, joined to `vers` for the verse text and to `books` for the name
- [ ] `clearAll(type)`
- [ ] `getAll()` and `upsertMany(rows, mode)` (used by backup and restore)
- [ ] Delete a row once highlight, bookmark and note are all empty
- [ ] All SQL parameterized; upserts use `INSERT ... ON CONFLICT(bibleid, booknumber, cnumber, vnumber) DO UPDATE`

## Step 4: Update everything that uses the old columns

Find every remaining use with: `grep -i "textHighlight|bookMark|notesOn|highlightOn|bookMarkOn|set notes" src`

### Reads
- [ ] `core/bible-repository.service.ts`: chapter query becomes `vers LEFT JOIN user_annotations`, aliased to the old names
      (`textHighlight`, `bookMark`, `notes`, `notestext`, `*On`) so templates don't change
- [ ] `read/read.page.ts` + `read.page.html`
- [ ] `app.component.html`
- [ ] `readmarklist/readmarklist.page.ts` + `.html` (lists use `listByType`)
- [ ] `compare/compare.page.ts`
- [ ] `settings/settings.page.ts`
- [ ] `providers/authservice/authservice.ts`
- [ ] `assets/data/8.ts` (check what this reference is)

### Writes
- [ ] `app.component.ts:654-688`: highlight, un-highlight and bookmark go through the repository
- [ ] `addnotes/addnotes.page.ts:101-228`: note save goes through the repository
- [ ] `readmarklist/readmarklist.page.ts:457-470, 521-529, 705-717`: clear, color change and clear-all go through the repository
- [ ] Keep `authservice.verseList` in sync, or refresh from the `version` signal

### Delete
- [ ] `getstarted/getstarted.page.ts`: `versTempTable` (49), creation (192), save to versTemp (276-304), `restoreVerseOldData` (520-540)
- [ ] `startup/startup.page.ts`: `versTempTable` (36) and its creation (112)
- [ ] `more/more.page.ts`: cloud backup and restore (`backupData`, `lastBackupDateResult`, `backupDataAction`,
      `backupToCloud`, `initiateBackup`, `backupResult`, restore logic around 360-381, login checks,
      fields `backupDate`, `totalBackupRecords`, `backupProgressIndex`, `isbackup`, `restoreData`, `restore_index`)
- [ ] Remove the matching template markup and any API endpoints that are no longer used

### Verify
- [ ] `ionic build` passes, `npm run lint` is clean
- [ ] The grep above returns only aliases in the JOIN query
- [ ] **Ship Steps 1–4 as one release before starting the backup feature**

## Step 5: Backup file format

- [ ] Versioned JSON:
  ```json
  { "format": "viviliam-backup", "schemaVersion": 1,
    "appVersion": "491.xx", "createdAt": "ISO-8601",
    "counts": { "notes": 0, "highlights": 0, "bookmarks": 0 },
    "annotations": [ { "bibleid": 0, "booknumber": 0, "cnumber": 0, "vnumber": 0,
      "highlight": null, "bookmark": 0, "note": null,
      "highlight_on": null, "bookmark_on": null, "note_on": null, "updated_at": "" } ] }
  ```
- [ ] File name `viviliam-backup-YYYY-MM-DD.json`
- [ ] TypeScript interface for the format plus a validation function

## Step 6: Create a backup

New: `src/app/core/backup.service.ts`

- [ ] `getAll()`, then build the JSON
- [ ] Write it to `Directory.Cache` with `@capacitor/filesystem`
- [ ] Share with the existing `ShareService` (`files: [uri]`) so users can save it to Drive, Files, email or WhatsApp
- [ ] Optional: "Save to device" (`Directory.Documents`)
- [ ] Store `lastBackupAt` in `config` and show it in the UI
- [ ] Optional: reminder if more than 30 days since the last backup and there are changes since then

## Step 7: Restore

- [ ] File picker: `@capawesome/capacitor-file-picker` or a hidden `<input type="file" accept="application/json,.json">`
- [ ] Validate: format, schemaVersion, field types, note length up to 500, verse exists in `vers`
- [ ] Preview: "N notes, N highlights, N bookmarks, created on <date>"
- [ ] Mode: **Merge** (default; newest `updated_at` wins) or **Replace all**
- [ ] Save a snapshot of the current annotations to `Directory.Data` first, then offer "Undo last restore"
- [ ] Apply everything in a single transaction (batched upserts); roll back if anything fails
- [ ] Bump the `version` signal, refresh `authservice.verseList`, then show a toast with the result
- [ ] Skip rows for Bible versions that aren't installed, and report how many were skipped

## Step 8: Optional readable export

- [ ] "Export notes" as text or CSV (`John 3:16 — note…`), shared via the share sheet
- [ ] Kept separate from the restorable JSON backup

## Step 9: UI and Android

- [ ] "Backup & Restore" section in `more.page` (follow the file's existing NgModule or standalone pattern and Ionic import style)
- [ ] Optional: Android Auto Backup rules (`dataExtractionRules` / `fullBackupContent`) if the DB fits under 25 MB
- [ ] No new Android permissions needed
- [ ] Update the Play Console Data Safety form (data stays on the device)

## Step 10: Test matrix

- [ ] Fresh install: no migration errors, table present, annotations work
- [ ] Upgrade from the current Play Store build with real data: every note, highlight and bookmark survives
- [ ] Relaunch after upgrade: the migration does not run again
- [ ] Upgrade with TCV installed and annotations on old "Psalm 11" verses 8+: they move to Psalm 115/116,
      and TCV Psalms show 150 chapters
- [ ] Upgrade without TCV installed: the Psalm fix is skipped without error
- [ ] `DROP COLUMN` unsupported or failing: the app still works
- [ ] Notes containing `'`, `"`, Tamil text and emoji
- [ ] Backup → uninstall → reinstall → restore
- [ ] Merge vs Replace; Undo last restore
- [ ] Corrupt, empty or wrong-app JSON is rejected without changing any data
- [ ] 0 annotations, and 5,000 or more annotations (check performance)
- [ ] Backup refers to a Bible version that isn't installed

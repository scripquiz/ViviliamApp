# User Data Backup & Restore Plan (On-Device)

Status: **Proposal, not implemented yet.**
Scope: back up and restore bookmarks, notes and highlights on the phone itself, replacing the old web-server sync without breaking existing behaviour.

---

## 1. Current State

### Where user data lives
User data is stored as extra columns on the Bible text table `vers` in `viviliam.db`:

```
vers(vid INTEGER PRIMARY KEY AUTOINCREMENT, bibleid, booknumber, bookname, cnumber, vnumber REAL,
     vers TEXT, textHighlight, bookMark, notes, highlightOn, bookMarkOn, notesOn)
index idx_verse_data(bibleid, booknumber, cnumber, vnumber)
```

A row holds user data when:
```sql
ifnull(textHighlight,'') <> '' OR ifnull(notes,'') <> '' OR ifnull(bookMark,'0') <> '0'
```

### Where it is read or written
| File | What it does |
|---|---|
| `src/app/app.component.ts` (~613) | Sets a highlight (`update vers set textHighlight=?, highlightOn=CURRENT_TIMESTAMP where vid=?`) |
| `src/app/app.component.ts` (~640) | `setBookMark()` |
| `src/app/addnotes/addnotes.page.ts` (~220) | `saveNotes()`, built by string concatenation |
| `src/app/readmarklist/readmarklist.page.ts` | Lists items; deletes them (~457–461); changes colour (~521); clears all (~720–724) |
| `src/app/read/read.page.ts` (~859–877) | Reads highlights and bookmarks into `authservice.verseList` |
| `src/app/compare/compare.page.ts` (~437) | Same as read.page |
| `src/app/getstarted/getstarted.page.ts` | Bible import or update: `versTemp` copy and `restoreVerseOldData` |
| `src/app/more/more.page.ts` | Old cloud backup and restore code; login-gated; obsolete |

### Risks found
1. **`vid` changes when the Bible is reimported.** User data must be matched by `(bibleid, booknumber, cnumber, vnumber)`, never by `vid`.
2. **Data loss path:** in `getstarted.page.ts`, when `_IS_UPDATE_BIBLE == 0` the code runs `delete from vers`, which wipes every note, highlight and bookmark.
3. **SQL injection or breakage:** `saveNotes()` and the old cloud code build SQL by string concatenation. A restored note containing `'` or SQL would break the statement.
4. **Notes are rendered as HTML.** Restored notes must be cleaned exactly like `saveNotes()` does.
5. **Bug:** `addnotes.page.ts` lines 101–105 read `data.rows.item(0)` before the `length == 0` check at line 106.
6. **Android backup:** the manifest has `allowBackup="true"` but no `fullBackupContent` or `dataExtractionRules`, so what Android Auto Backup keeps is not controlled.

---

## 2. Backup File Format

Versioned JSON keyed by verse reference, not by `vid`:

```json
{
  "format": "viviliam-backup",
  "schemaVersion": 1,
  "appVersion": "x.y.z",
  "dbVersion": "40901",
  "createdAt": "2026-12-02T10:00:00Z",
  "counts": { "highlights": 0, "notes": 0, "bookmarks": 0 },
  "items": [
    {
      "bibleid": 1, "booknumber": 43, "cnumber": 3, "vnumber": 16,
      "textHighlight": "color2", "highlightOn": "2026-01-01 10:00:00",
      "bookMark": "1", "bookMarkOn": "2026-01-01 10:00:00",
      "notes": "…", "notesOn": "2026-01-01 10:00:00"
    }
  ]
}
```

Export query, taken from the old `more.page.ts` code with `vid` removed:
```sql
SELECT bibleid, booknumber, cnumber, vnumber,
       ifnull(textHighlight,'') AS textHighlight, highlightOn,
       ifnull(bookMark,'0')     AS bookMark,      bookMarkOn,
       ifnull(notes,'')         AS notes,         notesOn
FROM vers
WHERE ifnull(textHighlight,'') <> '' OR ifnull(notes,'') <> '' OR ifnull(bookMark,'0') <> '0'
```

---

## 3. New Service: `src/app/core/backup.service.ts`

All Capacitor calls (Filesystem, Share, file picker) live in this service, as CLAUDE.md requires.

```ts
@Injectable({ providedIn: 'root' })
export class BackupService {
  createBackup(reason: 'manual' | 'auto' | 'pre-update' | 'pre-restore'): Promise<BackupInfo>;
  listBackups(): Promise<BackupInfo[]>;            // Directory.Data/backups/
  exportAndShare(): Promise<void>;                 // write to Directory.Cache, then Share sheet
  readBackup(uriOrPath: string): Promise<BackupFile>;
  restore(file: BackupFile, mode: 'merge' | 'replace'): Promise<{ restored: number; skipped: number; unmatched: number }>;
  pruneAutoBackups(keep = 5): Promise<void>;
}
```

### Storage
- Internal backups go to `Directory.Data/backups/viviliam-backup-YYYYMMDD-HHmmss-<reason>.json`. These are private and survive app updates, but **not** an uninstall.
- External copies go through **Export / Share** (to Drive, email, WhatsApp, Files and so on). This is the only copy that survives an uninstall or a phone change.
- Importing a file needs a picker plugin, for example `@capawesome/capacitor-file-picker`. **Check that it supports Capacitor 8 before adding it.**

### Restore rules
1. Check that `format === 'viviliam-backup'` and that `schemaVersion` is supported.
2. Clean every item:
   - `notes` goes through a shared `sanitizeNote()`, the same logic as `saveNotes()`: cut to 500 characters, trim, remove `<` and `>`, replace `'` with `’`. Move that logic to a shared helper so both paths use it.
   - `textHighlight` must match `/^color\d+$/`, or be empty.
   - `bookMark` must be `'0'` or `'1'`.
   - `bibleid`, `booknumber`, `cnumber` and `vnumber` must be numeric.
3. **Always** create a `pre-restore` backup automatically first.
4. Modes:
   - **Merge:** fill empty fields; when both sides have a value, the newer timestamp (`*On`) wins.
   - **Replace:** clear all existing user data, then apply the backup.
5. Write with **parameterized** UPDATEs inside one transaction (`connection.executeSet` or begin/commit):
   ```sql
   UPDATE vers SET textHighlight=?, highlightOn=?, bookMark=?, bookMarkOn=?, notes=?, notesOn=?
   WHERE bibleid=? AND booknumber=? AND cnumber=? AND vnumber=?
   ```
   A row that matches no verse counts as `unmatched`.
6. Afterwards set `authservice.dataLoaded = 0`, refresh `verseList`, and show a report: "Restored X, skipped Y, not found Z".

---

## 4. Safety Nets

1. **Backup before a Bible update:** in `getstarted.page.ts`, call `createBackup('pre-update')` before the `versTemp` copy and before `delete from vers`. This is the single most important change.
2. **Automatic backup:** on app `pause` (Capacitor `App` listener) or once a day, only when a dirty flag shows user data changed. Keep the last 5 automatic backups.
3. **Android Auto Backup:** add `android:dataExtractionRules` (Android 12+) and `android:fullBackupContent` (older versions) XML files that include `files/backups/`. This is allowed under CLAUDE.md as a manifest change for platform configuration.

---

## 5. UI Changes

- In the **More** menu, point the existing backup and restore entries at `BackupService` and remove the login gate. Entries:
  - Back up now
  - Export / share backup
  - Restore from a backup (internal list or picked file), offering Merge or Replace
- Use a confirmation dialog for Replace.
- Write any new component as standalone, with `inject()`, `signal()`, and `@if`/`@for`. Keep existing pages on `ChangeDetectionStrategy.Eager`.

---

## 6. Storage Design: Separate User Table (Recommended, Phase 2)

Keeping user data on the Bible text table is fragile: reimports, `delete from vers` and the prebuilt database copy can all wipe it. Move it to its own table **in the same database**, so joins still work:

```sql
CREATE TABLE IF NOT EXISTS user_verse_data (
  bibleid     INTEGER NOT NULL,
  booknumber  INTEGER NOT NULL,
  cnumber     INTEGER NOT NULL,
  vnumber     REAL    NOT NULL,
  textHighlight TEXT, highlightOn TEXT,
  bookMark    TEXT DEFAULT '0', bookMarkOn TEXT,
  notes       TEXT, notesOn TEXT,
  PRIMARY KEY (bibleid, booknumber, cnumber, vnumber)
);
```

- **Writes** become upserts:
  ```sql
  INSERT INTO user_verse_data (bibleid, booknumber, cnumber, vnumber, notes, notesOn)
  VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
  ON CONFLICT(bibleid, booknumber, cnumber, vnumber)
  DO UPDATE SET notes = excluded.notes, notesOn = excluded.notesOn;
  ```
- **Reads** use `LEFT JOIN user_verse_data u USING (bibleid, booknumber, cnumber, vnumber)`.
- **One-time migration**, guarded by a flag in `config`:
  ```sql
  INSERT OR IGNORE INTO user_verse_data (...)
  SELECT bibleid, booknumber, cnumber, vnumber, textHighlight, highlightOn, bookMark, bookMarkOn, notes, notesOn
  FROM vers WHERE <has user data>;
  ```
  Leave the old columns in place; don't drop them.
- Files affected: `app.component.ts`, `addnotes.page.ts`, `readmarklist.page.ts`, `read.page.ts`, `compare.page.ts`, `getstarted.page.ts`.
- Benefits: Bible reimports no longer touch user data, `versTemp` and `restoreVerseOldData` become unnecessary, and backup becomes `SELECT * FROM user_verse_data`.

---

## 7. Column Naming (`bnum` / `cnum` / `vnum`, `vers`)

**Recommendation: don't rename now.**

- Shorter names give **no** size or speed benefit. SQLite stores column names once in `sqlite_master`, not per row.
- Renaming is risky:
  - Plain-string SQL across about 10 files fails only at runtime.
  - Existing installs need a migration, and `ALTER TABLE … RENAME COLUMN` needs SQLite 3.25 or later.
  - The prebuilt database pipeline (`src/assets/data/*.ts`, `npm run build:prebuilt-db`) must change together.
  - `USING (...)` joins and backup matching depend on the key column names.
- `vers` is a short form rather than a real typo. The table/column clash (`vers.vers`) is the only real readability problem.

Better path:
1. Move all SQL into `src/app/core/bible-repository.service.ts` with typed methods (`getChapter()`, `setHighlight()`, `setNote()`, `listBookmarks()` and so on) and parameterized queries.
2. Use aliases inside the repository (`SELECT vers AS text, cnumber AS chapter …`) so the rest of the app sees readable names.
3. Use clear names in new code (`user_verse_data`, the backup JSON), but keep the four key columns **identical** to `vers`.
4. If you still want a rename later, do it in the repository and one migration, together with a `_DB_VERSION` bump and after a JSON backup.

---

## 8. Implementation Order

| Step | Work | Risk |
|---|---|---|
| 1 | `BackupService` (create, list, export) plus the shared `sanitizeNote()` helper, with unit tests | Low |
| 2 | Call `createBackup('pre-update')` in `getstarted.page.ts` before `versTemp` and `delete from vers` | Low, high value |
| 3 | Restore (validation, merge or replace, transaction), More menu UI, report | Medium |
| 4 | Remove the old cloud code from `more.page.ts` and `more.page.html` and the unused `syncOutline` icon in `app.component.ts` (lines ~40, ~277) | Low |
| 5 | Optional: automatic backup with a dirty flag, Android backup rules XML, file picker import | Low |
| 6 | Optional, Phase 2: `user_verse_data` table and migration; move SQL into `bible-repository.service.ts` | Medium |
| 7 | `ionic build` → `npx cap sync android` → test on a device | — |

### Device test checklist
- [ ] Back up with 0 items and with many items (including notes with `'`, emoji, Tamil text)
- [ ] Export through the Share sheet and import the same file again
- [ ] Merge restore: newer timestamps win, nothing is duplicated
- [ ] Replace restore: the automatic pre-restore backup exists first
- [ ] A corrupt or foreign JSON file is rejected cleanly
- [ ] Bible update with `_IS_UPDATE_BIBLE = 0`: user data can be restored from the pre-update backup
- [ ] Read, Compare and Mark list pages show the restored data without an app restart

### Quick fixes worth doing alongside this
- `addnotes.page.ts:100-106`: check `data.rows.length` before calling `item(0)`.
- `addnotes.page.ts:92-99` and `:220-224`: switch to `?` parameters.

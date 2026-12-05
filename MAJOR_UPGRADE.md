# Major Upgrade: Content DB Replace + User Data DB

This is the plan for the major Play Store upgrade that changes the database.

**This release:**
- Remove the user-data columns from `vers`.
- Temporarily disable Bookmarks, Highlights and Notes.
- Create the user data store.
- Ship.

**Next release:**
- Re-enable the features.
- Add local backup and restore.

Existing annotation data is **not** migrated. The feature was deprecated and announced to users. Existing installs get the new prebuilt content DB as a full replace.

---

## 1. Where user data lives: a separate database file

**Decision:** keep user data in its own file, `viviliamUser.db`, next to the content DB `viviliamSQLite.db`.

| | Content DB (`viviliamSQLite.db`) | User DB (`viviliamUser.db`) |
|---|---|---|
| Owner | Developer (shipped in the APK) | The user |
| On upgrade | Delete and recopy from assets | Never replaced, only migrated |
| Versioning | `config` id 28 / `_DB_VERSION` | `PRAGMA user_version` |
| Android Auto Backup | Excluded | Included |

**Why:** this is the standard way to separate shipped content from user data. Every future Bible-text fix (like the TCV Psalms 115/116 fix) becomes a simple file replace, with no risk to user data and no migration code.

**How to query across both:** use `ATTACH DATABASE`, or run two queries and merge the results in the repository service. Two queries is simpler and avoids file-path problems with ATTACH on Android.

## 2. Annotation table design

Use one normalized table for all three kinds, not one table per feature and not columns on the verse row.

```sql
CREATE TABLE annotations (
  id          TEXT PRIMARY KEY,            -- UUID v4, generated in the app
  kind        TEXT NOT NULL CHECK (kind IN ('highlight','bookmark','note')),
  booknumber  INTEGER NOT NULL,
  cstart      INTEGER NOT NULL,            -- chapter start
  vstart      INTEGER NOT NULL,            -- verse start
  cend        INTEGER NOT NULL,            -- = cstart for one verse
  vend        INTEGER NOT NULL,            -- = vstart for one verse
  bibleid     INTEGER,                     -- translation it was created in (info only)
  color       TEXT,                        -- highlights
  body        TEXT,                        -- note text
  created_at  INTEGER NOT NULL,            -- epoch ms, UTC
  updated_at  INTEGER NOT NULL,            -- epoch ms, UTC
  deleted_at  INTEGER                      -- tombstone; NULL = active
);
CREATE INDEX ix_ann_ref     ON annotations (booknumber, cstart, vstart);
CREATE INDEX ix_ann_kind    ON annotations (kind, deleted_at);
CREATE INDEX ix_ann_updated ON annotations (updated_at);
```

The choices behind this:

- **UUID text primary key, not AUTOINCREMENT.** A restore can merge backups from another phone without ID collisions.
- **Store a range (start/end) from day one.** For now, always save single verses (start = end). Adding multi-verse highlights later then needs no schema change.
- **Never key on `vid`.** `vid` is a row ID in the content DB and changes whenever the DB is rebuilt. Always reference a verse by book, chapter and verse number.
- **Integer verse numbers.** `vers.vnumber` is REAL, and comparing floats for equality isn't reliable. If some translations have fractional or sub-verses, add a `vpart TEXT` column rather than using REAL. This hasn't been checked yet; run this before finalizing:
  ```sql
  SELECT bibleid, vnumber FROM vers WHERE vnumber <> CAST(vnumber AS INTEGER) LIMIT 20;
  ```
- **Times as INTEGER epoch milliseconds in UTC.** They sort and compare correctly and avoid time-zone or string-format bugs.
- **Soft delete (`deleted_at`).** Without it, a merge restore brings back things the user deleted. Tombstones older than about 90 days can be purged.

## 3. Per translation or shared across translations

**Decision: shared across translations.** That means storing book, chapter and verse only, with `bibleid` kept as information.

- This matches how the major Bible apps behave: a highlight on John 3:16 shows up in every translation. Users expect notes to be about the verse, not about the translation.
- **Caveat:** a few translations number verses differently, mainly some Psalm titles and verses in Malachi and Joel. Since `bibleid` is stored, mapping can be added later if needed.

## 4. Settings

**Decision:** move user preferences into the user DB as a key/value table.

```sql
CREATE TABLE settings (
  key        TEXT PRIMARY KEY,   -- 'reader.fontSize', 'bible.default', 'audio.speed'
  value      TEXT NOT NULL,      -- JSON-encoded
  updated_at INTEGER NOT NULL
);
```

- Today, settings sit in `config` in the content DB under numeric IDs (15-33). Replacing the content DB wipes them. Moving them makes this the **last** release that resets user settings.
- **String keys:** easier to read, and safe to include in backups.
- **What moves:** default/visible bibles, compare bibles, font choice, `LAST_READ_*`, full-screen mode, text highlight, audio speed, BSI number / compare label toggles.
- **What stays:** `config` id 28 (`DBVERSION`) and other content metadata stay in the content DB.
- **Minimum fallback (if moving is too much for this release):** read those `config` rows before deleting the old DB and write them back afterward.

Places that currently write settings:
- `src/app/app.component.ts` (around lines 639, 707, 1277)
- `src/app/pages/settings/settings.page.ts` (around lines 350-717)
- `bible-repository.service.ts` (around lines 99, 107)
- the startup config inserts in `src/app/startup/startup.page.ts` (around lines 239-608)

## 5. Versioning and migrations for the user DB

```
PRAGMA user_version  ->  0 = new file, 1 = annotations + settings, 2 = ...
```

- At startup, read `user_version` and run each migration from `current + 1` up to the latest. Run each one inside a transaction and set `user_version` at the end of that transaction.
- Migrations only ever **add** (new tables, `ALTER TABLE ADD COLUMN`). Never drop user data.
- **This release:** ship migration 1 (the empty `annotations` and `settings` tables).
- **Next release:** no schema change; it only re-enables the UI.

## 6. Content DB replace on upgrade

The current code (`src/app/services/database.service.ts`, `ensurePrebuiltDatabaseCopied()`) calls `copyFromAssets(false)`. That never overwrites an existing DB, so existing installs keep the old one.

Required flow:

1. At startup, compare the asset DB version with the device's `config` id 28 (`authservice._DB_VERSION`).
2. If they differ: close the connection, `deleteDatabase`, `copyFromAssets(true)`, reopen.
3. Do this **before** any other code opens the DB.
4. Recover if the app is killed partway: the next launch checks `verifyCoreSchema` and recopies if it fails.
5. Afterward, remove the dead code: the `getstarted` re-import path (`_IS_UPDATE_BIBLE`), `versTemp`, the cloud backup code in `more.page`, and any queries that reference the removed columns.

Removed `vers` columns: `textHighlight`, `bookMark`, `notes`, `highlightOn`, `bookMarkOn`, `notesOn`. They are defined in `scripts/build-prebuilt-db.mjs`. Rebuild the prebuilt DB with `npm run build:prebuilt-db`.

## 7. Android Auto Backup

`AndroidManifest.xml` has `allowBackup="true"`. Add:

- `android:dataExtractionRules` (Android 12+)
- `android:fullBackupContent` (Android 11 and below)

Configure both so that only `viviliamUser.db` (and its `-wal` / `-journal` files) is backed up, not the content DB. Otherwise Google restores the old content DB onto a new phone. The version check in section 6 covers that case anyway, but excluding it also saves backup space.

## 8. Local backup file format (next release; defined now)

```json
{
  "format": "viviliam-backup",
  "schemaVersion": 1,
  "appVersion": "x.y.z",
  "exportedAt": 1765000000000,
  "annotations": [
    { "id": "...", "kind": "note", "booknumber": 43, "cstart": 3, "vstart": 16,
      "cend": 3, "vend": 16, "bibleid": 1, "color": null, "body": "...",
      "created_at": 0, "updated_at": 0, "deleted_at": null }
  ],
  "settings": [
    { "key": "reader.fontSize", "value": "18", "updated_at": 0 }
  ]
}
```

- **Restore is a merge by `id`:** the copy with the newer `updated_at` wins, and tombstones are respected.
- **Include `schemaVersion`:** this lets newer app versions convert older backups.
- **Export:** save to a user-chosen location with the share sheet or the Storage Access Framework, so the file survives an uninstall.

---

## Release checklists

### This release

- [ ] Check `vnumber` for fractional values (section 2) and finalize the verse column types.
- [ ] Remove the six user columns and `versTemp` from `scripts/build-prebuilt-db.mjs`; rebuild the prebuilt DB.
- [ ] Bump `_DB_VERSION`; implement the forced content DB replace (section 6).
- [ ] Create `viviliamUser.db` with migration 1 (`annotations`, `settings`), `user_version = 1`.
- [ ] Move settings to the user DB, or save and restore them across the replace (section 4).
- [ ] Hide Bookmarks, Highlights and Notes in the UI; remove queries on the dropped columns.
- [ ] Remove dead code: the `getstarted` re-import path, `versTemp` and the cloud backup code.
- [ ] Add Auto Backup rules (section 7).
- [ ] Test:
  - [ ] fresh install
  - [ ] upgrade from the current Play Store version
  - [ ] app killed mid-replace
  - [ ] TCV Psalms 115/116 correct after upgrade

### Next release

- [ ] Annotation repository service over `viviliamUser.db`.
- [ ] Re-enable the Bookmarks, Highlights and Notes UI.
- [ ] Local backup export and restore (section 8).
- [ ] Test backup/restore round trip, merge with tombstones, and restore on a different device.

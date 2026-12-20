// Database schema/content version, stored in config row 28 (caption DBVERSION).
// This is NOT the app version (that comes from android/app/build.gradle).
//
// When the version in the device database differs from this value, the app
// replaces the device database with the prebuilt one shipped in
// src/assets/databases (see DatabaseService). Bump it only when a release ships
// a new prebuilt database that must replace existing users' databases.
//
// scripts/build-prebuilt-db.mjs reads this value and writes it into the
// prebuilt database, so keep it a plain string literal.
export const DB_VERSION = '41000';

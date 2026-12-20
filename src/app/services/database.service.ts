import { Injectable } from '@angular/core';
import {
    CapacitorSQLite,
    SQLiteConnection,
    SQLiteDBConnection,
} from '@capacitor-community/sqlite';
import { Capacitor } from '@capacitor/core';
import { DB_VERSION } from '../core/db-version';

/** The app's database; the plugin stores it on the device as viviliamSQLite.db. */
export const APP_DATABASE_NAME = 'viviliam.db';

export type SqlParam = string | number | boolean | null;

export type DatabaseQueryResultRow = any;

export interface DatabaseExecuteResult<T = DatabaseQueryResultRow> {
    rows: DatabaseRows<T>;
    rowsAffected: number;
    insertId?: number;
}

export interface DatabaseHealthReport {
    isReady: boolean;
    missingTables: string[];
    coreDataPresent: boolean;
}

export class DatabaseRows<T = DatabaseQueryResultRow> {
    constructor(private readonly values: T[]) { }

    get length(): number {
        return this.values.length;
    }

    item(index: number): T {
        return this.values[index];
    }
}

export class DatabaseConnection {
    constructor(public readonly connection: SQLiteDBConnection) { }

    async executeSql<T = DatabaseQueryResultRow>(
        statement: string,
        params: SqlParam[] = []
    ): Promise<DatabaseExecuteResult<T>> {
        const sql = statement.trim();
        const isReadQuery = /^(select|pragma|with)\b/i.test(sql);

        if (isReadQuery) {
            const result = await this.connection.query(sql, params);
            const values = (result.values ?? []) as T[];

            return {
                rows: new DatabaseRows(values),
                rowsAffected: 0,
                insertId: undefined,
            };
        }

        const result = await this.connection.run(sql, params);

        return {
            rows: new DatabaseRows<T>([]),
            rowsAffected: result.changes?.changes ?? 0,
            insertId: result.changes?.lastId,
        };
    }
}

@Injectable({
    providedIn: 'root',
})
export class DatabaseService {
    private readonly sqlite = new SQLiteConnection(CapacitorSQLite);
    private readonly openedConnections = new Map<string, SQLiteDBConnection>();
    private readonly pendingConnections = new Map<string, Promise<SQLiteDBConnection>>();
    private readonly pendingOpenOperations = new Map<string, Promise<void>>();
    private prebuiltCopyPromise?: Promise<void>;

    async create(options: { name: string; location?: string }): Promise<DatabaseConnection> {
        await this.ensurePrebuiltDatabaseCopied();

        const dbName = options.name;

        let connection = this.openedConnections.get(dbName);
        if (!connection) {
            let pendingConnection = this.pendingConnections.get(dbName);
            if (!pendingConnection) {
                pendingConnection = (async () => {
                    const hasConnection = await this.sqlite.isConnection(dbName, false);
                    if (hasConnection.result) {
                        return this.sqlite.retrieveConnection(dbName, false);
                    }

                    return this.sqlite.createConnection(
                        dbName,
                        false,
                        'no-encryption',
                        1,
                        false
                    );
                })();

                this.pendingConnections.set(dbName, pendingConnection);
            }

            try {
                connection = await pendingConnection;
            } finally {
                this.pendingConnections.delete(dbName);
            }
            this.openedConnections.set(dbName, connection);
        }

        const isOpen = await connection.isDBOpen();
        if (!isOpen.result) {
            let pendingOpen = this.pendingOpenOperations.get(dbName);
            if (!pendingOpen) {
                pendingOpen = (async () => {
                    const recheck = await connection.isDBOpen();
                    if (!recheck.result) {
                        await connection.open();
                    }
                })();

                this.pendingOpenOperations.set(dbName, pendingOpen);
            }

            try {
                await pendingOpen;
            } finally {
                this.pendingOpenOperations.delete(dbName);
            }
        }

        return new DatabaseConnection(connection);
    }

    private async ensurePrebuiltDatabaseCopied(): Promise<void> {
        if (!this.prebuiltCopyPromise) {
            this.prebuiltCopyPromise = (async () => {
                const sqliteAny = this.sqlite as any;
                if (typeof sqliteAny.copyFromAssets !== 'function') {
                    return;
                }

                try {
                    // Fresh install: copies the prebuilt DB. Existing DB: left alone.
                    await sqliteAny.copyFromAssets(false);
                } catch (error) {
                    // Ignore copy failures and fall back to runtime import path.
                    console.warn('Prebuilt database copy skipped:', error);
                    return;
                }

                if (Capacitor.getPlatform() !== 'web') {
                    await this.replaceDatabaseOnVersionMismatch();
                }
            })();
        }

        await this.prebuiltCopyPromise;
    }

    /**
     * Replaces the device database with the prebuilt one when its config row 28
     * (DBVERSION) differs from DB_VERSION. Runs before any connection is handed
     * out, so no page holds a connection to the old file. The replace discards
     * everything in the old database, user settings included.
     */
    private async replaceDatabaseOnVersionMismatch(): Promise<void> {
        const dbName = APP_DATABASE_NAME;

        try {
            const deviceVersion = await this.readDatabaseVersion(dbName);
            if (deviceVersion === DB_VERSION) {
                return;
            }

            console.info(
                `Database version ${deviceVersion ?? '(none)'} differs from ${DB_VERSION}; replacing with prebuilt database.`
            );
            await (this.sqlite as any).copyFromAssets(true);

            // If the shipped prebuilt DB carries a different version, stamp the
            // expected one so the replace does not repeat on every launch.
            const copiedVersion = await this.readDatabaseVersion(dbName);
            if (copiedVersion !== DB_VERSION) {
                console.warn(
                    `Prebuilt database version is ${copiedVersion ?? '(none)'}, expected ${DB_VERSION}; updating it.`
                );
                await this.writeDatabaseVersion(dbName);
            }
        } catch (error) {
            console.warn('Database version check/replace failed:', error);
        } finally {
            await this.closeDatabase(dbName);
        }
    }

    private async readDatabaseVersion(dbName: string): Promise<string | null> {
        const connection = await this.openTemporaryConnection(dbName);
        try {
            const result = await connection.query(
                "SELECT value FROM config WHERE id = 28 OR caption = 'DBVERSION' ORDER BY id = 28 DESC LIMIT 1",
                []
            );
            const value = result.values?.[0]?.value;
            return value === undefined || value === null ? null : String(value);
        } catch {
            // No config table: treat as an unknown (mismatched) version.
            return null;
        } finally {
            await this.closeDatabase(dbName);
        }
    }

    private async writeDatabaseVersion(dbName: string): Promise<void> {
        const connection = await this.openTemporaryConnection(dbName);
        try {
            await connection.run('DELETE FROM config WHERE id = 28', []);
            await connection.run(
                "INSERT INTO config (id, caption, value) VALUES (28, 'DBVERSION', ?)",
                [DB_VERSION]
            );
        } finally {
            await this.closeDatabase(dbName);
        }
    }

    private async openTemporaryConnection(dbName: string): Promise<SQLiteDBConnection> {
        const hasConnection = await this.sqlite.isConnection(dbName, false);
        const connection = hasConnection.result
            ? await this.sqlite.retrieveConnection(dbName, false)
            : await this.sqlite.createConnection(dbName, false, 'no-encryption', 1, false);

        const isOpen = await connection.isDBOpen();
        if (!isOpen.result) {
            await connection.open();
        }
        return connection;
    }

    private async closeDatabase(dbName: string): Promise<void> {
        try {
            const hasConnection = await this.sqlite.isConnection(dbName, false);
            if (hasConnection.result) {
                await this.sqlite.closeConnection(dbName, false);
            }
        } catch (error) {
            console.warn('Closing database connection failed:', error);
        }
        this.openedConnections.delete(dbName);
    }

    async verifyCoreSchema(connection: DatabaseConnection): Promise<DatabaseHealthReport> {
        const requiredTables = ['config', 'bibles', 'vers', 'versefilled', 'fonts'];
        const missingTables: string[] = [];

        for (const tableName of requiredTables) {
            const tableCheck = await connection.executeSql<{ count: number }>(
                "SELECT COUNT(*) as count FROM sqlite_master WHERE type = 'table' AND name = ?",
                [tableName]
            );

            const exists = (tableCheck.rows.item(0)?.count ?? 0) > 0;
            if (!exists) {
                missingTables.push(tableName);
            }
        }

        let coreDataPresent = false;
        if (missingTables.length === 0) {
            const biblesCount = await connection.executeSql<{ count: number }>(
                'SELECT COUNT(*) as count FROM bibles',
                []
            );
            coreDataPresent = (biblesCount.rows.item(0)?.count ?? 0) > 0;
        }

        return {
            isReady: missingTables.length === 0,
            missingTables,
            coreDataPresent,
        };
    }
}

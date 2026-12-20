import { Injectable, inject } from '@angular/core';
import {
  DatabaseService,
  DatabaseConnection,
  SqlParam,
} from 'src/app/services/database.service';
import { LoggerService } from 'src/app/services/logger.service';

/**
 * One row of the read page's verse query (vers joined with books and bibles).
 * Fields stay loosely typed because SQLite may return numbers or strings.
 */
export interface VerseRow {
  vid: any;
  bibleid: any;
  booknumber: any;
  cnumber: any;
  vnumber: any;
  vers: any;
  notes: any;
  textHighlight: any;
  bookMark: any;
  /** Joined/computed columns (only from getChapterVerses). */
  notestext?: any;
  selectedlanguage?: any;
  bookname?: any;
  fullbookname?: any;
}

export interface ConfigRow {
  id: number;
  value: string;
}

export interface ChapterQuery {
  bibleId: number;
  book: number;
  chapter: number;
  /** When given, only this verse is returned (verse mode). */
  verse?: number;
}

/**
 * All SQLite access for the read page. It opens viviliam.db once and reuses
 * the connection, so pages never write SQL or handle connections themselves.
 */
@Injectable({ providedIn: 'root' })
export class BibleRepository {
  private static readonly DB_NAME = 'viviliam.db';
  /** Config id that holds the last-read scroll position. */
  private static readonly SCROLL_CONFIG_ID = 19;

  private db = inject(DatabaseService);
  private logger = inject(LoggerService);
  private conn?: Promise<DatabaseConnection>;
  private opened = false;

  /** True once the database has been opened successfully. */
  get isOpen(): boolean {
    return this.opened;
  }

  /** Opens the database once. Concurrent callers share the same open; a failed open can be retried. */
  open(): Promise<DatabaseConnection> {
    if (!this.conn) {
      this.conn = this.db
        .create({ name: BibleRepository.DB_NAME, location: 'default' })
        .then((c) => {
          this.opened = true;
          this.logger.log('DB opened');
          return c;
        })
        .catch((e) => {
          this.conn = undefined;
          throw e;
        });
    }
    return this.conn;
  }

  private async query<T = any>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    const c = await this.open();
    const data = await c.executeSql<T>(sql, params);
    const rows: T[] = [];
    for (let i = 0; i < data.rows.length; i++) rows.push(data.rows.item(i));
    return rows;
  }

  // ---- config ----

  getConfig(): Promise<ConfigRow[]> {
    return this.query<ConfigRow>('select * from config', []);
  }

  /** Writes config rows (id -> value) in one parameterised transaction. */
  async saveConfigValues(values: [number, unknown][]): Promise<void> {
    const c = await this.open();
    const set = values.map(([id, value]) => ({
      statement: 'update config set value = ? where id = ?',
      values: [String(value), id],
    }));
    await c.connection.executeSet(set, true);
  }

  async saveScrollPosition(top: number | string): Promise<void> {
    const c = await this.open();
    await c.executeSql('update config set value = ? where id = ?', [
      String(top),
      BibleRepository.SCROLL_CONFIG_ID,
    ]);
  }

  // ---- verses ----

  /** Verses of one chapter (or a single verse), as a plain mutable array. */
  getChapterVerses(q: ChapterQuery): Promise<VerseRow[]> {
    const booksTable = q.bibleId === 5 ? 'books_etb' : 'books';
    let sql =
      "SELECT a.*, ifnull(notes,'') notestext, c.language selectedlanguage, case c.language when 'Tamil' then fullname_tamil else fullname_english end bookname, case c.language when 'Tamil' then fullname_tamil else fullname_english end fullbookname FROM vers a, " +
      booksTable +
      ' b, bibles c where a.bibleid = c.id and a.booknumber = b.bnumber and a.bibleid = ? and a.booknumber = ? and a.cnumber = ?';
    const params: SqlParam[] = [q.bibleId, q.book, q.chapter];
    if (q.verse !== undefined) {
      sql += ' and a.vnumber = ?';
      params.push(q.verse);
    }
    sql += ' order by booknumber, cnumber, vnumber';
    this.logger.log(sql, params);
    return this.query<VerseRow>(sql, params);
  }

  /**
   * Verses for a list of chapters (e.g. one day of the reading plan), in the
   * given order. Chapters missing from this bible come back with no verses.
   */
  getPlanChapters(
    bibleId: number,
    readings: { book: number; chapter: number }[]
  ): Promise<{ book: number; chapter: number; verses: VerseRow[] }[]> {
    return Promise.all(
      readings.map(async (r) => ({
        ...r,
        verses: await this.getChapterVerses({ bibleId, book: r.book, chapter: r.chapter }),
      }))
    );
  }

  /** One row of the bibles table (title is the version text, e.g. "BSI"). */
  async getBible(id: number): Promise<{ id: any; title: string; language: string } | null> {
    const rows = await this.query<{ id: any; title: string; language: string }>(
      'select id, title, language from bibles where id = ?',
      [id]
    );
    return rows[0] ?? null;
  }

  async getVerse(vid: number): Promise<VerseRow | null> {
    const rows = await this.query<VerseRow>('select * from vers where vid = ?', [vid]);
    return rows[0] ?? null;
  }

  // ---- books and chapters ----

  async getChapterCount(bibleId: number, book: number): Promise<number> {
    const rows = await this.query<{ totalchapters: number }>(
      'SELECT max(cnumber) totalchapters FROM vers where bibleid = ? and booknumber = ?',
      [bibleId, book]
    );
    return Number(rows[0]?.totalchapters ?? 0);
  }

  async getBookCount(bibleId: number): Promise<number> {
    const rows = await this.query(
      'SELECT distinct booknumber FROM vers where bibleid = ?',
      [bibleId]
    );
    return rows.length;
  }

  async getLastBookNumber(bibleId: number): Promise<number | null> {
    const rows = await this.query<{ lastbook: number | null }>(
      'SELECT MAX(booknumber) lastbook FROM vers where bibleid = ?',
      [bibleId]
    );
    return rows[0]?.lastbook ?? null;
  }

  async getNextBookNumber(bibleId: number, book: number): Promise<number | null> {
    const rows = await this.query<{ nextbook: number | null }>(
      'SELECT MIN(booknumber) as nextbook FROM vers WHERE bibleid = ? AND booknumber > ?',
      [bibleId, book]
    );
    return rows[0]?.nextbook || null;
  }

  async getPreviousBookNumber(bibleId: number, book: number): Promise<number | null> {
    const rows = await this.query<{ prevbook: number | null }>(
      'SELECT MAX(booknumber) as prevbook FROM vers WHERE bibleid = ? AND booknumber < ?',
      [bibleId, book]
    );
    return rows[0]?.prevbook || null;
  }
}

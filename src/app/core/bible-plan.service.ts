import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface PlanReading {
  book: number;
  chapter: number;
}

/** One day of the one-year plan (from src/assets/data/bible-plan.json). */
export interface PlanDay {
  day: number;
  /** Date key "MM/DD". */
  on: string;
  /** Chapter count. */
  cnt: number;
  /** Verse count. */
  vrs: number;
  /** Display references, e.g. "Genesis 1". */
  eng: string[];
  tam: string[];
  /** One entry per chapter, ranges already expanded. */
  readings: PlanReading[];
}

/**
 * Daily Bible reading plan. The plan ships with the app as a JSON asset, so
 * it works offline; verses come from the local DB via BibleRepository.
 */
@Injectable({ providedIn: 'root' })
export class BiblePlanService {
  private http = inject(HttpClient);
  private loading?: Promise<Map<string, PlanDay>>;

  readonly loaded = signal(false);

  private load(): Promise<Map<string, PlanDay>> {
    if (!this.loading) {
      this.loading = firstValueFrom(
        this.http.get<PlanDay[]>('assets/data/bible-plan.json')
      )
        .then((days) => {
          this.loaded.set(true);
          return new Map(days.map((d) => [d.on, d]));
        })
        .catch((e) => {
          this.loading = undefined;
          throw e;
        });
    }
    return this.loading;
  }

  /** "MM/DD" key for a date. */
  static dateKey(d: Date): string {
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${mm}/${dd}`;
  }

  /** The date that is `offset` days from today (-1 yesterday, 1 tomorrow). */
  static dateFromToday(offset: number): Date {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + offset);
    return d;
  }

  /**
   * Plan for a date. The plan has no 02/29: in a leap year 02/28's two
   * chapters are split, the first on 02/28 and the second on 02/29 (day 60),
   * and every day from 03/01 on is numbered one higher, giving 366 days.
   */
  async getDay(date: Date): Promise<PlanDay | null> {
    const plan = await this.load();
    const key = BiblePlanService.dateKey(date);
    const isLeap = new Date(date.getFullYear(), 1, 29).getMonth() === 1;
    if (!isLeap) return plan.get(key) ?? null;
    if (key === '02/28' || key === '02/29') {
      const feb28 = plan.get('02/28');
      return feb28 ? splitLeapDay(feb28, key === '02/28' ? 0 : 1) : null;
    }
    const d = plan.get(key);
    if (!d) return null;
    return date.getMonth() >= 2 ? { ...d, day: d.day + 1 } : d;
  }
}

/** Verses of 02/28's chapters: Numbers 36 and Deuteronomy 1. */
const FEB28_VERSES = [13, 46];

/** One chapter (`part` 0 or 1) of the two-chapter 02/28 reading. */
function splitLeapDay(d: PlanDay, part: 0 | 1): PlanDay {
  if (d.readings.length !== 2) return d;
  return {
    ...d,
    day: d.day + part,
    on: part === 0 ? '02/28' : '02/29',
    cnt: 1,
    vrs: FEB28_VERSES[part],
    eng: [d.eng[part]],
    tam: [d.tam[part]],
    readings: [d.readings[part]],
  };
}

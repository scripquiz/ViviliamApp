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

  /** Plan for a date. The plan has no 02/29, so a leap day repeats 02/28. */
  async getDay(date: Date): Promise<PlanDay | null> {
    const plan = await this.load();
    const key = BiblePlanService.dateKey(date);
    return plan.get(key) ?? (key === '02/29' ? plan.get('02/28') ?? null : null);
  }
}

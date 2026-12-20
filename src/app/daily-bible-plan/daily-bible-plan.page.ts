import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonLabel,
  IonRange,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
  NavController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  pause,
  play,
  playSkipBack,
  playSkipForward,
  volumeHighOutline,
} from 'ionicons/icons';
import { BiblePlanAudioService } from 'src/app/core/bible-plan-audio.service';
import { BiblePlanService, PlanDay } from 'src/app/core/bible-plan.service';
import { BibleRepository } from 'src/app/core/bible-repository.service';
import { AuthserviceProvider } from 'src/providers/authservice/authservice';

type DayOffset = -1 | 0 | 1;

interface PlanChapterView {
  book: number;
  chapter: number;
  title: string;
  verses: { n: number; html: string }[];
}

/**
 * Daily Bible Plan: the day's chapters from the local DB, with voice-over
 * audio streamed from the API. Replaces the external vvlm.in/bible-plan page.
 */
@Component({
  selector: 'app-daily-bible-plan',
  templateUrl: './daily-bible-plan.page.html',
  styleUrls: ['./daily-bible-plan.page.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true,
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonIcon,
    IonContent,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonRange,
    IonSpinner,
  ],
})
export class DailyBiblePlanPage implements OnDestroy {
  private navctrl = inject(NavController);
  private plan = inject(BiblePlanService);
  private repo = inject(BibleRepository);
  private auth = inject(AuthserviceProvider);
  readonly audio = inject(BiblePlanAudioService);

  readonly offset = signal<DayOffset>(0);
  readonly day = signal<PlanDay | null>(null);
  readonly chapters = signal<PlanChapterView[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly tamil = signal(true);

  readonly date = computed(() => BiblePlanService.dateFromToday(this.offset()));
  readonly dateText = computed(() =>
    this.date().toLocaleDateString(this.tamil() ? 'ta-IN' : 'en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  );
  readonly references = computed(() => {
    const d = this.day();
    return d ? (this.tamil() ? d.tam : d.eng) : [];
  });
  readonly nowPlaying = computed(() => {
    const r = this.audio.current();
    if (!r) return '';
    return this.chapters().find((c) => c.book === r.book && c.chapter === r.chapter)?.title ?? '';
  });

  /** Guards against a slow load finishing after the user picked another day. */
  private loadSeq = 0;

  constructor() {
    addIcons({ arrowBackOutline, play, pause, playSkipBack, playSkipForward, volumeHighOutline });
  }

  ionViewWillEnter() {
    this.load();
  }

  ionViewWillLeave() {
    this.audio.stop();
  }

  ngOnDestroy() {
    this.audio.stop();
  }

  navBack() {
    this.navctrl.back();
  }

  onDayChange(value: unknown) {
    const offset = Number(value) as DayOffset;
    if (offset === this.offset()) return;
    this.offset.set(offset);
    this.load();
  }

  async load() {
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.loadError.set(false);
    this.audio.stop();
    try {
      const bibleId = Number(this.auth.defaultBibleId) || 3;
      const [day, bible] = await Promise.all([
        this.plan.getDay(this.date()),
        this.repo.getBible(bibleId),
      ]);
      if (seq !== this.loadSeq) return;
      this.tamil.set((bible?.language ?? 'Tamil') === 'Tamil');
      this.day.set(day);
      if (!day) {
        this.chapters.set([]);
        return;
      }

      const rows = await this.repo.getPlanChapters(bibleId, day.readings);
      if (seq !== this.loadSeq) return;
      this.chapters.set(
        rows.map((r, i) => ({
          book: r.book,
          chapter: r.chapter,
          title: r.verses[0]?.bookname
            ? `${r.verses[0].bookname} ${r.chapter}`
            : (this.tamil() ? day.tam : day.eng)[i] ?? `${r.book}:${r.chapter}`,
          verses: r.verses.map((v) => ({
            n: Number(v.vnumber),
            html: this.formatVerse(String(v.vers ?? ''), bibleId),
          })),
        }))
      );
      await this.audio.setPlaylist(day.readings);
    } catch (e) {
      console.error('Daily Bible Plan load failed', e);
      if (seq === this.loadSeq) this.loadError.set(true);
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }

  /** Converts stored verse markers to HTML (red letters, bold, bracketed text). */
  private formatVerse(text: string, bibleId: number): string {
    return text
      .replace(/[<>]/g, '')
      .replace(/ṟ(.*?)Ṟ/g, bibleId === 3 ? "<span class='showred'>$1</span>" : '$1')
      .replace(/ḇ(.*?)Ḇ/g, "<span class='txtbold'>$1</span>")
      .replace(/\[(.*?)\]/g, "<span class='textgrey'>[$1]</span>")
      .replace(/[#$␢⒫⒯ṟṞḇḆ]/g, '');
  }

  playChapter(index: number) {
    if (this.audio.index() === index && this.audio.isPlaying()) {
      this.audio.pause();
    } else {
      this.audio.playAt(index);
    }
  }

  onSeek(value: unknown) {
    const v = Number(value);
    if (!Number.isNaN(v)) this.audio.seek(v);
  }

  formatTime(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }
}

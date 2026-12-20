import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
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
  bookOutline,
  headsetOutline,
  pause,
  play,
  playSkipBack,
  playSkipForward,
  readerOutline,
  volumeHighOutline,
} from 'ionicons/icons';
import { AudioBible, BiblePlanAudioService } from 'src/app/core/bible-plan-audio.service';
import { BiblePlanService, PlanDay } from 'src/app/core/bible-plan.service';
import { BibleRepository } from 'src/app/core/bible-repository.service';
import { AuthserviceProvider } from 'src/providers/authservice/authservice';

type DayOffset = -1 | 0 | 1;
type PlanLang = 'ta' | 'en';
/** listen: audio + chapter list, read: text only, both: text with audio. */
type PlanMode = 'listen' | 'read' | 'both';

interface PlanChapterView {
  book: number;
  chapter: number;
  title: string;
  verses: { n: number; html: string }[];
}

const LANG_KEY = 'biblePlan.lang';
const MODE_KEY = 'biblePlan.mode';
/** English text and audio always come from the KJV. */
const KJV: AudioBible = { id: 2, version: 'KJV' };
/** Tamil fallback when the reader's default bible is not Tamil or has no audio. */
const BSI: AudioBible = { id: 3, version: 'BSI' };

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
  /** null until the first load picks a default from the reader's bible. */
  readonly lang = signal<PlanLang | null>(readStored(LANG_KEY, ['ta', 'en']));
  readonly mode = signal<PlanMode>(readStored(MODE_KEY, ['listen', 'read', 'both']) ?? 'both');

  readonly tamil = computed(() => this.lang() !== 'en');
  readonly showText = computed(() => this.mode() !== 'listen');
  readonly showPlayer = computed(
    () => this.mode() !== 'read' && !this.loading() && this.chapters().length > 0
  );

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
  /** Voice-over bible of the loaded day, kept to rebuild the playlist on a mode change. */
  private audioBible: AudioBible = BSI;
  /** Chapter last scrolled into view, so play/pause does not scroll again. */
  private scrolledTo = 0;

  constructor() {
    addIcons({
      arrowBackOutline,
      bookOutline,
      headsetOutline,
      pause,
      play,
      playSkipBack,
      playSkipForward,
      readerOutline,
      volumeHighOutline,
    });

    // Read & listen: bring the chapter being played into view when it changes.
    effect(() => {
      const i = this.audio.index();
      const playing = this.audio.isPlaying();
      untracked(() => {
        if (!playing || i === this.scrolledTo || this.mode() !== 'both') return;
        this.scrolledTo = i;
        document
          .getElementById(`plan-ch-${i}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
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

  toggleLang() {
    const lang: PlanLang = this.tamil() ? 'en' : 'ta';
    this.lang.set(lang);
    localStorage.setItem(LANG_KEY, lang);
    this.load();
  }

  onModeChange(value: unknown) {
    const mode = value as PlanMode;
    if (mode === this.mode()) return;
    this.mode.set(mode);
    localStorage.setItem(MODE_KEY, mode);
    if (mode === 'read') {
      this.audio.clear();
    } else if (!this.audio.playlist().length && this.day()) {
      this.scrolledTo = 0;
      this.audio.setPlaylist(this.day()!.readings, this.audioBible);
    }
  }

  async load() {
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.loadError.set(false);
    this.audio.clear();
    try {
      const [day, source] = await Promise.all([
        this.plan.getDay(this.date()),
        this.resolveBibles(),
      ]);
      if (seq !== this.loadSeq) return;
      this.audioBible = source.audio;
      this.day.set(day);
      if (!day) {
        this.chapters.set([]);
        return;
      }

      const rows = await this.repo.getPlanChapters(source.textId, day.readings);
      if (seq !== this.loadSeq) return;
      this.chapters.set(
        rows.map((r) => ({
          book: r.book,
          chapter: r.chapter,
          title: r.verses[0]?.bookname
            ? `${r.verses[0].bookname} ${r.chapter}`
            : `${r.book}:${r.chapter}`,
          verses: r.verses.map((v) => ({
            n: Number(v.vnumber),
            html: this.formatVerse(String(v.vers ?? ''), source.textId),
          })),
        }))
      );
      if (this.mode() !== 'read') {
        this.scrolledTo = 0;
        this.audio.setPlaylist(day.readings, source.audio);
      }
    } catch (e) {
      console.error('Daily Bible Plan load failed', e);
      if (seq === this.loadSeq) this.loadError.set(true);
    } finally {
      if (seq === this.loadSeq) this.loading.set(false);
    }
  }

  /**
   * Text and voice-over bibles for the chosen language. English is the KJV.
   * Tamil uses the reader's default bible when it is Tamil (and its audio when
   * the API has it), otherwise the BSI. The first load picks the language from
   * the default bible.
   */
  private async resolveBibles(): Promise<{ textId: number; audio: AudioBible }> {
    const defaultId = Number(this.auth.defaultBibleId) || BSI.id;
    const row = await this.repo.getBible(defaultId).catch(() => null);
    const defaultTamil = (row?.language ?? 'Tamil') === 'Tamil';
    if (this.lang() === null) this.lang.set(defaultTamil ? 'ta' : 'en');

    if (this.lang() === 'en') return { textId: KJV.id, audio: KJV };
    if (!defaultTamil) return { textId: BSI.id, audio: BSI };

    const withAudio = String(this.auth.audio_available_bibles ?? '')
      .split(',')
      .map((s) => Number(s.trim()));
    const audio =
      withAudio.includes(defaultId) && row?.title ? { id: defaultId, version: row.title } : BSI;
    return { textId: defaultId, audio };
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
    if (this.mode() === 'read') return;
    if (this.audio.index() === index && this.audio.isPlaying()) {
      this.audio.pause();
    } else {
      this.scrolledTo = index;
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

function readStored<T extends string>(key: string, allowed: readonly T[]): T | null {
  const v = localStorage.getItem(key);
  return allowed.includes(v as T) ? (v as T) : null;
}

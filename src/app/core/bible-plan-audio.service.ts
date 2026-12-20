import { Injectable, computed, inject, signal } from '@angular/core';
import { AudioFocusService } from 'src/app/services/audio-focus.service';
import { AuthserviceProvider } from 'src/providers/authservice/authservice';
import { BibleRepository } from './bible-repository.service';
import { PlanReading } from './bible-plan.service';

/** Bible used for audio when the reader's default bible has no voice-over. */
const FALLBACK_AUDIO_BIBLE = { id: 3, version: 'BSI' };
const OWNER = 'bible-plan';

/**
 * Plays the chapters of one plan day in order, streaming the voice-over mp3s
 * from the API (AuthserviceProvider.voiceoverUrl). All state is in signals so
 * the UI updates from the <audio> event callbacks with or without Zone.js.
 */
@Injectable({ providedIn: 'root' })
export class BiblePlanAudioService {
  private auth = inject(AuthserviceProvider);
  private repo = inject(BibleRepository);
  private focus = inject(AudioFocusService);

  private audio?: HTMLAudioElement;
  private bible = FALLBACK_AUDIO_BIBLE;

  readonly playlist = signal<PlanReading[]>([]);
  readonly index = signal(0);
  readonly isPlaying = signal(false);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  readonly currentTime = signal(0);
  readonly duration = signal(0);
  readonly current = computed(() => this.playlist()[this.index()] ?? null);

  constructor() {
    this.focus.registerOwner(OWNER, () => this.pause());
  }

  /** Loads a day's chapters (stops whatever was playing). */
  async setPlaylist(readings: PlanReading[]): Promise<void> {
    this.stop();
    this.playlist.set(readings);
    this.index.set(0);
    this.bible = await this.resolveAudioBible();
  }

  /** Voice-over bible: the reader's default if it has audio, else the fallback. */
  private async resolveAudioBible(): Promise<{ id: number; version: string }> {
    const id = Number(this.auth.defaultBibleId);
    const withAudio = String(this.auth.audio_available_bibles ?? '')
      .split(',')
      .map((s) => Number(s.trim()));
    if (!withAudio.includes(id)) return FALLBACK_AUDIO_BIBLE;
    try {
      const row = await this.repo.getBible(id);
      return row?.title ? { id, version: row.title } : FALLBACK_AUDIO_BIBLE;
    } catch {
      return FALLBACK_AUDIO_BIBLE;
    }
  }

  private url(r: PlanReading): string {
    return this.auth.voiceoverUrl(this.bible.id, this.bible.version, r.book, r.chapter, 'mp3');
  }

  private element(): HTMLAudioElement {
    if (this.audio) return this.audio;
    const a = new Audio();
    a.preload = 'auto';
    a.addEventListener('loadedmetadata', () => this.duration.set(a.duration || 0));
    a.addEventListener('timeupdate', () => this.currentTime.set(a.currentTime));
    a.addEventListener('waiting', () => this.isLoading.set(true));
    a.addEventListener('playing', () => {
      this.isLoading.set(false);
      this.isPlaying.set(true);
    });
    a.addEventListener('pause', () => this.isPlaying.set(false));
    a.addEventListener('ended', () => this.next(true));
    a.addEventListener('error', () => {
      if (!a.getAttribute('src')) return;
      this.isLoading.set(false);
      this.isPlaying.set(false);
      this.error.set(navigator.onLine === false ? 'offline' : 'unavailable');
    });
    this.audio = a;
    return a;
  }

  /** Plays chapter `i` of the playlist from the start. */
  playAt(i: number): void {
    const r = this.playlist()[i];
    if (!r) return;
    const a = this.element();
    this.index.set(i);
    this.error.set(null);
    this.currentTime.set(0);
    this.duration.set(0);
    this.isLoading.set(true);
    a.src = this.url(r);
    this.start(a);
  }

  private start(a: HTMLAudioElement): void {
    this.focus.requestFocus(OWNER);
    a.play().catch((e) => {
      // A pause() or new src interrupting play() is not an error.
      if (e?.name === 'AbortError') return;
      this.isLoading.set(false);
      this.isPlaying.set(false);
      this.error.set(navigator.onLine === false ? 'offline' : 'unavailable');
    });
  }

  toggle(): void {
    const a = this.audio;
    if (this.isPlaying()) {
      this.pause();
    } else if (a?.getAttribute('src') && !this.error()) {
      this.start(a);
    } else {
      this.playAt(this.index());
    }
  }

  pause(): void {
    this.audio?.pause();
    this.isPlaying.set(false);
    this.focus.releaseFocus(OWNER);
  }

  /** Moves to the next chapter; when `auto` (track ended) it stops after the last one. */
  next(auto = false): void {
    const i = this.index() + 1;
    if (i < this.playlist().length) {
      this.playAt(i);
    } else if (auto) {
      this.stop();
    }
  }

  previous(): void {
    // Restart the current chapter if it is past the first few seconds.
    if (this.currentTime() > 3 || this.index() === 0) {
      this.seek(0);
    } else {
      this.playAt(this.index() - 1);
    }
  }

  seek(seconds: number): void {
    if (this.audio) this.audio.currentTime = seconds;
  }

  stop(): void {
    const a = this.audio;
    if (a) {
      a.pause();
      a.removeAttribute('src');
      a.load();
    }
    this.isPlaying.set(false);
    this.isLoading.set(false);
    this.currentTime.set(0);
    this.duration.set(0);
    this.index.set(0);
    this.focus.releaseFocus(OWNER);
  }
}

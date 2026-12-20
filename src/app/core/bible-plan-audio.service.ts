import { Injectable, computed, inject, signal } from '@angular/core';
import { AudioFocusService } from 'src/app/services/audio-focus.service';
import { WakeLockService } from 'src/app/services/wake-lock.service';
import { AuthserviceProvider } from 'src/providers/authservice/authservice';
import { PlanReading } from './bible-plan.service';

/** Bible whose voice-over is streamed: id and version as used in the API path. */
export interface AudioBible {
  id: number;
  version: string;
}

const OWNER = 'bible-plan';
/** How often (ms of playback) the wake lock's inactivity timer is refreshed. */
const KEEP_AWAKE_EVERY = 30_000;

/**
 * Plays the chapters of one plan day in order, streaming the voice-over mp3s
 * from the API (AuthserviceProvider.voiceoverUrl). All state is in signals so
 * the UI updates from the <audio> event callbacks with or without Zone.js.
 * While audio plays the screen is kept on through WakeLockService.
 */
@Injectable({ providedIn: 'root' })
export class BiblePlanAudioService {
  private auth = inject(AuthserviceProvider);
  private focus = inject(AudioFocusService);
  private wakeLock = inject(WakeLockService);

  private audio?: HTMLAudioElement;
  private bible: AudioBible = { id: 3, version: 'BSI' };
  private lastKeepAwake = 0;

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

  /** Loads a day's chapters for the given voice-over bible (stops whatever was playing). */
  setPlaylist(readings: PlanReading[], bible: AudioBible): void {
    this.stop();
    this.bible = bible;
    this.playlist.set(readings);
    this.index.set(0);
  }

  /** Clears the playlist (read-only mode). */
  clear(): void {
    this.stop();
    this.playlist.set([]);
  }

  private url(r: PlanReading): string {
    return this.auth.voiceoverUrl(this.bible.id, this.bible.version, r.book, r.chapter, 'mp3');
  }

  private element(): HTMLAudioElement {
    if (this.audio) return this.audio;
    const a = new Audio();
    a.preload = 'auto';
    a.addEventListener('loadedmetadata', () => this.duration.set(a.duration || 0));
    a.addEventListener('timeupdate', () => {
      this.currentTime.set(a.currentTime);
      this.keepScreenOn();
    });
    a.addEventListener('waiting', () => this.isLoading.set(true));
    a.addEventListener('playing', () => {
      this.isLoading.set(false);
      this.isPlaying.set(true);
      this.lastKeepAwake = Date.now();
      this.holdScreen();
    });
    a.addEventListener('pause', () => this.isPlaying.set(false));
    a.addEventListener('ended', () => this.next(true));
    a.addEventListener('error', () => {
      if (!a.getAttribute('src')) return;
      this.isLoading.set(false);
      this.isPlaying.set(false);
      this.error.set(navigator.onLine === false ? 'offline' : 'unavailable');
      this.releaseScreen();
    });
    this.audio = a;
    return a;
  }

  /**
   * Refreshes the wake lock's inactivity timer while playing, and re-acquires
   * the lock if the app was backgrounded (WakeLockService drops it on pause).
   */
  private keepScreenOn(): void {
    if (!this.isPlaying()) return;
    const now = Date.now();
    if (now - this.lastKeepAwake < KEEP_AWAKE_EVERY) return;
    this.lastKeepAwake = now;
    if (this.wakeLock.isActive()) {
      this.wakeLock.resetActivity();
    } else if (document.visibilityState === 'visible') {
      this.holdScreen();
    }
  }

  private holdScreen(): void {
    this.wakeLock
      .keepAwake({ noMaxTimeout: true })
      .catch((e) => console.error('Bible plan keepAwake failed:', e));
  }

  private releaseScreen(): void {
    if (!this.wakeLock.isActive()) return;
    this.wakeLock
      .allowSleepAgain()
      .catch((e) => console.error('Bible plan allowSleepAgain failed:', e));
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
      this.releaseScreen();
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
    this.releaseScreen();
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
    this.releaseScreen();
  }
}

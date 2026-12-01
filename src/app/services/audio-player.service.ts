import { Injectable, signal } from '@angular/core';

export type AudioState = 'NOTSTARTED' | 'PAUSE' | 'PLAYING';

/**
 * Shared read-aloud player state.
 *
 * AppComponent owns the <audio> element and the audio panel; ReadPage drives
 * playback and navigation. Both read and write this state here instead of
 * ReadPage reaching into AppComponent fields. AppComponent exposes the same
 * names as get/set accessors so its template and other pages keep working.
 */
@Injectable({ providedIn: 'root' })
export class AudioPlayerService {
  /** The app-level <audio> element, set by AppComponent after view init. */
  audioEl: HTMLAudioElement | null = null;

  // Panel / display
  readonly audio_panel = signal<string>('audio-panel-hide');
  readonly audioCurrentTime = signal<string>('0:00');
  readonly audioDuration = signal<string>('');
  readonly play_speed = signal<string | number>('1');
  readonly readaloud_selected = signal<string>('Voice Only');
  readonly timer_selected = signal<string>('Off');

  // Verse timing data for the loaded chapter
  readonly timeSpan = signal<any[]>([]);
  readonly timeSpanBook = signal<number | string | null>(null);
  readonly timeSpanChapter = signal<number | string | null>(null);
  readonly isTextSpanAvailable = signal<number>(0);

  // Playback
  readonly isAudioPlaying = signal<number>(0);
  readonly audioid = signal<string>('');
  readonly audioState = signal<AudioState>('NOTSTARTED');
  readonly audioMaxLength = signal<number>(0);
  readonly audioCurrentTimeSeconds = signal<number>(0);
  readonly audioMaxLengthDummy = signal<number>(10000);
  readonly prevPlayedSeconds = signal<number>(0);

  // Sleep timer / repeat
  readonly timer_selected_option = signal<number>(0);
  readonly timer_counter_check = signal<number>(0);
  readonly chapterPlayed = signal<number>(0);
  readonly repeat_state = signal<number>(0);
  readonly repeat_played_count = signal<number>(0);

  // Navigation requests from the audio panel
  readonly navigateToNextVers = signal<number>(0);
  readonly navigateToPreviousVers = signal<number>(0);
  readonly navInprogress = signal<number>(0);
}

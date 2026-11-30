import {
  ViewEncapsulation,
  Renderer2,
  ChangeDetectionStrategy,
  DestroyRef,
  inject,
} from '@angular/core';
import { Component, OnDestroy, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { Router } from '@angular/router';
import {
  DatabaseService,
  DatabaseConnection,
  SqlParam,
} from 'src/app/services/database.service';
import {
  Platform,
  NavController,
  IonContent,
  IonButtons,
  IonCol,
  IonHeader,
  IonIcon,
  IonRow,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { arrowBack, bookmark, create, ellipsisVertical } from 'ionicons/icons';

import { AuthserviceProvider } from '../../providers/authservice/authservice';


import { MenuController } from '@ionic/angular/standalone';
// Replace Cordova ScreenOrientation with our Capacitor service
import { ScreenOrientationService } from '../services/screen-orientation.service';
import { CommonModule } from '@angular/common';

import { AppComponent } from '../../app/app.component';

// Replace Cordova Network with NetworkService
import { NetworkService } from '../services/network.service';
// Replace Cordova Toast with Capacitor Toast
import { Toast } from '@capacitor/toast';
import { AudioFocusService } from '../services/audio-focus.service';
import { AudioPlayerService } from '../services/audio-player.service';
import { LoggerService } from '../services/logger.service';

@Component({
  selector: 'app-read',
  templateUrl: './read.page.html',
  styleUrls: ['./read.page.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true,
  imports: [
    CommonModule,
    IonButtons,
    IonCol,
    IonContent,
    IonHeader,
    IonIcon,
    IonRow,
    IonToolbar,
  ],
})
export class ReadPage implements OnDestroy {
  renderer = inject(Renderer2);
  network = inject(NetworkService);
  appComponent = inject(AppComponent);
  audioPlayer = inject(AudioPlayerService);
  screenorientation = inject(ScreenOrientationService);
  menuCtrl = inject(MenuController);
  router = inject(Router);
  databaseService = inject(DatabaseService);
  platform = inject(Platform);
  authservice = inject(AuthserviceProvider);
  navctrl = inject(NavController);
  private audioFocusService = inject(AudioFocusService);
  private destroyRef = inject(DestroyRef);
  private logger = inject(LoggerService);

  @ViewChild(IonContent, { static: false }) content: IonContent;
  /** Height of the read page header; it moves up by this much when hidden. */
  private static readonly HEADER_HEIGHT = 76;

  /** Settings flags arrive from SQLite and defaults as '1', 1, true, '0', 0 or false. */
  private static isOn(v: unknown): boolean {
    return v === true || Number(v) === 1;
  }
  @ViewChild('header') header: HTMLElement;
  public selectedBook: string = '.';
  public database: DatabaseConnection;
  public voiceOverLength: number;
  public voiceOverState: number = 0;
  public voiceOverReadingVerse: number = 0;
  public showBottomNav: string = 'opacityshow';
  public lastScrollTop: number = 0;
  public versData: string = '';
  public totalChapters: number = 0;
  public totalBooks: number = 0;
  /** Highest book number in the current Bible (differs from totalBooks for partial Bibles, e.g. NT-only). */
  private lastBookNumber: number | null = null;
  public currentBook: number = 1;
  public currentChapter: number = 1;
  public showPrevNav: string = 'showfull';
  public showNextNav: string = 'showfull';
  public selectedVersion: string = '';
  public selection: boolean = false;
  public selectedTheme: string = '';
  public isAudioAvailable: number = 0;
  public isBookLoaded: number = 0;
  public paragraphModeClass = 'normal';
  public textSizeCSS: string = '';
  public booktitlefont: string = '';
  public orientation: string = '';
  public readMode: string = '';

  public hideIfVerseMode: string = 'hideVerseNav';
  public prevflag: string = 'disabled';
  public nextflag: string = 'enabled';
  public pageloaded = 'no';
  public popovermenu: string = 'read-popovermenu-hide';
  public font: string = '';
  public titlefont = '';
  public verseSpacing = '';
  public verseNumberSize = '';
  public resumeListener: Subscription | null = null;
  public pauseListener: Subscription | null = null;
  public selected_verse_notes: string = '';
  public selected_verse_notes_id: number | string = '';
  public show_notes_pop = false;
  public is_audio_available: number = 0;
  public online: boolean = true;
  public isAutoScroll: boolean = false;
  public isNavigated: boolean = false;
  public maximize_screen: number = 0;
  private suppressHeaderToggleUntil = 0;
  private progressInterval: ReturnType<typeof setInterval> | null = null;
  private timeUpdateHandler: (() => void) | null = null;
  private orientationSubscribed = false;
  private scrollSaveTimer: ReturnType<typeof setTimeout> | null = null;
  // Kept as fields so the same function reference can be removed later.
  private metadataLoadHandler: (() => void) | null = null;
  private audioEndedHandler: (() => void) | null = null;

  constructor() {
    addIcons({ arrowBack, bookmark, create, ellipsisVertical });
    this.logger.log('Constructor calleing :' + this.authservice.timerState);
    this.selectedTheme = this.authservice.selectedTheme;
    this.textSizeCSS = 'zoom' + this.authservice.textSize;
    this.audioFocusService.registerOwner('read', () => {
      this.stopReadAudioPlayback();
    });
    this.platform.ready().then(() => {
      // watch network for a disconnection
      this.network.disconnected$
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
        this.logger.log('network was disconnected :-(');
        this.appComponent.networkState = 0;
        this.online = false;
        if (this.audioPlayer.isAudioPlaying() === 1) {
          // Updated to use Capacitor Toast
          Toast.show({
            text: 'Network disconnected!, Audio may be interrupted',
            duration: 'short',
            position: 'center',
          });
        }
      });

      // watch network for a connection
      this.network.connected$
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
        this.logger.log('network connected!');
        this.appComponent.networkState = 1;
        this.online = true;
      });

      if (
        this.authservice.audio_bibles.indexOf(
          this.authservice.defaultBibleId
        ) !== -1
      ) {
        this.is_audio_available = 1;
      } else {
        this.is_audio_available = 0;
      }
      this.logger.log('Is audio available :' + this.is_audio_available);
      this.resumeListener = this.platform.resume
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
        this.logger.log('**** RESUME STARTED****');
        this.selectedBook = this.authservice.selectedBook;
        this.updateOrientation();
      });
      this.pauseListener = this.platform.pause
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
        this.logger.log('**** MINIMIZE STARTED****');
      });
    });
  }

  /**
   * Syncs `orientation` (page + authservice) with the device. In portrait the
   * maximized reading mode is turned off. Returns true when portrait.
   * By default only 'landscape-primary' counts as landscape; pass
   * anyLandscape to also accept 'landscape-secondary'.
   */
  private updateOrientation(anyLandscape = false): boolean {
    const type = this.screenorientation.type ?? '';
    const isLandscape = anyLandscape
      ? type.toUpperCase().indexOf('LANDSCAPE') !== -1
      : type === 'landscape-primary';
    this.orientation = isLandscape ? 'landscape' : 'portrait';
    this.authservice.orientation = this.orientation;
    if (!isLandscape) this.maximize_screen = 0;
    return !isLandscape;
  }

  /**
   * Shows or hides the page header (slides it off the top) and the app tab bar.
   * The tab bar lives in the tabslink page, outside this component, so it is
   * looked up by id and skipped safely when it isn't in the DOM.
   */
  private setChromeVisible(
    visible: boolean,
    opts: { transition?: string } = {}
  ): void {
    const header = this.header?.['el'];
    if (header) {
      if (opts.transition !== undefined) {
        this.renderer.setStyle(header, 'transition', opts.transition);
      }
      this.renderer.setStyle(
        header,
        'top',
        visible ? '0px' : `-${ReadPage.HEADER_HEIGHT}px`
      );
    }
    const tabBar = document.getElementById('myTabBar');
    if (tabBar) {
      this.renderer.setStyle(tabBar, 'display', visible ? 'flex' : 'none');
    }
  }

  ionViewDidLeave() {
    // Pause (don't close) so the position is kept for when the user comes back.
    // Chapter changes still go through closeAudio() (book selector, next/prev).
    if (this.audioPlayer.audioState() === 'PLAYING') {
      this.appComponent.PauseAudio();
    }
    this.appComponent.hideAudioPanel();
    this.appComponent.hidedrawermenu();
    this.popovermenu = 'read-popovermenu-hide';
    this.show_notes_pop = false;
    this.updateOrientation();
    this.setChromeVisible(true, { transition: 'none' });

    // Reset compare page data flag so it reloads with current chapter when navigating to compare tab
    this.authservice.dataLoadedCompare = 0;
  }
  ionViewWillEnter() {
    this.logger.log('View will enter');
    this.menuCtrl.enable(false);
    // 'NEW' (chapter change) means "start at the top" only once; after that
    // the page should come back to wherever the user scrolled to.
    if (this.authservice.scrollmode === 'NEW') {
      this.authservice.scrollmode = 'POSITION';
      this.authservice.lastread_versescroll = '0';
    }
    this.lastScrollTop = 0;
    this.isAutoScroll = true;
    this.suppressHeaderToggleUntil = Date.now() + 1500;
    this.setChromeVisible(true, { transition: 'none' });

    setTimeout(() => {
      this.isAutoScroll = false;
      const header = this.header?.['el'];
      if (header) {
        this.renderer.setStyle(header, 'transition', 'top 0.3s ease-out');
      }
    }, 300);
  }

  ngOnDestroy() {
    this.audioFocusService.releaseFocus('read');
    this.audioFocusService.unregisterOwner('read');

    this.stopProgressVoiceOver();
    if (this.scrollSaveTimer) {
      clearTimeout(this.scrollSaveTimer);
      this.scrollSaveTimer = null;
    }
    this.removeAudioListeners();
  }

  private removeAudioListeners() {
    const audio = this.appComponent.audio?.nativeElement;
    if (!audio) {
      return;
    }
    if (this.metadataLoadHandler) {
      audio.removeEventListener('loadedmetadata', this.metadataLoadHandler);
      this.metadataLoadHandler = null;
    }
    if (this.audioEndedHandler) {
      audio.removeEventListener('ended', this.audioEndedHandler);
      this.audioEndedHandler = null;
    }
  }

  openSettings() {
    this.appComponent.hidedrawermenu();
    this.authservice.backToPage = 'read';
    this.navctrl.navigateRoot('/settings');
  }
  openBookSelector() {
    this.appComponent.closeAudio();
    this.appComponent.hidedrawermenu();
    this.authservice.backToPage = 'read';
    this.navctrl.navigateRoot('/bookselector');
  }
  openSetBible() {
    this.appComponent.closeAudio();
    this.appComponent.hidedrawermenu();
    this.authservice.backToPage = 'read';
    this.navctrl.navigateRoot('/setdefaultbible');
  }
  async ionViewDidEnter() {
    this.isNavigated = false;
    this.online = this.network.isConnected;
    if (!this.online) {
      Toast.show({
        text: 'No network connection. Audio features may be unavailable.',
        duration: 'short',
        position: 'bottom',
      });
    }

    // Only start progress interval if it's not already running
    if (!this.progressInterval) {
      this.startProgressVoiceOver();
    }
    this.authservice.pageName = 'READ';
    this.authservice.showsign = 0;

    this.pageloaded = 'no';
    this.textSizeCSS = 'zoom' + this.authservice.textSize;
    this.authservice.currentPage = 'READ';
    if (this.authservice.readMode === 'CHAPTER') {
      this.showBottomNav = 'opacityshow';
    }

    await this.platform.ready();
    this.orientation = this.authservice.orientation;

    try {
      await this.openDatabase();

      // Load configuration values from database
      await this.loadConfigFromDatabase();

      this.showNextNav = 'showfull';
      this.showPrevNav = 'showopacity';
      this.logger.log('Vers data: ');

      // Enhanced audio initialization with metadata preloading
      if (this.is_audio_available === 1 && this.online) {
        try {
          await this.appComponent.wakeLockService.keepAwake();
          this.logger.log('Wake lock acquired successfully');
        } catch (err) {
          this.logger.error('Error initializing wake lock:', err);
        }

        // Enhanced audio setup with metadata preloading
        if (this.appComponent.audio && this.appComponent.audio.nativeElement) {
          this.appComponent.audio.nativeElement.preload = 'metadata'; // Changed from "auto" to "metadata"
          this.logger.log('Audio element configured for metadata preloading');

          // Prepare the audio URL
          const newAudioUrl = this.buildVoiceoverUrl();

          const audioEl = this.appComponent.audio.nativeElement;

          // Remove handlers added on a previous visit before adding new ones
          this.removeAudioListeners();

          // Same chapter still loaded and paused part-way (user left and came
          // back): keep the position instead of reloading from 0:00.
          const canResume =
            this.audioPlayer.audioid() === newAudioUrl &&
            audioEl.src === newAudioUrl &&
            audioEl.currentTime > 0 &&
            this.audioPlayer.audioState() !== 'NOTSTARTED';

          if (canResume) {
            this.audioPlayer.audioState.set('PAUSE');
            this.logger.log('Resuming audio at', audioEl.currentTime, 's:', newAudioUrl);
          } else {
            this.audioPlayer.audioState.set('NOTSTARTED');
            this.audioPlayer.audioid.set(newAudioUrl);

            // Set the source and load metadata to get duration
            audioEl.src = this.audioPlayer.audioid();

            // Add event listener to capture duration when metadata loads
            this.metadataLoadHandler = () => {
              this.metadataLoadHandler = null; // registered with { once: true }
              const duration = this.appComponent.audio.nativeElement.duration;
              if (duration && !isNaN(duration) && isFinite(duration)) {
                // Set the duration in your app component
                this.audioPlayer.audioMaxLength.set(duration);
                this.audioPlayer.audioMaxLengthDummy.set(duration);
                this.audioPlayer.audioDuration.set(this.convertHMS(
                  Math.floor(duration)
                ));
                this.logger.log(
                  'Audio duration loaded on app start:',
                  duration,
                  'formatted:',
                  this.audioPlayer.audioDuration()
                );

                // Also load the timespan data for audio synchronization
                this.loadAudioTimespan();
              } else {
                this.logger.log(
                  'Duration not available yet, will retry when audio starts'
                );
              }
            };

            this.appComponent.audio.nativeElement.addEventListener(
              'loadedmetadata',
              this.metadataLoadHandler,
              { once: true }
            );

            // Load the metadata
            this.appComponent.audio.nativeElement.load();
          }

          // Add audio ended event handler for reliable navigation
          this.audioEndedHandler = () => {
            this.logger.log('Audio ended event triggered - initiating navigation');
            if (this.audioPlayer.isAudioPlaying() === 1) {
              // Handle repeat logic first
              if (this.audioPlayer.repeat_state() !== 0) {
                const repeatLimit = Number(this.audioPlayer.repeat_state()) || 0;
                if (this.audioPlayer.repeat_played_count() < repeatLimit) {
                  // Repeat the current chapter
                  this.logger.log(
                    'Repeating chapter:',
                    this.audioPlayer.repeat_played_count() + 1,
                    'of',
                    repeatLimit
                  );
                  this.audioPlayer.repeat_played_count.update((c) => c + 1);
                  this.appComponent.audio.nativeElement.currentTime = 0;
                  this.audioPlayer.audioCurrentTimeSeconds.set(0);
                  this.audioPlayer.audioCurrentTime.set('0:00');
                  this.appComponent.audio.nativeElement.play();
                  return; // Don't navigate, just repeat
                } else {
                  // Completed all repeats
                  this.logger.log('Repeat completed, stopping playback');
                  this.audioPlayer.repeat_state.set(0);
                  this.audioPlayer.repeat_played_count.set(0);
                  this.audioPlayer.timer_selected.set('Off');
                  this.appComponent.PauseAudio();
                  this.appComponent.resetAudioState();
                  return; // Don't navigate
                }
              }

              // No repeat - proceed with normal chapter navigation
              this.audioPlayer.audioState.set('NOTSTARTED');
              this.appComponent.audio.nativeElement.currentTime = 0;
              this.audioPlayer.audioid.set('');
              this.audioPlayer.audioCurrentTimeSeconds.set(0);
              this.audioPlayer.audioDuration.set('');
              this.audioPlayer.audioCurrentTime.set('0:00');
              this.voiceOverState = 0;
              this.audioPlayer.chapterPlayed.update((c) => c + 1);

              if (
                this.audioPlayer.timer_selected() !== 'Off' &&
                Number(this.audioPlayer.timer_selected_option()) > 0 &&
                Number(this.audioPlayer.timer_counter_check()) > 0 &&
                this.audioPlayer.chapterPlayed() >=
                  this.audioPlayer.timer_counter_check()
              ) {
                const completedChapters = this.audioPlayer.timer_counter_check();
                this.audioPlayer.navigateToNextVers.set(0);
                this.appComponent.PauseAudio();
                this.appComponent.resetAudioState();
                void Toast.show({
                  text: `Completed ${completedChapters} chapter${completedChapters > 1 ? 's' : ''
                  }`,
                  duration: 'short',
                  position: 'bottom',
                });
              } else {
                this.audioPlayer.navigateToNextVers.set(1);
              }
            }
          };

          this.appComponent.audio.nativeElement.addEventListener(
            'ended',
            this.audioEndedHandler
          );

          this.logger.log(
            'Audio URL prepared and metadata loading initiated:',
            this.audioPlayer.audioid()
          );
        }
      }
    } catch (error) {
      this.logger.error('Database initialization error:', error);
      Toast.show({
        text: 'Error loading data. Please restart the app.',
        duration: 'long',
        position: 'center',
      });
    }

    if (this.authservice.dataLoaded === 0) {
      this.selectedBook = '.';
      this.selectedVersion = '...';
      this.loadData();
    } else {
      this.totalChapters = Number(this.authservice.totalChapters);
      this.totalBooks = Number(this.authservice.totalBooks);
      this.selectedBook = this.authservice.selectedBook;
      this.selectedVersion = this.authservice.selectedVersion;
    }

    this.updateOrientation();

    if (
      !this.audioPlayer.readaloud_selected() ||
      this.audioPlayer.readaloud_selected() === ''
    ) {
      if (ReadPage.isOn(this.authservice.TextHighlightShow))
        this.audioPlayer.readaloud_selected.set('Highlight');
      else this.audioPlayer.readaloud_selected.set('Voice Only');
    }

    this.logger.debug('Settings:', {
      BSIRedLettersShow: this.authservice.BSIRedLettersShow,
      BSINumberShow: this.authservice.BSINumberShow,
      TextHighlightShow: this.authservice.TextHighlightShow,
      defaultBibleId: this.authservice.defaultBibleId,
      audioBibles: this.authservice.audio_bibles,
    });
  }

  /** config table id → authservice field it is loaded into. */
  private static readonly CONFIG_KEYS = new Map<number, string>([
    [1, 'selectedTheme'],
    [4, 'paragraphMode'],
    [6, 'textSize'],
    [8, 'versenumberShow'],
    [9, 'verseNumberSize'],
    [10, 'lineSpacing'],
    [11, 'dailyVerse'],
    [12, 'dailyQuiz'],
    [13, 'dailyQuote'],
    [14, 'verseSpacing'],
    [15, 'lastread_bible'],
    [16, 'lastread_book'],
    [17, 'lastread_chapter'],
    [18, 'lastread_versiontext'],
    [19, 'lastread_versescroll'],
    [20, 'lastread_versenumber'],
    [25, 'BSINumberShow'],
    [26, 'userId'],
    [27, 'userName'],
    [29, 'BSIRedLettersShow'],
    [30, 'CompareShowLabel'],
    [31, 'fullscreenMode'],
    [32, 'TextHighlightShow'],
    [33, 'readSpeed'],
  ]);

  private static readonly LINE_SPACING_TEXT: Record<string, string> = {
    linespacing_1: '1x',
    linespacing_2: '1.5x',
    linespacing_3: '2x',
  };

  // Load config values (ids, URLs) from the SQLite config table
  private async loadConfigFromDatabase(): Promise<void> {
    try {
      const data = await this.database.executeSql('select * from config', []);

      for (let i = 0; i < data.rows.length; i++) {
        const { id, value } = data.rows.item(i);

        // Only on app start: after that the in-memory value is newer
        // than the DB copy (the debounced write may not have landed).
        if (id === 19 && this.authservice.appstartesstae === '1') continue;

        const key = ReadPage.CONFIG_KEYS.get(id);
        if (!key) continue;
        (this.authservice as unknown as Record<string, unknown>)[key] = value;

        if (id === 10) {
          const text = ReadPage.LINE_SPACING_TEXT[value];
          if (text) this.authservice.lineSpacingText = text;
        } else if (id === 33) {
          this.audioPlayer.play_speed.set(value);
        }
      }

      // Set user status if user exists
      if (String(this.authservice.userId ?? '') !== '') {
        this.authservice.userSignedStatus = 1;
        this.authservice.userFirsletter = this.authservice.userName.charAt(0);
      }

      this.logger.debug('Configuration loaded from database');
    } catch (error) {
      this.logger.error('Error loading configuration from database:', error);
    }
  }

  /**
   * Starts voice-over tracking:
   * - the verse highlight follows the audio element's `timeupdate` event
   *   (fires several times a second while playing, never while paused);
   * - a 1 s interval handles the not-playing states and dispatches the
   *   next/previous flags. Those flags are set by the audio panel (even while
   *   paused) and by the `ended` handler, and app.component's 250 ms loop must
   *   run its own reset before we navigate, so they stay polled.
   */
  startProgressVoiceOver() {
    this.stopProgressVoiceOver();

    const audio = this.appComponent.audio?.nativeElement;
    if (audio) {
      this.timeUpdateHandler = () => {
        if (this.audioPlayer.audioState() === 'PLAYING') {
          this.updateVoiceOverHighlight();
        }
      };
      audio.addEventListener('timeupdate', this.timeUpdateHandler);
    }

    this.progressInterval = setInterval(() => {
      this.updateIdleVoiceOverState();
      this.dispatchNavigationFlags();
    }, 1000);
  }

  /** Stops the interval and removes the `timeupdate` listener. */
  private stopProgressVoiceOver() {
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
      this.progressInterval = null;
    }
    if (this.timeUpdateHandler) {
      this.appComponent.audio?.nativeElement?.removeEventListener(
        'timeupdate',
        this.timeUpdateHandler
      );
      this.timeUpdateHandler = null;
    }
  }

  /** Highlights and scrolls to the verse being read (audio is PLAYING). */
  private updateVoiceOverHighlight() {
    this.selectedBook = this.authservice.selectedBook;
    if (this.audioPlayer.readaloud_selected() !== 'Highlight') {
      this.voiceOverState = 0;
      this.isAutoScroll = false;
      return;
    }

    this.isAutoScroll = true;
    this.voiceOverState = 1;
    this.voiceOverLength = this.audioPlayer.audioMaxLength();

    // Don't highlight with timespan data from another chapter
    // (it is cleared and reloaded while navigating).
    if (
      this.audioPlayer.timeSpanBook() !== this.authservice.defaultBookNumber ||
      this.audioPlayer.timeSpanChapter() !== this.authservice.defaultChapterNumber
    ) {
      this.logger.debug(
        'Timespan mismatch: timespan is for',
        this.audioPlayer.timeSpanBook(),
        this.audioPlayer.timeSpanChapter(),
        'but current is',
        this.authservice.defaultBookNumber,
        this.authservice.defaultChapterNumber
      );
      return;
    }

    const currentTimeSpan = this.audioPlayer.timeSpan();
    if (!currentTimeSpan || currentTimeSpan.length === 0) {
      this.logger.debug(
        'TimeSpan data not available for highlighting - Chapter:',
        this.authservice.defaultChapterNumber
      );
      return;
    }

    // Use the audio element's currentTime (seconds), not
    // audioCurrentTimeSeconds, which is scaled for the progress bar.
    const currentAudioTime = this.appComponent.audio.nativeElement.currentTime;
    const span = currentTimeSpan.find(
      (s) => currentAudioTime >= s.start && currentAudioTime < s.end
    );
    const verseNumber = span?.vnumber;
    const verseList = this.authservice.verseList;
    const target =
      span !== undefined
        ? verseList.find((v) => String(v.vnumber) === String(verseNumber))
        : undefined;

    // timeupdate fires several times a second: only touch the list and
    // scroll when the highlighted verse actually changes.
    if (target && target.voiceover === 1) return;

    for (const v of verseList) v.voiceover = 0;
    if (!target) return;

    target.voiceover = 1;
    this.voiceOverReadingVerse = verseNumber;
    setTimeout(() => {
      const element =
        document.getElementById('versenumber' + verseNumber) ??
        document.getElementById('item' + verseNumber);
      element?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest',
      });
    }, 100);
  }

  /** Paused keeps the last highlight; NOTSTARTED clears it. */
  private updateIdleVoiceOverState() {
    const state = this.audioPlayer.audioState();
    if (state === 'PLAYING') return; // handled by timeupdate

    this.isAutoScroll = false;
    if (state === 'NOTSTARTED') {
      for (const v of this.authservice.verseList) v.voiceover = 0;
    }
  }

  /** Acts on the next/previous flags set by the audio panel or the `ended` handler. */
  private dispatchNavigationFlags() {
    // Check if navigation flags are set AND not already navigating
    if (this.audioPlayer.navigateToNextVers() === 1) {
      // Only proceed if not already in progress
      if (this.audioPlayer.navInprogress() === 0) {
        this.appComponent.audio.nativeElement.currentTime = 0;
        this.audioPlayer.audioid.set('');
        this.appComponent.audio.nativeElement.load();
        this.audioPlayer.audioCurrentTimeSeconds.set(0);
        this.audioPlayer.audioDuration.set('');
        this.audioPlayer.audioCurrentTime.set('0:00');
        this.audioPlayer.navigateToNextVers.set(0);
        this.audioPlayer.navInprogress.set(1);
        this.gotoNextVers();
      } else {
        // Already navigating - just reset the flag
        this.audioPlayer.navigateToNextVers.set(0);
      }
    }

    if (this.audioPlayer.navigateToPreviousVers() === 1) {
      // Only proceed if not already in progress
      if (this.audioPlayer.navInprogress() === 0) {
        this.appComponent.audio.nativeElement.currentTime = 0;
        this.audioPlayer.audioid.set('');
        this.appComponent.audio.nativeElement.load();
        this.audioPlayer.audioCurrentTimeSeconds.set(0);
        this.audioPlayer.audioDuration.set('');
        this.audioPlayer.audioCurrentTime.set('0:00');
        this.audioPlayer.navigateToPreviousVers.set(0);
        this.audioPlayer.navInprogress.set(1);
        this.gotoPrevVers();
      } else {
        // Already navigating - just reset the flag
        this.audioPlayer.navigateToPreviousVers.set(0);
      }
    }
  }

  // Update the loadAudioTimespan method to return a promise
  private async loadAudioTimespan(): Promise<void> {
    try {
      this.logger.debug(
        `Loading timespan - Bible: ${this.authservice.defaultBibleId}, Book: ${this.authservice.defaultBookNumber}, Chapter: ${this.authservice.defaultChapterNumber}`
      );

      const response = await fetch(this.buildVoiceoverUrl('json'));

      if (response.ok) {
        const timespanData = await response.json();
        this.audioPlayer.timeSpan.set(timespanData);
        // Store which chapter this timespan is for
        this.audioPlayer.timeSpanChapter.set(
          this.authservice.defaultChapterNumber,
        );
        this.audioPlayer.timeSpanBook.set(this.authservice.defaultBookNumber);
        this.logger.debug(
          'Timespan loaded:',
          this.audioPlayer.timeSpan()?.length || 0,
          'segments'
        );
      } else {
        this.logger.debug(
          'No timespan data available for chapter',
          this.authservice.defaultChapterNumber
        );
        this.audioPlayer.timeSpan.set([]);
        this.audioPlayer.timeSpanChapter.set(null);
        this.audioPlayer.timeSpanBook.set(null);
      }
    } catch (error) {
      this.logger.error(
        'Error loading timespan data for chapter',
        this.authservice.defaultChapterNumber,
        ':',
        error
      );
      this.audioPlayer.timeSpan.set([]);
    }
  }

  // Format seconds as m:ss or h:mm:ss
  convertHMS(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${remainingSeconds
        .toString()
        .padStart(2, '0')}`;
    } else {
      return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
    }
  }

  async loadData() {
    this.appComponent.setFonts();
    this.pageloaded = 'no';
    this.textSizeCSS = 'zoom' + this.authservice.textSize;
    this.authservice.currentPage = 'READ';
    this.authservice.verseList = [];
    this.lastScrollTop = 0;
    this.logger.log('View did enter');
    await this.platform.ready();
    this.orientation = this.authservice.orientation;

    // loadData runs on every page entry; subscribe only once.
    if (!this.orientationSubscribed) {
      this.orientationSubscribed = true;
      this.screenorientation
        .onChange()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
          this.logger.log('Orientation changed to ' + this.screenorientation.type);
          if (this.updateOrientation(true)) this.minimizeScreen();
        });
    }

    try {
      await this.openDatabase();
    } catch (error) {
      this.logger.error('Database open error in loadData:', error);
      return;
    }
    this.showNextNav = 'showfull';
    this.showPrevNav = 'showopacity';
    if (this.authservice.appstartesstae === '0') {
      if (this.authservice.lastread_bible !== '') {
        this.authservice.defaultBibleId = this.authservice.lastread_bible;
        this.authservice.defaultChapterNumber = this.authservice.lastread_chapter;
        this.authservice.defaultBookNumber = this.authservice.lastread_book;
        this.authservice.defaultBibleVersionText =
          this.authservice.lastread_versiontext;
      }
    }
    this.currentChapter = Number(this.authservice.defaultChapterNumber);
    this.currentBook = Number(this.authservice.defaultBookNumber);
    this.selectedVersion = this.authservice.defaultBibleVersionText;
    this.authservice.selectedVersion = this.authservice.defaultBibleVersionText;
    // Wait for totalChapters and totalBooks to be set before loading verses
    await this.setTotalChapters();
    await this.setTotalBooks();
    this.getVers();
  }

  /**
   * Opens viviliam.db once and reuses the connection on later page entries
   * (ionViewDidEnter and loadData both need it).
   */
  private async openDatabase(): Promise<DatabaseConnection> {
    if (!this.database) {
      this.database = await this.databaseService.create({
        name: 'viviliam.db',
        location: 'default',
      });
      this.logger.log('DB opened');
    }
    return this.database;
  }

  async getVers() {
    this.logger.log(
      'paragraph mode from getverse' + this.authservice.paragraphMode
    );

    // Store the current highlight preference at the beginning
    const currentHighlightSetting = this.audioPlayer.readaloud_selected();

    this.isBookLoaded = 0;
    this.selection = false;
    this.authservice.selection = false;
    this.authservice.verseList = [];
    // Bible 5 uses its own book-name table.
    const booksTable =
      Number(this.authservice.defaultBibleId) === 5 ? 'books_etb' : 'books';
    const isChapterMode =
      this.authservice.readMode.toUpperCase() === 'CHAPTER';

    let versQry =
      "SELECT a.*, ifnull(notes,'') notestext, c.language selectedlanguage, case c.language when 'Tamil' then fullname_tamil else fullname_english end bookname, case c.language when 'Tamil' then fullname_tamil else fullname_english end fullbookname FROM vers a, " +
      booksTable +
      ' b, bibles c where a.bibleid = c.id and a.booknumber = b.bnumber and a.bibleid = ? and a.booknumber = ? and a.cnumber = ?';
    const params: SqlParam[] = [
      Number(this.authservice.defaultBibleId),
      Number(this.authservice.defaultBookNumber),
      Number(this.authservice.defaultChapterNumber),
    ];
    if (!isChapterMode) {
      versQry += ' and a.vnumber = ?';
      params.push(Number(this.authservice.defaultVersNumber));
    }
    versQry += ' order by booknumber, cnumber, vnumber';

    this.logger.log(versQry, params);

    try {
      const data = await this.database.executeSql(versQry, params);

      if (data.rows.length === 0) {
        this.logger.error('===== NO VERSE DATA FOUND =====');
        this.logger.error('Bible ID:', this.authservice.defaultBibleId);
        this.logger.error('Book Number:', this.authservice.defaultBookNumber);
        this.logger.error('Chapter Number:', this.authservice.defaultChapterNumber);
        this.logger.error('Verse Number:', this.authservice.defaultVersNumber);
        this.logger.error('Read Mode:', this.authservice.readMode);
        this.logger.error('Query executed:', versQry);
        this.logger.error('================================');
        // Don't call gotoNextVers recursively - it causes chain navigation
        // Just show an error and stop
        this.authservice.showAlert(
          '',
          '',
          'Chapter data not available. Book: ' +
            this.authservice.defaultBookNumber +
            ', Chapter: ' +
            this.authservice.defaultChapterNumber
        );
        return;
      }

      this.selectedBook =
        data.rows.item(0).bookname + ' ' + data.rows.item(0).cnumber;
      this.authservice.selectedBook =
        data.rows.item(0).bookname + ' ' + data.rows.item(0).cnumber;
      this.authservice.defaultBookText = data.rows.item(0).fullbookname;
      this.authservice.selected_language_for_bookselector_read =
        data.rows.item(0).selectedlanguage;

      this.versData = '';
      this.authservice.defaultBibleId = data.rows.item(0).bibleid;
      this.authservice.defaultBibleLanguage =
        data.rows.item(0).selectedlanguage;
      let verseParagraph = '';

      // Process verses...
      for (let i = 0; i < data.rows.length; i++) {
        this.versData = '';

        if (this.authservice.defaultBibleLanguage === 'Tamil') {
          this.titlefont = 'font14';
          this.font = 'font16';
          this.booktitlefont = 'font11';
          this.authservice.globalfont = this.authservice.fontFamilyTamil;
        } else {
          this.titlefont = 'font16';
          this.font = 'font18';
          this.booktitlefont = 'font13';
          this.authservice.globalfont = this.authservice.fontFamilyEnglish;
        }

        let versetext = data.rows.item(i).vers;
        let vnumber = data.rows.item(i).vnumber;

        versetext = this.formatVerseText(versetext);

        if (Number(this.authservice.paragraphMode) === 0) {
          this.verseSpacing = this.authservice.verseSpacing;
          this.verseNumberSize = this.authservice.verseNumberSize;
          this.paragraphModeClass = 'normal';
          if (String(data.rows.item(i).vnumber) === '0') {
            this.versData +=
              "<p class='vers  showtitle " +
              this.titlefont +
              ' ' +
              ' ' +
              "' id='" +
              data.rows.item(i).vnumber +
              "'>" +
              versetext +
              '</p>';
          } else if (vnumber.toString().indexOf('.') !== -1) {
            this.versData +=
              "<span class='vers  showthebrew " +
              this.font +
              "' id='" +
              data.rows.item(i).vnumber +
              "'>" +
              versetext +
              '</span>';
            data.rows.item(i).vnumber = '0';
          } else {
            this.versData += '<span>' + versetext + '</span>';
          }
          this.authservice.verseList.push({
            index: i,
            vid: data.rows.item(i).vid,
            verseData: this.versData,
            verse: data.rows.item(i).vers,
            bookname: data.rows.item(i).bookname,
            vnumber: data.rows.item(i).vnumber,
            isSelected: false,
            textHighlight: data.rows.item(i).textHighlight,
            bookMark: data.rows.item(i).bookMark,
            notes: data.rows.item(i).notestext,
            voiceover: 0,
          });
          this.isBookLoaded = 1;
        } else {
          this.verseSpacing = '';
          this.verseNumberSize = '';
          this.paragraphModeClass = 'paragraph';
          if (String(data.rows.item(i).vnumber) === '0') {
            verseParagraph +=
              "<span class='versParagraph  showtitle " +
              this.titlefont +
              ' ' +
              ' ' +
              "' id='" +
              data.rows.item(i).vnumber +
              "'>" +
              versetext +
              '&nbsp;&nbsp;</span>';
          } else if (vnumber.toString().indexOf('.') !== -1) {
            verseParagraph +=
              "<span class='versParagraph  showthebrew " +
              this.font +
              "' id='" +
              data.rows.item(i).vnumber +
              "'>" +
              versetext +
              '&nbsp;&nbsp;</span>';
            vnumber = '';
          } else {
            if (ReadPage.isOn(this.authservice.versenumberShow))
              verseParagraph +=
                "<span class='versParagraph " +
                this.authservice.lineSpacing +
                ' ' +
                this.font +
                ' ' +
                ' ' +
                ' vers_' +
                (i + 1) +
                "' id='" +
                data.rows.item(i).vnumber +
                "'><span class='versno " +
                this.authservice.verseNumberSize +
                " '>" +
                data.rows.item(i).vnumber +
                '</span>' +
                versetext +
                '&nbsp;&nbsp;</span>';
            else
              verseParagraph +=
                "<span class='versParagraph " +
                this.authservice.lineSpacing +
                ' ' +
                this.font +
                ' ' +
                ' ' +
                ' vers_' +
                (i + 1) +
                "' id='" +
                data.rows.item(i).vnumber +
                "'>" +
                versetext +
                '&nbsp;&nbsp;</span>';
          }
          if (i === data.rows.length - 1)
            this.authservice.verseList.push({
              index: i,
              vid: data.rows.item(i).vid,
              verseData: verseParagraph,
              verse: '',
              bookname: data.rows.item(i).bookname,
              vnumber: '',
              isSelected: false,
              textHighlight: data.rows.item(i).textHighlight,
              bookMark: data.rows.item(i).bookMark,
              notes: data.rows.item(i).notestext,
            });
          this.isBookLoaded = 1;
        }
      }

      this.readMode = this.authservice.readMode;
      if (this.authservice.readMode.toUpperCase() === 'CHAPTER') {
        this.hideIfVerseMode = 'hideVerseNav';
      } else {
        this.hideIfVerseMode = 'showVerseNav';
      }

      this.logger.log('Set vers in' + this.currentChapter);
      // Only sync currentChapter if not navigating (to prevent race conditions)
      // During navigation, currentChapter is already correctly set by navigation functions
      if (!this.isNavigated) {
        this.currentChapter = Number(this.authservice.defaultChapterNumber);
      }
      this.currentBook = Number(this.authservice.defaultBookNumber);

      if (this.currentChapter === 1 && this.currentBook === 1)
        this.showPrevNav = 'showopacity';
      else this.showPrevNav = 'showfull';

      if (
        this.currentChapter === this.totalChapters &&
        this.currentBook === (this.lastBookNumber ?? this.totalBooks)
      )
        this.showNextNav = 'showopacity';
      else this.showNextNav = 'showfull';

      // Update last read
      this.audioPlayer.navInprogress.set(0);
      // Reset isNavigated after a short delay to allow current navigation to complete
      // but prepare for next navigation to sync currentChapter properly
      setTimeout(() => {
        this.isNavigated = false;
      }, 100);
      this.logger.log('Navigation completed');
      this.authservice.lastread_bible = this.authservice.defaultBibleId;
      this.authservice.lastread_book = this.authservice.defaultBookNumber;
      this.authservice.lastread_chapter = this.authservice.defaultChapterNumber;
      this.authservice.lastread_versiontext =
        this.authservice.defaultBibleVersionText;

      // Update database (one parameterised transaction)
      try {
        await this.writeConfigValues([
          [15, this.authservice.lastread_bible],
          [16, this.authservice.lastread_book],
          [17, this.authservice.lastread_chapter],
          [18, this.authservice.lastread_versiontext],
        ]);
      } catch (e) {
        this.logger.error('Error saving last-read position:', JSON.stringify(e));
      }

      // Load timespan data immediately after verses are loaded
      if (this.is_audio_available === 1 && this.online) {
        await this.loadAudioTimespan();
      }

      // Restore highlight preference after all processing
      if (currentHighlightSetting) {
        this.audioPlayer.readaloud_selected.set(currentHighlightSetting);
        this.logger.log('Highlight setting restored to:', currentHighlightSetting);
      }

      // Handle audio restart if needed
      if (this.audioPlayer.isAudioPlaying() === 1) {
        this.logger.log('Restarting audio for new chapter');
        this.audioPlayer.audioState.set('NOTSTARTED');
        this.appComponent.audio.nativeElement.currentTime = 0;
        this.audioPlayer.audioid.set('');
        this.appComponent.StartAudio(1);
      }

      // Call scrollTo after everything is loaded
      this.scrollTo();
    } catch (error) {
      this.logger.error('Error in getVers:', error);
    }

    this.authservice.dataLoaded = 1;
  }
  /** Converts the markers in stored verse text to HTML. */
  formatVerseText(versetext: string): string {
    const bibleId = Number(this.authservice.defaultBibleId);
    // BSI (bible 3) red letters: ṟ…Ṟ become a red span when enabled, otherwise they are stripped.
    // Settings arrive as strings, numbers or booleans, so they are normalized first.
    const redLetters = bibleId === 3 && ReadPage.isOn(this.authservice.BSIRedLettersShow);

    versetext = versetext
      .replace(/ṟ/g, redLetters ? '<span class=showred>' : '')
      .replace(/Ṟ/g, redLetters ? '</span>' : '');

    if (bibleId === 2) {
      // [ … ] is italic text
      versetext = versetext
        .replace(/\[/g, '<span class=' + this.authservice.globalfont + 'Italic Italic>')
        .replace(/\]/g, '</span>');
    } else if (bibleId === 3) {
      // [ … ] stays visible but grey, or is hidden
      const cls = ReadPage.isOn(this.authservice.BSINumberShow) ? 'textgrey' : 'textgrey-hide';
      versetext = versetext
        .replace(/\[/g, '<span class=' + cls + '>[')
        .replace(/\]/g, ']</span>');
    }

    return versetext
      .replace(/[*␢§⒫⒯]/g, '')
      .replace(/ḇ/g, "<span class='boldtext'>")
      .replace(/Ḇ/g, '</span>');
  }
  loadPrevVerse() {
    if (
      this.showBottomNav !== 'opacityhide' &&
      this.audioPlayer.audio_panel() !== 'audio-panel-show'
    ) {
      if (this.authservice.defaultVersNumber > 1) {
        this.authservice.defaultVersNumber--;
        this.getVers();
        this.prevflag = 'enabled';
      } else {
        this.gotoPrevVers();
        this.prevflag = 'disabled';
      }
    }
  }
  loadNextVerse() {
    if (
      this.showBottomNav !== 'opacityhide' &&
      this.audioPlayer.audio_panel() !== 'audio-panel-show'
    ) {
      this.authservice.defaultVersNumber++;
      this.getVers();
    }
  }
  loadChapter() {
    this.authservice.dataLoaded = 0;
    this.authservice.dataLoadedCompare = 0;
    this.authservice.readMode = 'CHAPTER';
    this.maximize_screen = 0;
    this.getVers();
  }
  public selectItem(index: number, isSelected: boolean) {
    if (
      this.authservice.verseList[index].vnumber > 0 &&
      this.authservice.verseList[index].vnumber.toString().indexOf('.') === -1
    ) {
      if (Number(this.authservice.paragraphMode) === 0) {
        this.authservice.verseList[index].isSelected = !isSelected;
        const selectedVerses = this.authservice.verseList.filter(
          (v) => v.isSelected
        );
        this.selection = selectedVerses.length > 0;
        this.authservice.selection = this.selection;

        // Show colorshowN for each highlight colour used by a selected verse
        const usedColors = new Set(selectedVerses.map((v) => v.textHighlight));
        for (let n = 1; n <= 10; n++) {
          (this.appComponent as unknown as Record<string, string>)['colorshow' + n] = usedColors.has(
            'color' + n
          )
            ? 'show'
            : 'hide';
        }
        if (this.authservice.selection) {

          this.appComponent.drawer = 'drawershow';
          this.appComponent.read_popovermenu = 'read-popovermenu-hide';
          this.appComponent.drawer_fonts = 'drawer-font-hide';
          this.appComponent.drawer_read = 'drawer-read-hide';
          this.appComponent.hideAudioPanel();
        } else {
          this.showBottomNav = 'opacityshow';
          this.appComponent.drawer = 'drawerhide';
        }
        if (selectedVerses.length === 1) {
          this.appComponent.drawermenu_options_enabledstate =
            'enabled-drawermenu';
        } else {
          this.appComponent.drawermenu_options_enabledstate =
            'disabled-drawermenu';
        }
      }
    }
  }

  private recordScrollPosition(scrollTop: number): void {
    this.authservice.scrollmode = 'POSITION';
    this.authservice.lastread_versescroll = String(scrollTop);

    // Scroll fires many times a second; write only once scrolling settles.
    if (this.scrollSaveTimer) {
      clearTimeout(this.scrollSaveTimer);
    }
    this.scrollSaveTimer = setTimeout(() => {
      this.scrollSaveTimer = null;
      this.database
        ?.executeSql('update config set value = ? where id = 19', [
          String(scrollTop),
        ])
        .catch((e) =>
          this.logger.error('Last read scroll update error:', JSON.stringify(e))
        );
    }, 400);
  }

  /**
   * Restores the saved scroll offset. The verse list may not be rendered yet
   * when this runs, and scrolling before it is tall enough clamps to 0, so
   * wait (up to ~2 s) until the content can reach the target offset.
   */
  private async restoreScrollPosition(): Promise<void> {
    const target = parseFloat(this.authservice.lastread_versescroll) || 0;
    try {
      const scrollEl = await this.content.getScrollElement();
      const deadline = Date.now() + 2000;
      while (
        target > 0 &&
        scrollEl.scrollHeight < target + scrollEl.clientHeight &&
        Date.now() < deadline
      ) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      this.suppressHeaderToggleUntil = Date.now() + 500;
      await this.content.scrollToPoint(0, target, 0);
    } catch (e) {
      this.logger.error('Restore scroll position error:', e);
    } finally {
      this.authservice.appstartesstae = '1';
      setTimeout(() => {
        this.isAutoScroll = false;
      }, 350);
    }
  }

  scrollTo() {
    this.isAutoScroll = true;
    this.suppressHeaderToggleUntil = Date.now() + 1500;
    this.logger.log('Scroll set ' + this.authservice.defaultVersNumber);
    if (this.authservice.scrollmode === 'POSITION') {
      this.restoreScrollPosition();
    } else {
      setTimeout(() => {
        let b = document.getElementById(
          'item' + this.authservice.defaultVersNumber
        );

        if (b) b.scrollIntoView({ behavior: 'auto', block: 'start' });

        setTimeout(() => {
          this.isAutoScroll = false;
        }, 350);
      }, 100);
    }
  }
  /**
   * Refreshes totalChapters for the current book.
   * With gotoLast, also moves the reading position to verse 1 of the book's last chapter.
   */
  async setTotalChapters(gotoLast = false): Promise<void> {
    try {
      const data = await this.database.executeSql(
        'SELECT max(cnumber) totalchapters FROM vers where bibleid =? and booknumber=? ',
        [this.authservice.defaultBibleId, this.authservice.defaultBookNumber]
      );
      this.totalChapters = Number(data.rows.item(0).totalchapters);
      this.authservice.totalChapters = this.totalChapters;
      if (gotoLast) {
        this.authservice.defaultVersNumber = 1;
        this.authservice.defaultChapterNumber = this.totalChapters;
        this.currentChapter = this.totalChapters;
      }
      this.logger.log(
        'Total chapters updated for book',
        this.authservice.defaultBookNumber,
        ':',
        this.totalChapters,
        gotoLast ? '- navigating to last chapter' : ''
      );
    } catch (e) {
      this.logger.error('Error in setTotalChapters: ' + JSON.stringify(e));
    }
  }
  async setTotalBooks(): Promise<void> {
    try {
      const data = await this.database.executeSql(
        'SELECT distinct booknumber  FROM vers where bibleid =?',
        [this.authservice.defaultBibleId]
      );
      this.totalBooks = data.rows.length;
      this.authservice.totalBooks = data.rows.length;

      const last = await this.database.executeSql(
        'SELECT MAX(booknumber) lastbook FROM vers where bibleid =?',
        [this.authservice.defaultBibleId]
      );
      this.lastBookNumber = last.rows.item(0)?.lastbook ?? null;
      this.logger.log('Total books updated:', this.totalBooks, 'last book:', this.lastBookNumber);
    } catch (e) {
      this.logger.error('Error in setTotalBooks: ' + JSON.stringify(e));
    }
  }

  async getNextBookNumber(): Promise<number | null> {
    try {
      const data = await this.database.executeSql(
        'SELECT MIN(booknumber) as nextbook FROM vers WHERE bibleid = ? AND booknumber > ?',
        [this.authservice.defaultBibleId, this.authservice.defaultBookNumber]
      );
      if (data.rows.length > 0 && data.rows.item(0).nextbook) {
        const nextBook = data.rows.item(0).nextbook;
        this.logger.debug('Next book number:', nextBook);
        return nextBook;
      }
      this.logger.debug('No next book found - end of bible');
      return null;
    } catch (e) {
      this.logger.error('✗ Error in getNextBookNumber:', JSON.stringify(e));
      return null;
    }
  }

  async getPreviousBookNumber(): Promise<number | null> {
    try {
      const data = await this.database.executeSql(
        'SELECT MAX(booknumber) as prevbook FROM vers WHERE bibleid = ? AND booknumber < ?',
        [this.authservice.defaultBibleId, this.authservice.defaultBookNumber]
      );
      if (data.rows.length > 0 && data.rows.item(0).prevbook) {
        const prevBook = data.rows.item(0).prevbook;
        this.logger.log('Previous book number:', prevBook);
        return prevBook;
      }
      this.logger.log('No previous book found - beginning of bible');
      return null;
    } catch (e) {
      this.logger.error('Error in getPreviousBookNumber: ' + JSON.stringify(e));
      return null;
    }
  }

  /** Voice-over file (mp3 audio or json verse timings) for the current chapter. */
  private buildVoiceoverUrl(ext: 'mp3' | 'json' = 'mp3'): string {
    const {
      defaultBibleId,
      defaultBibleVersionText,
      defaultBookNumber,
      defaultChapterNumber,
    } = this.authservice;
    return `https://api.viviliam.com/assets/voiceover/${defaultBibleId}_${defaultBibleVersionText}/${defaultBibleId}_${defaultBookNumber}_${defaultChapterNumber}.${ext}`;
  }

  /**
   * Shared start of next/previous navigation. Returns the highlight setting to
   * restore afterwards, or null when navigation is not allowed right now.
   */
  private beginNavigation(): { highlight: string } | null {
    const allowed =
      (this.showBottomNav !== 'opacityhide' &&
        this.audioPlayer.audio_panel() !== 'audio-panel-show') ||
      this.audioPlayer.audio_panel() === 'audio-panel-show';
    if (!allowed) return null;

    this.show_notes_pop = false;
    this.isNavigated = true;
    this.audioPlayer.navInprogress.set(1);

    // Store the current highlight preference before navigation
    const highlight = this.audioPlayer.readaloud_selected();

    // Stop voice-over tracking during navigation
    this.stopProgressVoiceOver();

    if (this.audioPlayer.isAudioPlaying() === 0) this.appComponent.stopAudio();

    // Sync currentChapter and currentBook with authservice values first,
    // so we work from the actual current position
    this.currentChapter = Number(this.authservice.defaultChapterNumber);
    this.currentBook = Number(this.authservice.defaultBookNumber);
    this.logger.log(
      'Navigation start - Bible:',
      this.authservice.defaultBibleId,
      this.authservice.defaultBibleVersionText,
      'Book:',
      this.currentBook,
      'Chapter:',
      this.currentChapter,
      'isAudioPlaying:',
      this.audioPlayer.isAudioPlaying()
    );
    return { highlight };
  }

  /** Used when there is nowhere to navigate: undo beginNavigation's side effects. */
  private cancelNavigation(message: string): void {
    this.audioPlayer.navInprogress.set(0);
    this.startProgressVoiceOver();
    this.authservice.showAlert('', '', message);
  }

  /**
   * Moves to verse 1 of the given chapter ('last' = the book's last chapter),
   * switches the voice-over audio to it and reloads the verses.
   */
  private async navigateToChapter(
    book: number,
    chapter: number | 'last',
    highlight: string
  ): Promise<void> {
    const bookChanged = book !== Number(this.authservice.defaultBookNumber);
    this.currentBook = book;
    this.authservice.defaultBookNumber = book;
    this.authservice.defaultVersNumber = 1;

    if (chapter === 'last') {
      await this.setTotalChapters(true);
    } else {
      this.currentChapter = chapter;
      this.authservice.defaultChapterNumber = chapter;
      if (bookChanged) await this.setTotalChapters();
    }

    this.authservice.scrollmode = 'NEW';
    this.appComponent.hidedrawermenu();

    // Stop audio and update source BEFORE loading verses
    const wasPlaying = this.audioPlayer.isAudioPlaying() === 1;
    if (wasPlaying) this.appComponent.audio.nativeElement.pause();

    // Clear old timespan data immediately to prevent wrong verse highlighting
    this.audioPlayer.timeSpan.set([]);
    this.audioPlayer.timeSpanBook.set(null);
    this.audioPlayer.timeSpanChapter.set(null);

    const newAudioUrl = this.buildVoiceoverUrl();
    this.logger.log('Navigating to', book, this.authservice.defaultChapterNumber, newAudioUrl);
    this.audioPlayer.audioid.set(newAudioUrl);
    this.appComponent.audio.nativeElement.src = newAudioUrl;
    this.appComponent.audio.nativeElement.load();
    this.appComponent.audio.nativeElement.currentTime = 0;
    this.audioPlayer.audioCurrentTimeSeconds.set(0);
    this.audioPlayer.audioCurrentTime.set('0:00');
    this.audioPlayer.audioState.set('NOTSTARTED');

    // Load the verses only now, so getVers sees the new chapter and audio URL.
    // getVers also sets showPrevNav/showNextNav.
    await this.getVers();

    if (wasPlaying) {
      setTimeout(() => {
        this.appComponent.StartAudio(1);
        setTimeout(() => {
          this.appComponent.ContinuePayAudio();
        }, 600);
      }, 300);
    } else {
      // Just initialize audio source without playing
      this.appComponent.StartAudio(1);
    }

    // Restore the highlight preference after navigation
    this.audioPlayer.readaloud_selected.set(highlight);
    this.audioPlayer.navInprogress.set(0);

    // Restart the progress interval after a delay to ensure everything is loaded
    setTimeout(() => {
      this.startProgressVoiceOver();
    }, 1000);
  }

  async gotoNextVers() {
    const nav = this.beginNavigation();
    if (!nav) return;

    // Always refresh totalChapters so stale data can't cause wrong navigation
    await this.setTotalChapters();

    if (this.currentChapter < this.totalChapters) {
      await this.navigateToChapter(
        this.currentBook,
        this.currentChapter + 1,
        nav.highlight
      );
      return;
    }

    const nextBookNumber = await this.getNextBookNumber();
    if (nextBookNumber !== null) {
      await this.navigateToChapter(nextBookNumber, 1, nav.highlight);
    } else {
      this.cancelNavigation('End of bible');
    }
  }

  async gotoPrevVers() {
    const nav = this.beginNavigation();
    if (!nav) return;

    if (this.currentChapter > 1) {
      await this.navigateToChapter(
        this.currentBook,
        this.currentChapter - 1,
        nav.highlight
      );
      return;
    }

    const prevBookNumber = await this.getPreviousBookNumber();
    if (prevBookNumber !== null) {
      await this.navigateToChapter(prevBookNumber, 'last', nav.highlight);
    } else {
      this.cancelNavigation('Begining of the Bible');
    }
  }

  public handleScroll(event): void {
    const isRestoringScroll =
      this.isAutoScroll || Date.now() < this.suppressHeaderToggleUntil;

    // Record every user scroll (including back to the very top), but never
    // the scroll events produced while we restore the saved position.
    if (!isRestoringScroll) {
      this.recordScrollPosition(event.detail.scrollTop);
    }

    if (isRestoringScroll || event.detail.scrollTop <= 2) {
      this.setChromeVisible(true);
      this.showBottomNav = 'opacityshow';
      this.lastScrollTop = event.detail.scrollTop;
      return;
    }

    this.pageloaded = 'yes';

    if (this.maximize_screen === 0) {
      if (this.voiceOverState === 0)
        this.showBottomNav =
          this.lastScrollTop > event.detail.scrollTop
            ? 'opacityshow'
            : 'opacityhide';
      else this.showBottomNav = 'opacityshow';
    }

    // Enhanced fix for header white space issue
    if (
      this.maximize_screen === 0 &&
      ReadPage.isOn(this.authservice.fullscreenMode) &&
      !this.isAutoScroll
    ) {
      // Scrolling down hides the header and tab bar; scrolling up shows them
      const visible = this.lastScrollTop >= event.detail.scrollTop;
      this.setChromeVisible(visible, { transition: 'top 0.3s ease-out' });
      this.showBottomNav = visible ? 'opacityshow' : 'opacityhide';
    } else if (this.maximize_screen === 0) {
      this.setChromeVisible(true);
      this.showBottomNav = 'opacityshow';
    }

    this.lastScrollTop = event.detail.scrollTop;
  }
  showhidePopoverMenu() {
    if (this.appComponent.read_popovermenu === 'read-popovermenu-hide')
      this.appComponent.read_popovermenu = 'read-popovermenu-show';
    else this.appComponent.read_popovermenu = 'read-popovermenu-hide';
    this.appComponent.hideAudioPanel();
  }
  async showNotes(vid: number | string, vnumber?: unknown) {
    try {
      const data = await this.database.executeSql(
        'select * from vers where vid = ?',
        [Number(vid)]
      );
      if (data.rows.length > 0) {
        this.selected_verse_notes_id = vid;
        this.selected_verse_notes = data.rows.item(0).notes;
        this.show_notes_pop = true;
      }
    } catch (e) {
      this.logger.error('Error loading notes:', JSON.stringify(e));
    }
  }
  hideNotesPop() {
    this.show_notes_pop = false;
  }
  showNotesEdit() {
    this.authservice.pageMode = 'edit';
    this.authservice.selectedVID = this.selected_verse_notes_id;

    this.router.navigateByUrl('/addnotes');
    this.show_notes_pop = false;
  }
  pauseReadAloud() {
    this.logger.log('Pausing audio playback');

    if (this.appComponent.audio && this.appComponent.audio.nativeElement) {
      this.appComponent.audio.nativeElement.pause();
      // 'PAUSE' (not 'PAUSED') so the app's audio panel shows its play
      // button and ContinuePayAudio() resumes from the current position.
      this.audioPlayer.audioState.set('PAUSE');
    }

    this.audioFocusService.releaseFocus('read');
  }

  private stopReadAudioPlayback(): void {
    this.pauseReadAloud();
    this.appComponent.closeAudio();
    this.appComponent.hideAudioPanel();
  }
  showAudioPanel() {
    this.online = this.network.isConnected;

    if (this.online) {
      this.audioFocusService.requestFocus('read');
      this.audioPlayer.audio_panel.set('audio-panel-show');

      // Only initialize audio if it's truly not started
      if (this.audioPlayer.audioState() === 'NOTSTARTED') {
        try {
          // Simple audio initialization without complex event listeners
          this.appComponent.StartAudio(1);
          this.logger.log('Audio initialization started');
        } catch (err) {
          this.logger.error('Error starting audio:', err);
          Toast.show({
            text: 'Error loading audio. Please try again.',
            duration: 'short',
            position: 'bottom',
          });
        }
      }
    } else {
      this.authservice.showAlert('', '', this.authservice.noNetWorkMessage);
    }
  }
  maximizeScreen() {
    this.maximize_screen = 1;
    this.setChromeVisible(false);
    this.showBottomNav = 'opacityhide';
  }
  minimizeScreen() {
    this.maximize_screen = 0;
    this.setChromeVisible(true);
    this.showBottomNav = 'opacityshow';
  }

  // Return to previous reading position from search result
  returnToReading() {
    this.authservice.restoreReadingState();
    this.getVers(); // Reload the content with the restored state
  }

  ionViewWillLeave() {
    this.audioFocusService.releaseFocus('read');

    // Stop voice-over tracking when leaving the page
    this.stopProgressVoiceOver();

    // The pending debounced scroll write would be dropped by ngOnDestroy;
    // saveCurrentState below writes the latest position instead.
    if (this.scrollSaveTimer) {
      clearTimeout(this.scrollSaveTimer);
      this.scrollSaveTimer = null;
    }

    // Save current reading state when leaving the page
    this.saveCurrentState();

    // Release wake lock when leaving the page
    this.appComponent.wakeLockService
      .allowSleepAgain()
      .catch((err) => this.logger.error('Error releasing wake lock:', err));
  }

  saveCurrentState() {
    // Save the current reading position to DatabaseService
    if (this.database) {
      // config id -> value to save
      this.logger.log('Saving reading state before app close/pause');

      // One transaction: all six values are saved together or not at all.
      this.writeConfigValues([
        [15, this.authservice.defaultBibleId],
        [16, this.authservice.defaultBookNumber],
        [17, this.authservice.defaultChapterNumber],
        [18, this.authservice.defaultBibleVersionText],
        [19, this.authservice.lastread_versescroll],
        [20, this.authservice.defaultVersNumber],
      ])
        .then(() => this.logger.log('Reading state successfully saved'))
        .catch((e) =>
          this.logger.error('Error saving reading state:', JSON.stringify(e))
        );
    }
  }

  /** Writes config rows (id -> value) in one parameterised transaction. */
  private async writeConfigValues(values: [number, unknown][]): Promise<void> {
    if (!this.database) return;
    const set = values.map(([id, value]) => ({
      statement: 'update config set value = ? where id = ?',
      values: [String(value), id],
    }));
    await this.database.connection.executeSet(set, true);
  }
}

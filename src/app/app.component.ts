import {
  DatabaseService,
  DatabaseConnection,
} from 'src/app/services/database.service';
import { AuthserviceProvider } from '../providers/authservice/authservice';
import {
  IonApp,
  IonContent,
  IonIcon,
  IonItem,
  IonMenu,
  IonRadio,
  IonRadioGroup,
  IonRange,
  IonRouterOutlet,
  IonSelect,
  IonSelectOption,
  NavController,
  Platform,
} from '@ionic/angular/standalone';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { ShareService } from './providers/share.service';
import { Toast } from '@capacitor/toast';
import { addIcons } from 'ionicons';
import {
  bookOutline,
  bookmarkOutline,
  bookmarksOutline,
  brushOutline,
  caretForwardCircleOutline,
  copyOutline,
  createOutline,
  pauseCircleOutline,
  playSkipBackOutline,
  playSkipForwardOutline,
  readerOutline,
  shareOutline,
  syncOutline,
  timeOutline,
  timerOutline,
  volumeHighOutline,
  volumeMuteOutline,
} from 'ionicons/icons';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  ViewChild,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonLoaderService } from '../app/ion-loader.service';
import { WakeLockService } from './services/wake-lock.service';
import { App } from '@capacitor/app';
import { Clipboard } from '@capacitor/clipboard';
import { ThemeService } from './services/theme.service';
import { AudioFocusService } from './services/audio-focus.service';
import { AudioPlayerService } from './services/audio-player.service';

interface Book {
  bnumber: number;
  fullname_tamil: string;
  shortname_tamil: string;
  fullname_english: string;
  shortname_english: string;
}

const BIBLE_LIST: ReadonlyArray<{ id: number; title: string; language: string }> = [
  { id: 3, language: 'Tamil', title: 'BSI' },
  { id: 4, language: 'Tamil', title: 'ERV' },
  { id: 5, language: 'Tamil', title: 'ETB' },
  { id: 2, language: 'English', title: 'KJV' },
  { id: 1, language: 'English', title: 'WEB' },
];

const CATEGORY_LIST_TAMIL: ReadonlyArray<{ id: number; title: string }> = [
  { id: 1, title: 'முழு வேதாகமம்' },
  { id: 4, title: 'பழைய ஏற்பாடு' },
  { id: 3, title: 'புதிய ஏற்பாடு' },
  { id: 2, title: 'புத்தகங்கள்' },
];

const CATEGORY_LIST_ENGLISH: ReadonlyArray<{ id: number; title: string }> = [
  { id: 1, title: 'Whole Bible' },
  { id: 4, title: 'Old Testament' },
  { id: 3, title: 'New Testament' },
  { id: 2, title: 'Selected Books' },
];

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    IonApp,
    IonContent,
    IonIcon,
    IonItem,
    IonMenu,
    IonRadio,
    IonRadioGroup,
    IonRange,
    IonRouterOutlet,
    IonSelect,
    IonSelectOption,
  ],
})
export class AppComponent implements AfterViewInit, OnDestroy {
  // Injected at startup so the theme follows the system from the first frame.
  private themeService = inject(ThemeService);
  wakeLockService = inject(WakeLockService);
  ionLoaderService = inject(IonLoaderService);
  socialSharing = inject(ShareService);
  router = inject(Router);
  authservice = inject(AuthserviceProvider);
  platform = inject(Platform);
  databaseService = inject(DatabaseService);
  navctrl = inject(NavController);
  private audioFocusService = inject(AudioFocusService);
  audioPlayer = inject(AudioPlayerService);

  @ViewChild('mySelect') selectRef: IonSelect;
  @ViewChild('audio') audio;
  public fromid: any = '2';
  public toid: any = '3';
  public database: DatabaseConnection;
  private dbReady?: Promise<DatabaseConnection>;

  private lastReadingPositionRetryCount = 0;
  private readonly lastReadingPositionRetryLimit = 10;

  public bibleList: Array<{ id: number; title: string; language: string }> = [];
  public categoryList: Array<{ id: number; title: string }> = [];
  public books: Book[] = [];
  public booksNonEtb: Book[] = [];
  public booksEtb: Book[] = [];
  public booksFrom: Book[] = [];
  public booksTo: Book[] = [];
  public booksOldTestament: Book[] = [];
  public booksNewTestament: Book[] = [];
  public booksOldTestamentNonEtb: Book[] = [];
  public booksNewTestamentNonEtb: Book[] = [];
  public booksOldTestamentEtb: Book[] = [];
  public booksNewTestamentEtb: Book[] = [];

  public paragraphToggle: any = false;
  public drawermenu_options_enabledstate: any = '';
  public selectedFontRefreshed: any = false;
  selectedBibleId: any = 3;
  selectedLanguage: any = 'T';
  selectedCategory: any = 1;

  selectedFromBook: any = 1;
  selectedToBook: any = 1;

  prevSelectedFromBook: any = 1;
  prevSelectedToBook: any = 1;

  bibleRefreshed: any = true;
  booksFromRefreshed: any = true;
  booksToRefreshed: any = true;
  categoryRefreshed: any = true;
  bookFromToShow: any = 'show';

  searchOption: any = 'Exact';
  orientation: any;
  public drawer: any = 'drawerhide';
  public drawer_fonts: any = 'drawer-font-hide';
  public drawer_read: any = 'drawer-read-hide';
  public drawer_colors: any = 'drawer-colors-hide'; // Add this property
  public read_popovermenu: any = 'read-popovermenu-hide';
  public compare_popovermenu: any = 'compare-popovermenu-hide';

  public selectedReadngLanguage: any;
  public fontListTamil: any = [];
  public fontListEnglish: any = [];
  public fontList: any = [];
  public readSelectedFont: any;
  public selectedFont: any;
  public selectedFontName: any;
  public textSize: any;

  // One entry per highlight colour (color1..color10).
  public colorshow: string[] = Array(10).fill('hide');

  public readaloud_options: any = 'readaloud-options-hide';
  public timer_options: any = 'timer-options-hide';
  public speed_options: any = 'speed-options-hide';
  public voiceOverLength: number;
  public voiceOverState: number = 0;
  public voiceOverStarted: number = 0;
  public voiceOverReadingVerse: number = 0;
  public voice_over_current: any = '';

  public isAudioAvailable: any = 0;
  public isAudioDisplay: any = 0;
  public audioplaying: any = 'voiceover_notplaying';
  public interval: any;
  public timer_seconds: any;
  public timer_chapter: any;
  public timer_audio_played: any = 0;

  // Player state lives in AudioPlayerService (signals). These accessors keep
  // the template, this component's methods and other pages working unchanged.
  get audio_panel(): any { return this.audioPlayer.audio_panel(); }
  set audio_panel(v: any) { this.audioPlayer.audio_panel.set(v); }
  get audioCurrentTime(): any { return this.audioPlayer.audioCurrentTime(); }
  set audioCurrentTime(v: any) { this.audioPlayer.audioCurrentTime.set(v); }
  get audioDuration(): any { return this.audioPlayer.audioDuration(); }
  set audioDuration(v: any) { this.audioPlayer.audioDuration.set(v); }
  get play_speed(): any { return this.audioPlayer.play_speed(); }
  set play_speed(v: any) { this.audioPlayer.play_speed.set(v); }
  get readaloud_selected(): any { return this.audioPlayer.readaloud_selected(); }
  set readaloud_selected(v: any) { this.audioPlayer.readaloud_selected.set(v); }
  get timer_selected(): any { return this.audioPlayer.timer_selected(); }
  set timer_selected(v: any) { this.audioPlayer.timer_selected.set(v); }
  get timeSpan(): any { return this.audioPlayer.timeSpan(); }
  set timeSpan(v: any) { this.audioPlayer.timeSpan.set(v); }
  get timeSpanBook(): any { return this.audioPlayer.timeSpanBook(); }
  set timeSpanBook(v: any) { this.audioPlayer.timeSpanBook.set(v); }
  get timeSpanChapter(): any { return this.audioPlayer.timeSpanChapter(); }
  set timeSpanChapter(v: any) { this.audioPlayer.timeSpanChapter.set(v); }
  get isTextSpanAvailable(): any { return this.audioPlayer.isTextSpanAvailable(); }
  set isTextSpanAvailable(v: any) { this.audioPlayer.isTextSpanAvailable.set(v); }
  get isAudioPlaying(): any { return this.audioPlayer.isAudioPlaying(); }
  set isAudioPlaying(v: any) { this.audioPlayer.isAudioPlaying.set(v); }
  get audioid(): any { return this.audioPlayer.audioid(); }
  set audioid(v: any) { this.audioPlayer.audioid.set(v); }
  get audioState(): any { return this.audioPlayer.audioState(); }
  set audioState(v: any) { this.audioPlayer.audioState.set(v); }
  get audioMaxLength(): any { return this.audioPlayer.audioMaxLength(); }
  set audioMaxLength(v: any) { this.audioPlayer.audioMaxLength.set(v); }
  get audioCurrentTimeSeconds(): any { return this.audioPlayer.audioCurrentTimeSeconds(); }
  set audioCurrentTimeSeconds(v: any) { this.audioPlayer.audioCurrentTimeSeconds.set(v); }
  get audioMaxLengthDummy(): any { return this.audioPlayer.audioMaxLengthDummy(); }
  set audioMaxLengthDummy(v: any) { this.audioPlayer.audioMaxLengthDummy.set(v); }
  get prevPlayedSeconds(): any { return this.audioPlayer.prevPlayedSeconds(); }
  set prevPlayedSeconds(v: any) { this.audioPlayer.prevPlayedSeconds.set(v); }
  get timer_selected_option(): any { return this.audioPlayer.timer_selected_option(); }
  set timer_selected_option(v: any) { this.audioPlayer.timer_selected_option.set(v); }
  get timer_counter_check(): any { return this.audioPlayer.timer_counter_check(); }
  set timer_counter_check(v: any) { this.audioPlayer.timer_counter_check.set(v); }
  get chapterPlayed(): any { return this.audioPlayer.chapterPlayed(); }
  set chapterPlayed(v: any) { this.audioPlayer.chapterPlayed.set(v); }
  get repeat_state(): any { return this.audioPlayer.repeat_state(); }
  set repeat_state(v: any) { this.audioPlayer.repeat_state.set(v); }
  get repeat_played_count(): any { return this.audioPlayer.repeat_played_count(); }
  set repeat_played_count(v: any) { this.audioPlayer.repeat_played_count.set(v); }
  get navigateToNextVers(): any { return this.audioPlayer.navigateToNextVers(); }
  set navigateToNextVers(v: any) { this.audioPlayer.navigateToNextVers.set(v); }
  get navigateToPreviousVers(): any { return this.audioPlayer.navigateToPreviousVers(); }
  set navigateToPreviousVers(v: any) { this.audioPlayer.navigateToPreviousVers.set(v); }
  get navInprogress(): any { return this.audioPlayer.navInprogress(); }
  set navInprogress(v: any) { this.audioPlayer.navInprogress.set(v); }
  public selectedFromBookCaption = '';
  public selectedToBookCaption = '';
  constructor() {
    addIcons({
      bookOutline,
      bookmarkOutline,
      bookmarksOutline,
      brushOutline,
      caretForwardCircleOutline,
      copyOutline,
      createOutline,
      pauseCircleOutline,
      playSkipBackOutline,
      playSkipForwardOutline,
      readerOutline,
      shareOutline,
      syncOutline,
      timeOutline,
      timerOutline,
      volumeHighOutline,
      volumeMuteOutline,
    });
    this.audioFocusService.registerOwner('app', () => {
      this.stopAppAudioPlayback();
    });

    // The only hardware back handler. On Home the app is sent to the
    // background instead of exiting, so the next launch is a hot start
    // (Play Vitals counts finished activities as cold/warm starts).
    this.platform.backButton.subscribeWithPriority(10, () => {
      if (this.authservice.currentPage == 'HOME') {
        App.minimizeApp().catch(() => App.exitApp());
      } else {
        this.navctrl.navigateRoot('tabslink/home');
      }
    });
    this.platform.ready().then(() => {
      // Initialize Capacitor plugins
      this.initializeCapacitor();
      this.connectDB();
    });
  }

  // Initialize Capacitor plugins
  async initializeCapacitor() {
    // Splash is hidden by HomePage (SplashService) once it has painted, so
    // it doesn't fade out onto an empty white WebView.
    this.loadLastReadingPosition();

    // Hardware back is handled once, by platform.backButton in the constructor.
    // Handle app state changes to ensure reading position is saved
    App.addListener('appStateChange', (state) => {
      // If app is going to background, save current reading state
      if (!state.isActive) {
        this.saveCurrentReadingState();
      }
    });
    // ThemeService re-applies the theme and system bars on resume.
  }

  setLanguage(selectedValue: any) {
    this.setLanguageDDL(selectedValue.currentTarget.value);
  }
  setLanguageDDL(bibleId) {
    this.categoryRefreshed = false;
    this.selectedBibleId = bibleId;
    this.authservice.searchBible = this.selectedBibleId;
    const bible = this.bibleList.find((b) => b.id == bibleId);
    if (bible) {
      this.authservice.searchbibleInfo = bible.title + ' - ' + bible.language;
      this.updateSearchInfo();
    }
    const isTamil = bibleId == 3 || bibleId == 4 || bibleId == 5;
    this.categoryList = [...(isTamil ? CATEGORY_LIST_TAMIL : CATEGORY_LIST_ENGLISH)];
    this.selectedLanguage = isTamil ? 'T' : 'E';
    this.authservice.searchLanguage = isTamil ? 'Tamil' : 'English';
    setTimeout(() => {
      this.categoryRefreshed = true;
    }, 300);
    this.bindBooks();
  }
  bindBooks() {
    this.booksFromRefreshed = false;
    this.booksToRefreshed = false;
    const isEtb = this.selectedBibleId == 5;
    this.books = isEtb ? this.booksEtb : this.booksNonEtb;
    this.booksOldTestament = isEtb ? this.booksOldTestamentEtb : this.booksOldTestamentNonEtb;
    this.booksNewTestament = isEtb ? this.booksNewTestamentEtb : this.booksNewTestamentNonEtb;

    // Categories: 2 = selected books, 3 = New Testament, 4 = Old Testament, otherwise whole Bible.
    const list =
      this.selectedCategory == 3
        ? this.booksNewTestament
        : this.selectedCategory == 4
          ? this.booksOldTestament
          : this.books;
    this.booksFrom = list;
    this.booksTo = list;
    if (this.selectedCategory == 2) {
      this.selectedFromBook = list[0].bnumber;
      this.selectedToBook = list[0].bnumber;
    } else if (this.selectedCategory == 3 || this.selectedCategory == 4) {
      this.selectedFromBook = list[0].bnumber;
      this.selectedToBook = list[list.length - 1].bnumber;
    } else {
      this.selectedFromBook = 1;
      this.selectedToBook = 1000;
    }
    this.authservice.SearchFromBook = this.selectedFromBook;
    this.authservice.SearchToBook = this.selectedToBook;
    this.prevSelectedFromBook = this.authservice.SearchFromBook;
    this.prevSelectedToBook = this.authservice.SearchToBook;
    setTimeout(() => {
      this.booksFromRefreshed = true;
      this.booksToRefreshed = true;
    }, 300);
  }
  setSearchCategory(selectedValue: any) {
    this.selectedCategory = selectedValue.currentTarget.value;
    if (this.selectedCategory == 1) this.authservice.searchcategoryinfo = 'Whole Bible';
    else if (this.selectedCategory == 2) this.authservice.searchcategoryinfo = 'Selected Books';
    else if (this.selectedCategory == 3) this.authservice.searchcategoryinfo = 'New Testament';
    else if (this.selectedCategory == 4) this.authservice.searchcategoryinfo = 'Old Testament';

    this.bookFromToShow = this.selectedCategory == 2 ? 'show' : 'hide';
    this.bindBooks();
    this.updateSearchInfo();
  }
  setSearchOption(selectedValue: any) {
    this.authservice.searchOption = selectedValue.currentTarget.value;
    this.updateSearchInfo();
  }
  private updateSearchInfo(): void {
    const { searchbibleInfo, searchcategoryinfo, searchOption } = this.authservice;
    this.authservice.searchInfo = `${searchbibleInfo} - ${searchcategoryinfo} - ${searchOption}`;
  }
  setFromBookId(selectedValue: any) {
    this.booksFromRefreshed = false;
    if (
      parseInt(selectedValue.currentTarget.value) >
      parseInt(this.selectedToBook)
    ) {
      this.selectedToBook = selectedValue.currentTarget.value;
      this.authservice.SearchToBook = selectedValue.currentTarget.value;
    }
    this.authservice.SearchFromBook = selectedValue.currentTarget.value;
    this.prevSelectedFromBook = selectedValue.currentTarget.value;
    this.selectedFromBook = selectedValue.currentTarget.value;
    setTimeout(() => {
      this.booksFromRefreshed = true;
    }, 300);
  }
  setToBookId(selectedValue: any) {
    this.booksToRefreshed = false;
    if (
      parseInt(selectedValue.currentTarget.value) <
      parseInt(this.selectedFromBook)
    ) {
      this.selectedFromBook = selectedValue.currentTarget.value;
      this.authservice.SearchFromBook = selectedValue.currentTarget.value;
    }
    this.authservice.SearchToBook = selectedValue.currentTarget.value;
    this.selectedToBook = selectedValue.currentTarget.value;
    this.prevSelectedToBook = selectedValue.currentTarget.value;
    setTimeout(() => {
      this.booksToRefreshed = true;
    }, 300);
  }
  /**
   * The one start-up database open: connectDB() and loadLastReadingPosition()
   * share this promise instead of each calling databaseService.create().
   */
  private getDatabase(): Promise<DatabaseConnection> {
    if (!this.dbReady) {
      this.dbReady = this.databaseService
        .create({
          name: 'viviliam.db',
          location: 'default',
        })
        .then((db: DatabaseConnection) => {
          this.database = db;
          return db;
        });
      // Let a later call retry if the open failed.
      this.dbReady.catch(() => (this.dbReady = undefined));
    }
    return this.dbReady;
  }

  connectDB() {
    this.getDatabase()
      .then(async (db: DatabaseConnection) => {
        await this.checkSchemaAfterInstallOrUpdate(db);

        if (this.authservice.currentPage == 'SEARCH') {
          this.initializeData();
        }
      })
      .catch((error) => {
        console.error('Error creating database connection:', error);
      });
  }

  /**
   * Runs the core schema check only on the first launch of each app build
   * (after install or update), not on every start. The build is recorded only
   * once the schema and core data are present, so a first launch that is still
   * importing the Bible checks again next time.
   */
  private async checkSchemaAfterInstallOrUpdate(db: DatabaseConnection) {
    const storageKey = 'schemaCheckedBuild';
    let build: string | undefined;
    try {
      build = (await App.getInfo()).build;
    } catch {
      build = undefined; // Web: no build info, always check.
    }
    if (build && localStorage.getItem(storageKey) === build) {
      return;
    }

    try {
      const health = await this.databaseService.verifyCoreSchema(db);
      if (!health.isReady) {
        console.warn(
          'Database schema check failed. Missing tables:',
          health.missingTables.join(', ')
        );
      } else if (!health.coreDataPresent) {
        console.warn(
          'Database schema is present, but core Bible data appears empty.'
        );
      } else if (build) {
        localStorage.setItem(storageKey, build);
      }
    } catch (error) {
      console.error('Database health check failed:', error);
    }
  }

  initializeData() {
    this.booksFromRefreshed = false;
    this.booksToRefreshed = false;
    this.bibleRefreshed = false;
    this.categoryRefreshed = false;

    this.bibleList = [...BIBLE_LIST];
    this.categoryList = [];
    this.books = [];
    this.booksNonEtb = [];
    this.booksEtb = [];
    this.booksFrom = [];
    this.booksTo = [];
    this.booksOldTestament = [];
    this.booksNewTestament = [];
    this.booksOldTestamentNonEtb = [];
    this.booksNewTestamentNonEtb = [];
    this.booksOldTestamentEtb = [];
    this.booksNewTestamentEtb = [];

    setTimeout(() => {
      this.bibleRefreshed = true;
      setTimeout(() => {
        this.selectedBibleId = this.authservice.defaultBibleId;
      }, 500);
    }, 500);

    this.selectedBibleId = this.authservice.defaultBibleId;
    this.selectedLanguage = this.authservice.defaultBibleLanguage;
    this.authservice.searchLanguage = this.authservice.defaultBibleLanguage;
    this.setLanguageDDL(this.selectedBibleId);

    this.loadBooks('books', this.booksNonEtb, this.booksOldTestamentNonEtb, this.booksNewTestamentNonEtb).then(
      () => {
        this.books = this.booksNonEtb;
      },
      (e) => {
        console.error('search non etb books bind select : ' + JSON.stringify(e));
      }
    );
    this.loadBooks('books_etb', this.booksEtb, this.booksOldTestamentEtb, this.booksNewTestamentEtb).catch((e) => {
      console.error('ETB books select : ' + JSON.stringify(e));
    });
  }
  // Fills the given arrays in place: bindBooks already holds references to them.
  private loadBooks(table: 'books' | 'books_etb', all: Book[], oldTestament: Book[], newTestament: Book[]) {
    const qry =
      'select bnumber booknumber,fullname_english,  fullname_tamil,fullname_english, chapters chaptercount from ' +
      table +
      ' a order by bnumber';
    return this.database.executeSql(qry, []).then((data) => {
      for (let i = 0; i < data.rows.length; i++) {
        const row = data.rows.item(i);
        const book: Book = {
          bnumber: row.booknumber,
          fullname_tamil: row.fullname_tamil,
          shortname_tamil: '',
          fullname_english: row.fullname_english,
          shortname_english: '',
        };
        all.push(book);
        (row.booknumber < 40 ? oldTestament : newTestament).push({ ...book });
      }
    });
  }
  hidedrawermenu() {
    this.drawer = 'drawerhide';
    this.drawer_fonts = 'drawer-font-hide';
    this.drawer_read = 'drawer-read-hide';
    this.read_popovermenu = 'read-popovermenu-hide';
    this.compare_popovermenu = 'compare-popovermenu-hide';
  }
  showfontdrawer() {
    this.hidedrawermenu();
    this.drawer_fonts = 'drawer-font-show';
    this.hideAudioPanel();
  }
  showreaddrawer() {
    this.hidedrawermenu();
    this.drawer_read = 'drawer-read-show';
    this.hideAudioPanel();
  }
  async setFonts() {
    this.selectedFontRefreshed = false;
    this.fontListTamil = [];
    this.fontListEnglish = [];
    this.fontList = [];
    this.textSize = this.authservice.textSize;
    setTimeout(() => {
      this.selectedFontRefreshed = true;
    }, 400);

    const data = await this.database.executeSql('SELECT * FROM fonts  order by id', []);
    let selectedTamil, selectedEnglish, selectedFontNameTamil, selectedFontNameEnglish;
    for (let j = 0; j < data.rows.length; j++) {
      const row = data.rows.item(j);
      const isTamil = row.language == 'Tamil';
      (isTamil ? this.fontListTamil : this.fontListEnglish).push({
        id: row.id,
        isset: row.isset,
        font_family: row.font_family,
        font_text: row.sample_text,
      });
      if (row.isset != 1) continue;
      if (isTamil) {
        this.authservice.fontFamilyTamil = row.font_family;
        selectedTamil = row.id;
        selectedFontNameTamil = row.sample_text;
      } else {
        this.authservice.fontFamilyEnglish = row.font_family;
        selectedEnglish = row.id;
        selectedFontNameEnglish = row.sample_text;
      }
    }
    const tamil = this.authservice.defaultBibleLanguage.toUpperCase() == 'TAMIL';
    this.fontList = tamil ? this.fontListTamil : this.fontListEnglish;
    this.selectedFont = tamil ? selectedTamil : selectedEnglish;
    this.selectedFontName = tamil ? selectedFontNameTamil : selectedFontNameEnglish;
  }
  async setSelectedFont(selectedValue: any) {
    // Read the event before the first await: currentTarget is cleared afterwards.
    const selectedFont = selectedValue.currentTarget.value;
    this.selectedFontName = selectedValue.currentTarget.text;

    await this.database.executeSql("update fonts set isset = '0' where language = ?", [
      this.authservice.defaultBibleLanguage,
    ]);
    await this.database.executeSql("update fonts set isset = '1' where id = ? ", [selectedFont]);
    const data = await this.database.executeSql('select * from  fonts  where id = ? ', [selectedFont]);

    const fontFamily = data.rows.item(0).font_family;
    if (this.authservice.defaultBibleLanguage == 'Tamil') this.authservice.fontFamilyTamil = fontFamily;
    else this.authservice.fontFamilyEnglish = fontFamily;
    this.authservice.globalfont = fontFamily;
  }
  onChangeSize(obj) {
    this.authservice.textSize = obj.currentTarget.value;
    this.database.executeSql("update config set value = ? where caption ='FONTSIZE'", [
      String(obj.currentTarget.value),
    ]);
  }
  setHighlight(color) {
    // For compare page, disallow highlighting completely
    if (this.authservice.currentPage == 'COMPARE') {
      this.hidedrawermenu();
      return; // Exit the method early
    }

    const isRead = this.authservice.currentPage == 'READ';
    const list = isRead ? this.authservice.verseList : this.authservice.verseListCompare;
    for (const verse of list) {
      if (verse.isSelected) {
        verse.textHighlight = 'color' + color;
        this.database.executeSql(
          'update vers set textHighlight=?, highlightOn=CURRENT_TIMESTAMP where vid=?',
          ['color' + color, verse.vid],
        );
      }
    }
    for (const verse of list) {
      verse.isSelected = 0;
    }
    if (isRead) this.authservice.dataLoadedCompare = 0;
    this.authservice.dataLoaded = 0;
    this.hidedrawermenu();
  }
  removeHighlight(color) {
    const isRead = this.authservice.currentPage == 'READ';
    const list = isRead ? this.authservice.verseList : this.authservice.verseListCompare;
    for (const verse of list) {
      if (verse.isSelected && verse.textHighlight == 'color' + color) {
        verse.textHighlight = '';
        this.colorshow[color - 1] = 'hide';
        this.database.executeSql("update vers set textHighlight='' where vid=?", [verse.vid]);
      }
    }
    if (isRead) this.authservice.dataLoadedCompare = 0;
    this.authservice.dataLoaded = 0;
  }
  setBookMark() {
    if (this.drawermenu_options_enabledstate != 'disabled-drawermenu') {
      var qry;
      for (var i = 0; i < this.authservice.verseList.length; i++) {
        if (this.authservice.verseList[i].isSelected) {
          this.authservice.verseList[i].bookMark = '1';
          qry =
            "update vers set bookMark='1', bookMarkOn=CURRENT_TIMESTAMP where vid=" +
            this.authservice.verseList[i].vid;
          this.database.executeSql(qry, []).then((data) => {});
        }
      }
      for (var i = 0; i < this.authservice.verseList.length; i++) {
        this.authservice.verseList[i].isSelected = 0;
      }
      this.hidedrawermenu();
    } else alert('Selected single verse to add bookmark ');
  }
  openNotesEditPage() {
    this.hideAudioPanel();
    this.authservice.pageMode = 'new';
    if (this.drawermenu_options_enabledstate != 'disabled-drawermenu')
      this.router.navigateByUrl('/addnotes');
    else alert('Selected single verse to enter notes');
  }
  private saveConfig(id: number, value: unknown): void {
    this.database.executeSql('update config set value = ? where id = ?', [String(value), id]);
  }
  setSelectedLinespacing(selectedValue: any) {
    const value = selectedValue.currentTarget.value;
    this.saveConfig(10, value);
    this.authservice.lineSpacing = value;
  }
  setSelectedVerseSize(selectedValue: any) {
    const value = selectedValue.currentTarget.value;
    this.saveConfig(9, value);
    this.authservice.verseNumberSize = value;
  }
  setSelectedVerseSpacing(selectedValue: any) {
    const value = selectedValue.currentTarget.value;
    this.saveConfig(14, value);
    this.authservice.verseSpacing = value;
  }
  private cleanShareText(text: string): string {
    text = text.split('&quot;').join('"').split('&apos;').join("'");
    return text.replace(/[#$␢⒫⒯ṟṞḇḆ[\]]/g, '');
  }
  private deliverText(text: string, mode: string): void {
    if (mode == 'SHARE') {
      // Use Capacitor Share plugin instead of Cordova social sharing
      this.socialSharing.share({ text, title: 'Viviliam' }).catch((err) => {
        console.error('Error sharing content:', err);
      });
    } else {
      Clipboard.write({ string: text }).then(() => {
        // Show toast notification with Capacitor Toast
        Toast.show({ text: 'Copied to clipboard', duration: 'short', position: 'center' });
      });
    }
  }
  // Modified shareContent method to prevent duplicate toasts
  shareContent(mode) {
    const footer = '\n\nShared via Viviliam\nhttps://app.viviliam.com';
    let shareText = '';

    if (this.authservice.paragraphMode == 0) {
      if (this.authservice.currentPage == 'READ') {
        let bookname;
        for (const verse of this.authservice.verseList) {
          if (verse.isSelected) {
            shareText += verse.vnumber + '. ' + verse.verse + '\n';
            bookname = verse.bookname;
            verse.isSelected = false;
          }
        }
        shareText =
          bookname +
          ' ' +
          this.authservice.defaultChapterNumber +
          '\n\n' +
          this.cleanShareText(shareText) +
          footer;
      } else {
        // COMPARE page - use the pre-formatted text with version information if available
        if (this.authservice.selectedVerseTextForCopy) {
          shareText = this.authservice.selectedVerseTextForCopy;
        } else {
          for (const verse of this.authservice.verseListCompare) {
            if (verse.isSelected) {
              // Extract plain text from HTML
              const tempDiv = document.createElement('div');
              tempDiv.innerHTML = verse.verseData;
              const plainText = tempDiv.textContent || tempDiv.innerText || '';

              shareText += `[${verse.title}] ${verse.bookname} ${this.authservice.defaultChapterNumber}:${verse.vnumber} ${plainText}\n`;
              verse.isSelected = false;
            }
          }
        }
        shareText = this.cleanShareText(shareText) + footer;

        // Clear selected verses for compare page
        for (const verse of this.authservice.verseListCompare) {
          verse.isSelected = false;
        }
      }
    } else {
      // Paragraph mode: verseData is the whole chapter as HTML, so extract the text first
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = this.authservice.verseList[0].verseData;
      // Keep verse numbers apart from the verse text
      tempDiv.querySelectorAll('.versno').forEach((el) => el.append(' '));
      // The HTML pads verses with &nbsp;
      shareText =
        this.cleanShareText(tempDiv.textContent || '')
          .replace(/[  ]+/g, ' ')
          .trim() + footer;
    }
    this.deliverText(shareText, mode);
    this.authservice.selection = false;

    // Same as hidedrawermenu, but the compare popover stays as it is
    this.drawer = 'drawerhide';
    this.drawer_fonts = 'drawer-font-hide';
    this.drawer_read = 'drawer-read-hide';
    this.read_popovermenu = 'read-popovermenu-hide';
    for (const verse of this.authservice.verseList) {
      verse.isSelected = 0;
    }
  }
  openNotesPage(objPage) {
    this.authservice.pageName = objPage;
    this.read_popovermenu = 'read-popovermenu-hide';
    this.hidedrawermenu();
    var counter;
    counter = Math.floor(Math.random() * 100);
    this.navctrl.navigateRoot('/readmarklist/' + counter);
  }

  setSelectedShowVerseMode(selectedValue: any) {
    const value = selectedValue.currentTarget.value;
    this.saveConfig(8, value);
    this.authservice.versenumberShow = value;
  }

  setSelectedParagraphMode(selectedValue: any) {
    const value = selectedValue.currentTarget.value;
    this.saveConfig(4, value);
    this.authservice.paragraphMode = value;
  }
  hideAudioPanel() {
    this.audio_panel = 'audio-panel-hide';
    this.hideControls();
  }
  readAloud() {
    if (this.isTextSpanAvailable == 1) this.toggleOptions('readaloud');
  }
  showTimer() {
    this.toggleOptions('timer');
  }
  playSpead() {
    this.toggleOptions('speed');
  }
  hideControls() {
    this.speed_options = 'speed-options-hide';
    this.readaloud_options = 'readaloud-options-hide';
    this.timer_options = 'timer-options-hide';
  }
  // Opens the chosen option panel (closing the other two), or closes it if already open.
  private toggleOptions(panel: 'readaloud' | 'timer' | 'speed') {
    const key = `${panel}_options` as const;
    const hidden = `${panel}-options-hide`;
    if (this[key] == hidden) {
      this.hideControls();
      this[key] = `${panel}-options-show`;
    } else this[key] = hidden;
  }
  setSpeed(speed) {
    this.play_speed = speed;
    if (this.audioState == 'PLAYING') this.ContinuePayAudio();
    this.hideControls();
  }
  setReadAloud(option) {
    this.readaloud_selected = option;
    if (this.audioState == 'PLAYING') {
      this.ContinuePayAudio();
      for (var j = 0; j < this.authservice.verseList.length; j++) {
        this.authservice.verseList[j].voiceover = 0;
      }
    }
    this.hideControls();
  }
  setTimer(value, option, countercheck) {
    this.resetAudioState();
    this.audio.nativeElement.pause();
    this.audio.nativeElement.currentTime = 0;
    this.audioCurrentTimeSeconds = 0;
    this.audioCurrentTime = '0:00';
    this.PauseAudio();
    this.hideControls();
    this.timer_selected = value;
    this.timer_selected_option = option;
    this.timer_counter_check = countercheck;
    this.repeat_state = 0;
    this.audioCurrentTimeSeconds = 0;
    this.repeat_played_count = 0;
  }
  setPlayState() {
    if (this.authservice.read_play_state == 0)
      this.authservice.read_play_state = 1;
    else this.authservice.read_play_state = 0;
    this.hideControls();
    this.StartAudio(0);
  }

  StartAudio(force: number = 0) {
    if (this.authservice.currentPage !== 'READ') {
      this.audioFocusService.requestFocus('app');
    }

    // Skip reinitialization if audio is already playing and not forced to restart
    if (this.audioState === 'PLAYING' && force === 0) {
      return;
    }

    // Skip reinitialization if audio is paused (and not being forced) - this is key for the panel reopening issue
    if (this.audioState === 'PAUSE' && force === 0) {
      return;
    }

    if (this.audioState === 'NOTSTARTED' || force === 1) {
      // Check if timespan is already loaded for the current chapter
      const timespanAlreadyLoaded =
        this.timeSpan &&
        this.timeSpan.length > 0 &&
        this.timeSpanBook === this.authservice.defaultBookNumber &&
        this.timeSpanChapter === this.authservice.defaultChapterNumber;

      if (timespanAlreadyLoaded) {
        // Set isTextSpanAvailable since we have valid timespan data
        this.voiceOverLength = this.timeSpan.length;
        this.isTextSpanAvailable = this.voiceOverLength > 0 ? 1 : 0;
        // Still need to set up audio duration and max length
        this.applyAudioSource(force);
        return; // Skip fetching timespan
      }

      // Proceed with initialization and fetch timespan
      fetch(this.voiceoverUrl('json'))
        .then((res) => res.json())
        .then((json) => {
          this.timeSpan = json;
          this.timeSpanBook = this.authservice.defaultBookNumber;
          this.timeSpanChapter = this.authservice.defaultChapterNumber;
          this.voiceOverLength = this.timeSpan.length;
          this.isTextSpanAvailable = this.voiceOverLength > 0 ? 1 : 0;
          this.applyAudioSource(force);
        })
        .catch((e) => {
          console.error('Error loading JSON timespan data:', e);
          this.isTextSpanAvailable = 0;
          this.voiceOverStarted = 0;
          this.voiceOverState = 0;
          this.audioplaying = 'voiceover_notplaying';
          this.applyAudioSource(force);
        });
    }
  }

  // Voice-over file (mp3 audio or json timespans) for the current chapter.
  private voiceoverUrl(ext: 'mp3' | 'json'): string {
    const { defaultBibleId, defaultBibleVersionText, defaultBookNumber, defaultChapterNumber } =
      this.authservice;
    return this.authservice.voiceoverUrl(
      defaultBibleId,
      defaultBibleVersionText,
      defaultBookNumber,
      defaultChapterNumber,
      ext
    );
  }

  private applyAudioSource(force: number) {
    // Only change audio source if it's not already set to the current chapter
    const newAudioURL = this.voiceoverUrl('mp3');
    if (this.audioid !== newAudioURL) {
      this.audioid = newAudioURL;
      this.audio.nativeElement.load();
      this.audio.nativeElement.currentTime = 0;
      this.navInprogress = 0;
      this.prevPlayedSeconds = 0;
    }

    setTimeout(() => {
      this.audioMaxLength = this.audio.nativeElement.duration;
      this.audioDuration = this.convertHMS(this.audioMaxLength);

      if (this.isAudioPlaying == 1) {
        this.ContinuePayAudio();
      } else if (force === 1) {
        // Don't reset audio state if we're not restarting
        this.resetAudioState();
      }
    }, 500);
  }

  PauseAudio() {
    this.audio.nativeElement.pause();
    this.audioState = 'PAUSE';
    this.isAudioPlaying = 0;
    this.audioFocusService.releaseFocus('app');
    this.wakeLockService
      .allowSleepAgain()
      .catch((e) => console.error('Wake lock allowSleepAgain failed:', e));
  }
  ContinuePayAudio() {
    this.wakeLockService
      .keepAwake()
      .catch((e) => console.error('Wake lock keepAwake failed:', e));
    this.audio.nativeElement.play();
    // Reset wake lock activity timer on audio play
    this.wakeLockService.resetActivity();
    this.audioState = 'PLAYING';
    this.audio.nativeElement.playbackRate = this.play_speed;
    this.isAudioPlaying = 1;
    clearInterval(this.interval);
    this.interval = setInterval(() => {
      this.audioMaxLength = this.audio.nativeElement.duration;
      this.audioDuration = this.convertHMS(this.audioMaxLength);

      if (this.audioState == 'PLAYING') {
        // Reset wake lock activity timer every 30 seconds during playback
        if (Math.floor(this.audio.nativeElement.currentTime) % 30 === 0) {
          this.wakeLockService.resetActivity();
        }
        this.audioCurrentTimeSeconds =
          (this.audio.nativeElement.currentTime * this.audioMaxLengthDummy) /
          this.audioMaxLength;
        this.audioCurrentTime = this.convertHMS(
          this.audio.nativeElement.currentTime
        );
        if (
          this.timer_selected != 'Off' &&
          Number(this.timer_selected_option) > 0 &&
          Number(this.timer_counter_check) > 0 &&
          Number(this.timer_selected_option) <= 5
        ) {
          if (this.chapterPlayed >= this.timer_counter_check) {
            const completedChapters = this.timer_counter_check;
            this.timer_selected = 'Off';
            this.resetAudioState();
            this.PauseAudio();
            void Toast.show({
              text: `Completed ${completedChapters} chapter${completedChapters > 1 ? 's' : ''
              }`,
              duration: 'short',
              position: 'bottom',
            });
          } else {
            const remaining = this.timer_counter_check - this.chapterPlayed;
            this.timer_selected =
              remaining.toString() + (remaining > 1 ? ' Chapters' : ' Chapter');
          }
        }
      }
      if (this.navigateToNextVers == 1 || this.navigateToPreviousVers == 1) {
        this.resetPlayerPosition();
        if (
          this.timer_selected != 'Off' &&
          Number(this.timer_selected_option) > 0 &&
          this.isAudioPlaying == 1
        )
          this.resetAudioStateWithoutTimer();
        else this.resetAudioState();
      }
    }, 250);
  }
  onChangeAudioPosition(obj: any) {
    this.audio.nativeElement.pause();
    // Update the audio position once the reload below has the metadata.
    // `once` stops listeners from piling up across slider changes.
    this.audio.nativeElement.addEventListener(
      'loadedmetadata',
      () => {
        this.audio.nativeElement.currentTime =
          (obj.target.value / this.audioMaxLengthDummy) * this.audioMaxLength;
        this.audioCurrentTimeSeconds =
          (this.audio.nativeElement.currentTime * this.audioMaxLengthDummy) /
          this.audioMaxLength;
      },
      { once: true }
    );

    // Manually load the audio to trigger loadedmetadata after source change
    this.audio.nativeElement.load();

    // If the audio state is "PLAYING", resume playback
    if (this.audioState === 'PLAYING') {
      this.audio.nativeElement.play();
      this.ContinuePayAudio();
    }
  }

  convertHMS(sec) {
    if (isNaN(sec)) {
      return '';
    }
    const hours = Math.floor(sec / 3600);
    const minutes = Math.floor((sec - hours * 3600) / 60);
    const seconds = Math.floor(sec - hours * 3600 - minutes * 60);
    // Hours are intentionally left out of the output: MM:SS
    return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
  }
  resetAudioState() {
    this.chapterPlayed = 0;
    this.timer_counter_check = 0;
    this.timer_selected = 'Off';
    this.timer_selected_option = 0;
    this.prevPlayedSeconds = 0;
    this.repeat_played_count = 0;
    this.repeat_state = 0;
  }
  resetAudioStateWithoutTimer() {
    // Intentionally empty: navigation currently needs no extra reset here.
  }
  doNavigateNext() {
    this.doNavigate(1, 0);
  }
  doNavigatePrevious() {
    this.doNavigate(0, 1);
  }
  private doNavigate(next: number, previous: number): void {
    if (this.navInprogress == 0) {
      this.resetPlayerPosition();
      this.resetAudioState();
      this.navigateToPreviousVers = previous;
      this.navigateToNextVers = next;
      // Don't set navInprogress here - let the progress monitor set it
    }
  }
  private resetPlayerPosition(): void {
    this.audioCurrentTimeSeconds = 0;
    this.audioCurrentTime = '0:00';
    this.audioDuration = '';
    this.audioState = 'NOTSTARTED';
    this.audio.nativeElement.currentTime = 0;
    this.audioid = '';
  }
  closeAudio() {
    this.PauseAudio();
    this.audio_panel = 'audio-panel-hide';
    this.resetPlayerPosition();
    this.resetAudioState();
    this.isAudioPlaying = 0;
    this.audioFocusService.releaseFocus('app');
    this.hideControls();
  }
  stopAudio() {
    this.PauseAudio();
    this.audioState = 'NOTSTARTED';
    this.audio.nativeElement.currentTime = 0;
    this.audioid = '';
    this.resetAudioState();
    this.isAudioPlaying = 0;
    this.audioFocusService.releaseFocus('app');
  }

  private stopAppAudioPlayback(): void {
    this.closeAudio();
  }
  skipForward(s) {
    this.audio.nativeElement.currentTime = Math.min(
      this.audio.nativeElement.currentTime + s,
      this.audio.nativeElement.duration
    );
    this.audioCurrentTimeSeconds =
      (this.audio.nativeElement.currentTime * this.audioMaxLengthDummy) /
      this.audioMaxLength;
  }
  skipBackward(s) {
    this.audio.nativeElement.currentTime = Math.max(
      this.audio.nativeElement.currentTime - s,
      0
    );
  }

  setRepeatState() {
    this.PauseAudio();
    this.timer_counter_check = 0;
    this.timer_selected = 'Off';
    this.timer_selected_option = 0;
    this.audioState = 'NOTSTARTED';
    this.audio.nativeElement.currentTime = 0;
    this.audioid = '';
    this.isAudioPlaying = 0;
    this.repeat_state++;
    // Repeat count tracks only extra plays for the current selection.
    this.repeat_played_count = 0;
    this.audioCurrentTimeSeconds = 0;
    this.audioCurrentTime = '0:00';
    if (this.repeat_state > 3) this.repeat_state = 0;
  }
  public getBibleText(bibleIdParam) {
    return this.bibleList.find((b) => b.id == bibleIdParam)?.title;
  }
  public getSelectedCategory(selectedCategoryParam) {
    return this.categoryList.find((c) => c.id == selectedCategoryParam)?.title;
  }

  public getSelectedBookFrom(bookNumber) {
    const book = this.booksFrom.find((b) => b.bnumber == bookNumber);
    return book ? this.bookName(book) : 'Book From';
  }
  public getSelectedBookTo(bookNumber) {
    // 1000 means "through the last book"
    const book =
      this.booksTo.find((b) => b.bnumber == bookNumber) ??
      (bookNumber == 1000 ? this.booksTo[this.booksTo.length - 1] : undefined);
    return book ? this.bookName(book) : 'Book To';
  }
  private bookName(book: Book): string {
    return this.selectedLanguage == 'T'
      ? book.fullname_tamil
      : book.fullname_english;
  }
  // Clean up subscriptions when component is destroyed
  ngAfterViewInit() {
    this.audioPlayer.audioEl = this.audio?.nativeElement ?? null;
  }

  ngOnDestroy() {
    this.audioFocusService.releaseFocus('app');
    this.audioFocusService.unregisterOwner('app');
  }

  // Load last reading position from database
  loadLastReadingPosition() {
    if (
      this.authservice.bibleImportInProgress ||
      this.authservice._IS_UPDATE_BIBLE === 1 ||
      ((this.authservice.currentPage === '' ||
        this.authservice.currentPage === 'GETSTARTED') &&
        this.lastReadingPositionRetryCount < this.lastReadingPositionRetryLimit)
    ) {
      this.lastReadingPositionRetryCount++;
      setTimeout(() => this.loadLastReadingPosition(), 2000);
      return;
    }

    const load = () => {
      this.lastReadingPositionRetryCount = 0;
      this.authservice
        .loadLastReadingPosition(this.database)
        .catch((error) => {
          console.error('Error loading last reading position:', error);
        });
    };

    if (this.database) {
      load();
      return;
    }

    // Wait for the shared start-up open rather than opening a second time.
    this.getDatabase()
      .then(() => load())
      .catch((error) => {
        console.error('Error creating database connection:', error);
      });
  }

  // Save current reading state
  saveCurrentReadingState() {
    if (!this.database) {
      console.error('Cannot save reading state: database not initialized');
      return;
    }

    // Only save if we're on the read page
    if (this.authservice.currentPage === 'READ') {
      // [config id, value]; values are captured now, before the async writes
      const settings = [
        [15, this.authservice.defaultBibleId],
        [16, this.authservice.defaultBookNumber],
        [17, this.authservice.defaultChapterNumber],
        [18, this.authservice.defaultBibleVersionText],
        [19, this.authservice.lastread_versescroll],
        [20, this.authservice.defaultVersNumber],
      ].map(([id, value]) => [String(value), id]);

      // Run in order to ensure state is fully saved
      settings
        .reduce<Promise<unknown>>(
          (previous, params) =>
            previous.then(() =>
              this.database.executeSql(
                'update config set value = ? where id = ?;',
                params
              )
            ),
          Promise.resolve()
        )
        .catch((e) =>
          console.error('Error saving reading state:', JSON.stringify(e))
        );
    }
  }
}

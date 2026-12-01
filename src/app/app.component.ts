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

  private lastReadingPositionRetryCount = 0;
  private readonly lastReadingPositionRetryLimit = 10;

  public bibleList: Array<{ id: number; title: string; language: string }> = [];
  public categoryList: Array<{ id: number; title: string }> = [];
  public books: Array<{
    bnumber: number;
    fullname_tamil: string;
    shortname_tamil: string;
    fullname_english: string;
    shortname_english: string;
  }> = [];
  public booksNonEtb: Array<{
    bnumber: number;
    fullname_tamil: string;
    shortname_tamil: string;
    fullname_english: string;
    shortname_english: string;
  }> = [];
  public booksEtb: Array<{
    bnumber: number;
    fullname_tamil: string;
    shortname_tamil: string;
    fullname_english: string;
    shortname_english: string;
  }> = [];
  public booksFrom: Array<{
    bnumber: number;
    fullname_tamil: string;
    shortname_tamil: string;
    fullname_english: string;
    shortname_english: string;
  }> = [];
  public booksTo: Array<{
    bnumber: number;
    fullname_tamil: string;
    shortname_tamil: string;
    fullname_english: string;
    shortname_english: string;
  }> = [];
  public booksOldTestament: Array<{
    bnumber: number;
    fullname_tamil: string;
    shortname_tamil: string;
    fullname_english: string;
    shortname_english: string;
  }> = [];
  public booksNewTestament: Array<{
    bnumber: number;
    fullname_tamil: string;
    shortname_tamil: string;
    fullname_english: string;
    shortname_english: string;
  }> = [];
  public booksOldTestamentNonEtb: Array<{
    bnumber: number;
    fullname_tamil: string;
    shortname_tamil: string;
    fullname_english: string;
    shortname_english: string;
  }> = [];
  public booksNewTestamentNonEtb: Array<{
    bnumber: number;
    fullname_tamil: string;
    shortname_tamil: string;
    fullname_english: string;
    shortname_english: string;
  }> = [];
  public booksOldTestamentEtb: Array<{
    bnumber: number;
    fullname_tamil: string;
    shortname_tamil: string;
    fullname_english: string;
    shortname_english: string;
  }> = [];
  public booksNewTestamentEtb: Array<{
    bnumber: number;
    fullname_tamil: string;
    shortname_tamil: string;
    fullname_english: string;
    shortname_english: string;
  }> = [];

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

  public colorshow1 = 'hide';
  public colorshow2 = 'hide';
  public colorshow3 = 'hide';
  public colorshow4 = 'hide';
  public colorshow5 = 'hide';
  public colorshow6 = 'hide';
  public colorshow7 = 'hide';
  public colorshow8 = 'hide';
  public colorshow9 = 'hide';
  public colorshow10 = 'hide';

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

    this.platform.backButton.subscribeWithPriority(10, (processNextHandler) => {
      if (this.authservice.currentPage == 'HOME') navigator['app'].exitApp();
      else this.navctrl.navigateRoot('tabslink/home');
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

    // Set up hardware back button handling
    App.addListener('backButton', () => {
      if (this.authservice.currentPage == 'HOME') {
        App.exitApp();
      } else {
        this.navctrl.navigateRoot('tabslink/home');
      }
    });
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
    this.categoryList = [];
    for (var i = 0; i < this.bibleList.length; i++) {
      if (this.bibleList[i].id == bibleId) {
        this.authservice.searchbibleInfo =
          this.bibleList[i].title + ' - ' + this.bibleList[i].language;
        this.authservice.searchInfo =
          this.authservice.searchbibleInfo +
          ' - ' +
          this.authservice.searchcategoryinfo +
          ' - ' +
          this.authservice.searchOption;
      }
    }
    if (bibleId == 3 || bibleId == 4 || bibleId == 5) {
      this.categoryList.push({ id: 1, title: 'முழு வேதாகமம்' });
      this.categoryList.push({ id: 4, title: 'பழைய ஏற்பாடு' });
      this.categoryList.push({ id: 3, title: 'புதிய ஏற்பாடு' });
      this.categoryList.push({ id: 2, title: 'புத்தகங்கள்' });
      this.selectedLanguage = 'T';
      this.authservice.searchLanguage = 'Tamil';
    } else {
      this.categoryList.push({ id: 1, title: 'Whole Bible' });
      this.categoryList.push({ id: 4, title: 'Old Testament' });
      this.categoryList.push({ id: 3, title: 'New Testament' });
      this.categoryList.push({ id: 2, title: 'Selected Books' });
      this.selectedLanguage = 'E';
      this.authservice.searchLanguage = 'English';
    }
    setTimeout(() => {
      this.categoryRefreshed = true;
    }, 300);
    this.bindBooks();
  }
  bindBooks() {
    this.booksFromRefreshed = false;
    this.booksToRefreshed = false;
    this.booksFrom = [];
    this.booksTo = [];
    this.books = [];
    if (this.selectedBibleId == 5) {
      this.books = this.booksEtb;
      this.booksOldTestament = this.booksOldTestamentEtb;
      this.booksNewTestament = this.booksNewTestamentEtb;
    } else {
      this.books = this.booksNonEtb;
      this.booksOldTestament = this.booksOldTestamentNonEtb;
      this.booksNewTestament = this.booksNewTestamentNonEtb;
    }
    if (this.selectedCategory == 2) {
      //Selected books
      this.booksFrom = this.books;
      this.booksTo = this.books;

      this.selectedFromBook = this.books[0].bnumber;
      this.selectedToBook = this.books[0].bnumber;
      this.authservice.SearchFromBook = this.selectedFromBook;
      this.authservice.SearchToBook = this.selectedToBook;
    } else if (this.selectedCategory == 3) {
      // New testament
      this.booksFrom = this.booksNewTestament;
      this.booksTo = this.booksNewTestament;

      this.selectedFromBook = this.booksNewTestament[0].bnumber;
      this.selectedToBook =
        this.booksNewTestament[this.booksNewTestament.length - 1].bnumber;
      this.authservice.SearchFromBook = this.selectedFromBook;
      this.authservice.SearchToBook = this.selectedToBook;
    } else if (this.selectedCategory == 4) {
      // Old testament
      this.booksFrom = this.booksOldTestament;
      this.booksTo = this.booksOldTestament;

      this.selectedFromBook = this.booksOldTestament[0].bnumber;
      this.selectedToBook =
        this.booksOldTestament[this.booksOldTestament.length - 1].bnumber;
      this.authservice.SearchFromBook = this.selectedFromBook;
      this.authservice.SearchToBook = this.selectedToBook;
    } //Whole bible
    else {
      this.booksFrom = this.books;
      this.booksTo = this.books;
      this.selectedFromBook = 1;
      this.selectedToBook = 1000;
      this.authservice.SearchFromBook = this.selectedFromBook;
      this.authservice.SearchToBook = this.selectedToBook;
    }
    this.prevSelectedFromBook = this.authservice.SearchFromBook;
    this.prevSelectedToBook = this.authservice.SearchToBook;
    setTimeout(() => {
      this.booksFromRefreshed = true;
      this.booksToRefreshed = true;
    }, 300);
  }
  setSearchCategory(selectedValue: any) {
    this.selectedCategory = selectedValue.currentTarget.value;
    if (this.selectedCategory == 1)
      this.authservice.searchcategoryinfo = 'Whole Bible';
    else if (this.selectedCategory == 2)
      this.authservice.searchcategoryinfo = 'Selected Books';
    else if (this.selectedCategory == 3)
      this.authservice.searchcategoryinfo = 'New Testament';
    else if (this.selectedCategory == 4)
      this.authservice.searchcategoryinfo = 'Old Testament';

    if (this.selectedCategory == 2) this.bookFromToShow = 'show';
    else this.bookFromToShow = 'hide';
    this.bindBooks();
    this.authservice.searchInfo =
      this.authservice.searchbibleInfo +
      ' - ' +
      this.authservice.searchcategoryinfo +
      ' - ' +
      this.authservice.searchOption;
  }
  setSearchOption(selectedValue: any) {
    this.authservice.searchOption = selectedValue.currentTarget.value;
    this.authservice.searchInfo =
      this.authservice.searchbibleInfo +
      ' - ' +
      this.authservice.searchcategoryinfo +
      ' - ' +
      this.authservice.searchOption;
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
  connectDB() {
    this.databaseService
      .create({
        name: 'viviliam.db',
        location: 'default',
      })
      .then(async (db: DatabaseConnection) => {
        this.database = db;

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
          }
        } catch (error) {
          console.error('Database health check failed:', error);
        }

        if (this.authservice.currentPage == 'SEARCH') {
          this.initializeData();
        }
      });
  }

  initializeData() {
    this.booksFromRefreshed = false;
    this.booksToRefreshed = false;
    this.bibleRefreshed = false;
    this.categoryRefreshed = false;

    this.bibleList = [];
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

    this.bibleList.push({ id: 3, language: 'Tamil', title: 'BSI' });
    this.bibleList.push({ id: 4, language: 'Tamil', title: 'ERV' });
    this.bibleList.push({ id: 5, language: 'Tamil', title: 'ETB' });
    this.bibleList.push({ id: 2, language: 'English', title: 'KJV' });
    this.bibleList.push({ id: 1, language: 'English', title: 'WEB' });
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
    var qry;
    qry =
      'select bnumber booknumber,fullname_english,  fullname_tamil,fullname_english, chapters chaptercount from books a order by bnumber';
    this.database.executeSql(qry, []).then(
      (data) => {
        for (var i = 0; i < data.rows.length; i++) {
          this.booksNonEtb.push({
            bnumber: data.rows.item(i).booknumber,
            fullname_tamil: data.rows.item(i).fullname_tamil,
            shortname_tamil: '',
            fullname_english: data.rows.item(i).fullname_english,
            shortname_english: '',
          });
          if (data.rows.item(i).booknumber < 40)
            this.booksOldTestamentNonEtb.push({
              bnumber: data.rows.item(i).booknumber,
              fullname_tamil: data.rows.item(i).fullname_tamil,
              shortname_tamil: '',
              fullname_english: data.rows.item(i).fullname_english,
              shortname_english: '',
            });
          else
            this.booksNewTestamentNonEtb.push({
              bnumber: data.rows.item(i).booknumber,
              fullname_tamil: data.rows.item(i).fullname_tamil,
              shortname_tamil: '',
              fullname_english: data.rows.item(i).fullname_english,
              shortname_english: '',
            });
        }
        this.books = this.booksNonEtb;
      },
      (e) => {
        console.error('search non etb books bind select : ' + JSON.stringify(e));
      }
    );

    qry =
      'select bnumber booknumber,fullname_english,  fullname_tamil,fullname_english, chapters chaptercount from books_etb a order by bnumber';
    this.database.executeSql(qry, []).then(
      (data) => {
        for (var i = 0; i < data.rows.length; i++) {
          this.booksEtb.push({
            bnumber: data.rows.item(i).booknumber,
            fullname_tamil: data.rows.item(i).fullname_tamil,
            shortname_tamil: '',
            fullname_english: data.rows.item(i).fullname_english,
            shortname_english: '',
          });
          if (data.rows.item(i).booknumber < 40)
            this.booksOldTestamentEtb.push({
              bnumber: data.rows.item(i).booknumber,
              fullname_tamil: data.rows.item(i).fullname_tamil,
              shortname_tamil: '',
              fullname_english: data.rows.item(i).fullname_english,
              shortname_english: '',
            });
          else
            this.booksNewTestamentEtb.push({
              bnumber: data.rows.item(i).booknumber,
              fullname_tamil: data.rows.item(i).fullname_tamil,
              shortname_tamil: '',
              fullname_english: data.rows.item(i).fullname_english,
              shortname_english: '',
            });
        }
      },
      (e) => {
        console.error('ETB books select : ' + JSON.stringify(e));
      }
    );
  }
  hidedrawermenu() {
    this.drawer = 'drawerhide';
    this.drawer_fonts = 'drawer-font-hide';
    this.drawer_read = 'drawer-read-hide';
    this.read_popovermenu = 'read-popovermenu-hide';
    this.compare_popovermenu = 'compare-popovermenu-hide';
  }
  showfontdrawer() {
    this.drawer_fonts = 'drawer-font-show';
    this.drawer = 'drawerhide';
    this.read_popovermenu = 'read-popovermenu-hide';
    this.compare_popovermenu = 'compare-popovermenu-hide';
    this.drawer_read = 'drawer-read-hide';
    this.hideAudioPanel();
  }
  showreaddrawer() {
    this.drawer_read = 'drawer-read-show';
    this.drawer = 'drawerhide';
    this.read_popovermenu = 'read-popovermenu-hide';
    this.compare_popovermenu = 'compare-popovermenu-hide';
    this.drawer_fonts = 'drawer-font-hide';
    this.hideAudioPanel();
  }
  setFonts() {
    this.selectedFontRefreshed = false;
    var selectedFontNameEnglish, selectedFontNameTamil;
    this.fontListTamil = [];
    this.fontListEnglish = [];
    this.fontList = [];
    var selectedTamil, selectedEnglish;
    this.textSize = this.authservice.textSize;
    this.database
      .executeSql('SELECT * FROM fonts  order by id', [])
      .then((data) => {
        for (var j = 0; j < data.rows.length; j++) {
          if (data.rows.item(j).language == 'Tamil') {
            this.fontListTamil.push({
              id: data.rows.item(j).id,
              isset: data.rows.item(j).isset,
              font_family: data.rows.item(j).font_family,
              font_text: data.rows.item(j).sample_text,
            });
            if (data.rows.item(j).isset == 1) {
              this.authservice.fontFamilyTamil = data.rows.item(j).font_family;
              selectedTamil = data.rows.item(j).id;
              selectedFontNameTamil = data.rows.item(j).sample_text;
            }
          } else {
            this.fontListEnglish.push({
              id: data.rows.item(j).id,
              isset: data.rows.item(j).isset,
              font_family: data.rows.item(j).font_family,
              font_text: data.rows.item(j).sample_text,
            });
            if (data.rows.item(j).isset == 1) {
              this.authservice.fontFamilyEnglish =
                data.rows.item(j).font_family;
              selectedEnglish = data.rows.item(j).id;
              selectedFontNameEnglish = data.rows.item(j).sample_text;
            }
          }
        }
        if (this.authservice.defaultBibleLanguage.toUpperCase() == 'TAMIL') {
          this.fontList = [];
          this.fontList = this.fontListTamil;
          this.selectedFont = selectedTamil;
          this.selectedFontName = selectedFontNameTamil;
        } else {
          this.fontList = [];
          this.fontList = this.fontListEnglish;
          this.selectedFont = selectedEnglish;
          this.selectedFontName = selectedFontNameEnglish;
        }
      });

    setTimeout(() => {
      this.selectedFontRefreshed = true;
    }, 400);
  }
  setSelectedFont(selectedValue: any) {
    var selectedFont = selectedValue.currentTarget.value;
    this.selectedFontName = selectedValue.currentTarget.text;

    this.database
      .executeSql(
        "update fonts set isset = '0' where language='" +
          this.authservice.defaultBibleLanguage +
          "'",
        []
      )
      .then((data) => {
        this.database
          .executeSql("update fonts set isset = '1' where id = ? ", [
            selectedFont,
          ])
          .then((data) => {
            this.database
              .executeSql('select * from  fonts  where id = ? ', [selectedFont])
              .then((data) => {
                if (this.authservice.defaultBibleLanguage == 'Tamil') {
                  this.authservice.fontFamilyTamil =
                    data.rows.item(0).font_family;
                  this.authservice.globalfont = data.rows.item(0).font_family;
                } else {
                  this.authservice.fontFamilyEnglish =
                    data.rows.item(0).font_family;
                  this.authservice.globalfont = data.rows.item(0).font_family;
                }
              });
          });
      });
  }
  onChangeSize(obj) {
    this.authservice.textSize = obj.currentTarget.value;

    var qry =
      "update config set value = '" +
      obj.currentTarget.value +
      "' where caption ='FONTSIZE'";

    this.database.executeSql(qry, []).then((data) => {});
  }
  setHighlight(color) {
    // For compare page, disallow highlighting completely
    if (this.authservice.currentPage == 'COMPARE') {
      this.hidedrawermenu();
      return; // Exit the method early
    }

    var qry;
    if (this.authservice.currentPage == 'READ') {
      for (var i = 0; i < this.authservice.verseList.length; i++) {
        if (this.authservice.verseList[i].isSelected) {
          this.authservice.verseList[i].textHighlight = 'color' + color;
          qry =
            "update vers set textHighlight='" +
            'color' +
            color +
            "', highlightOn=CURRENT_TIMESTAMP where vid=" +
            this.authservice.verseList[i].vid;
          this.database.executeSql(qry, []).then((data) => {});
        }
      }
      for (var i = 0; i < this.authservice.verseList.length; i++) {
        this.authservice.verseList[i].isSelected = 0;
      }
      this.authservice.dataLoadedCompare = 0;
    } else {
      for (var i = 0; i < this.authservice.verseListCompare.length; i++) {
        if (this.authservice.verseListCompare[i].isSelected) {
          this.authservice.verseListCompare[i].textHighlight = 'color' + color;
          qry =
            "update vers set textHighlight='" +
            'color' +
            color +
            "', highlightOn=CURRENT_TIMESTAMP where vid=" +
            this.authservice.verseListCompare[i].vid;
          this.database.executeSql(qry, []).then((data) => {});
        }
      }
      for (var i = 0; i < this.authservice.verseListCompare.length; i++) {
        this.authservice.verseListCompare[i].isSelected = 0;
      }
    }
    this.authservice.dataLoaded = 0;
    this.hidedrawermenu();
  }
  removeHighlight(color) {
    var qry;
    if (this.authservice.currentPage == 'READ') {
      for (var i = 0; i < this.authservice.verseList.length; i++) {
        if (
          this.authservice.verseList[i].isSelected &&
          this.authservice.verseList[i].textHighlight == 'color' + color
        ) {
          this.authservice.verseList[i].textHighlight = '';
          if (color == 1) this.colorshow1 = 'hide';
          else if (color == 2) this.colorshow2 = 'hide';
          else if (color == 3) this.colorshow3 = 'hide';
          else if (color == 4) this.colorshow4 = 'hide';
          else if (color == 5) this.colorshow5 = 'hide';
          else if (color == 6) this.colorshow6 = 'hide';
          else if (color == 7) this.colorshow7 = 'hide';
          else if (color == 8) this.colorshow8 = 'hide';
          else if (color == 9) this.colorshow9 = 'hide';
          else if (color == 10) this.colorshow10 = 'hide';
          qry =
            "update vers set textHighlight='' where vid=" +
            this.authservice.verseList[i].vid;
          this.database.executeSql(qry, []).then((data) => {});
        }
      }
      this.authservice.dataLoadedCompare = 0;
    } else {
      for (var i = 0; i < this.authservice.verseListCompare.length; i++) {
        if (
          this.authservice.verseListCompare[i].isSelected &&
          this.authservice.verseListCompare[i].textHighlight == 'color' + color
        ) {
          this.authservice.verseListCompare[i].textHighlight = '';
          if (color == 1) this.colorshow1 = 'hide';
          else if (color == 2) this.colorshow2 = 'hide';
          else if (color == 3) this.colorshow3 = 'hide';
          else if (color == 4) this.colorshow4 = 'hide';
          else if (color == 5) this.colorshow5 = 'hide';
          else if (color == 6) this.colorshow6 = 'hide';
          else if (color == 7) this.colorshow7 = 'hide';
          else if (color == 8) this.colorshow8 = 'hide';
          else if (color == 9) this.colorshow9 = 'hide';
          else if (color == 10) this.colorshow10 = 'hide';
          qry =
            "update vers set textHighlight='' where vid=" +
            this.authservice.verseListCompare[i].vid;
          this.database.executeSql(qry, []).then((data) => {});
        }
      }
    }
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
  setSelectedLinespacing(selectedValue: any) {
    var qry =
      "update config set value = '" +
      selectedValue.currentTarget.value +
      "' where id=10";
    this.database.executeSql(qry, []);

    this.authservice.lineSpacing = selectedValue.currentTarget.value;
  }
  setSelectedVerseSize(selectedValue: any) {
    var qry =
      "update config set value = '" +
      selectedValue.currentTarget.value +
      "' where id=9";
    this.database.executeSql(qry, []);

    this.authservice.verseNumberSize = selectedValue.currentTarget.value;
  }
  setSelectedVerseSpacing(selectedValue: any) {
    var qry =
      "update config set value = '" +
      selectedValue.currentTarget.value +
      "' where id=14";
    this.database.executeSql(qry, []);

    this.authservice.verseSpacing = selectedValue.currentTarget.value;
  }
  // Modified shareContent method to prevent duplicate toasts
  shareContent(mode) {
    var shareText = '';
    var bookname;
    var cnumber;
    var vnumber;

    if (this.authservice.paragraphMode == 0) {
      if (this.authservice.currentPage == 'READ') {
        // READ page logic remains the same
        for (var i = 0; i < this.authservice.verseList.length; i++) {
          if (this.authservice.verseList[i].isSelected) {
            shareText +=
              this.authservice.verseList[i].vnumber +
              '. ' +
              this.authservice.verseList[i].verse +
              '\n';
            bookname = this.authservice.verseList[i].bookname;
            this.authservice.verseList[i].isSelected = false;
          }
        }
        shareText = shareText.split('&quot;').join('"');
        shareText = shareText.split('&apos;').join("'");
        shareText = shareText.split('#').join('');
        shareText = shareText.split('$').join('');
        shareText = shareText.split('␢').join('');
        shareText = shareText.split('⒫').join('');
        shareText = shareText.split('⒯').join('');
        shareText = shareText.split('ṟ').join('');
        shareText = shareText.split('Ṟ').join('');
        shareText = shareText.split('ḇ').join('');
        shareText = shareText.split('Ḇ').join('');
        shareText = shareText.split('[').join('');
        shareText = shareText.split(']').join('');

        shareText =
          bookname +
          ' ' +
          this.authservice.defaultChapterNumber +
          '\n\n' +
          shareText +
          '\n\nShared via Viviliam\nhttps://app.viviliam.com';
      } else {
        // COMPARE page - use the formatted text with version information
        if (this.authservice.selectedVerseTextForCopy) {
          // Use the pre-formatted text that includes version information
          shareText = this.authservice.selectedVerseTextForCopy;
        } else {
          // Fallback to old method if formatted text is not available
          var versenumber;
          for (var i = 0; i < this.authservice.verseListCompare.length; i++) {
            if (this.authservice.verseListCompare[i].isSelected) {
              versenumber = this.authservice.verseListCompare[i].vnumber;
              const versionTitle = this.authservice.verseListCompare[i].title;

              // Extract plain text from HTML
              const tempDiv = document.createElement('div');
              tempDiv.innerHTML =
                this.authservice.verseListCompare[i].verseData;
              const plainText = tempDiv.textContent || tempDiv.innerText || '';

              // Format with version information
              shareText += `[${versionTitle}] ${this.authservice.verseListCompare[i].bookname} ${this.authservice.defaultChapterNumber}:${versenumber} ${plainText}\n`;

              this.authservice.verseListCompare[i].isSelected = false;
            }
          }
        }

        // Clean up text
        shareText = shareText.split('&quot;').join('"');
        shareText = shareText.split('&apos;').join("'");
        shareText = shareText.split('#').join('');
        shareText = shareText.split('$').join('');
        shareText = shareText.split('␢').join('');
        shareText = shareText.split('⒫').join('');
        shareText = shareText.split('⒯').join('');
        shareText = shareText.split('ṟ').join('');
        shareText = shareText.split('Ṟ').join('');
        shareText = shareText.split('ḇ').join('');
        shareText = shareText.split('Ḇ').join('');
        shareText = shareText.split('[').join('');
        shareText = shareText.split(']').join('');

        // Add footer
        shareText += '\n\nShared via Viviliam\nhttps://app.viviliam.com';

        // Clear selected verses for compare page
        for (var i = 0; i < this.authservice.verseListCompare.length; i++) {
          this.authservice.verseListCompare[i].isSelected = false;
        }
      }

      if (mode == 'SHARE') {
        // Use Capacitor Share plugin instead of Cordova social sharing
        this.socialSharing
          .share({
            text: shareText,
            title: 'Viviliam',
          })
          .catch((err) => {
            console.error('Error sharing content:', err);
          });
      } else {
        Clipboard.write({
          string: shareText,
        }).then(() => {
          // Show toast notification with Capacitor Toast
          Toast.show({
            text: 'Copied to clipboard',
            duration: 'short',
            position: 'center',
          });
        });
      }
      this.authservice.selection = false;
    } else {
      // Paragraph mode: verseData is the whole chapter as HTML, so extract the text first
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = this.authservice.verseList[0].verseData;
      // Keep verse numbers apart from the verse text
      tempDiv.querySelectorAll('.versno').forEach((el) => el.append(' '));
      shareText = tempDiv.textContent || '';

      shareText = shareText.split('#').join('');
      shareText = shareText.split('$').join('');
      shareText = shareText.split('␢').join('');
      shareText = shareText.split('⒫').join('');
      shareText = shareText.split('⒯').join('');
      shareText = shareText.split('ṟ').join('');
      shareText = shareText.split('Ṟ').join('');
      shareText = shareText.split('ḇ').join('');
      shareText = shareText.split('Ḇ').join('');
      shareText = shareText.split('[').join('');
      shareText = shareText.split(']').join('');
      // The HTML pads verses with &nbsp;
      shareText = shareText.replace(/[  ]+/g, ' ').trim();

      shareText += '\n\nShared via Viviliam\nhttps://app.viviliam.com';

      if (mode == 'SHARE') {
        // Use Capacitor Share plugin instead of Cordova social sharing
        this.socialSharing
          .share({
            text: shareText,
            title: 'Viviliam',
          })
          .catch((err) => {
            console.error('Error sharing content:', err);
          });
      } else {
        Clipboard.write({
          string: shareText,
        }).then(() => {
          // Show toast notification with Capacitor Toast
          Toast.show({
            text: 'Copied to clipboard',
            duration: 'short',
            position: 'center',
          });
        });
      }
      this.authservice.selection = false;
    }

    this.drawer = 'drawerhide';
    this.drawer_fonts = 'drawer-font-hide';
    this.drawer_read = 'drawer-read-hide';
    this.read_popovermenu = 'read-popovermenu-hide';
    for (var i = 0; i < this.authservice.verseList.length; i++) {
      this.authservice.verseList[i].isSelected = 0;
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
    var qry =
      "update config set value = '" +
      selectedValue.currentTarget.value +
      "' where id=8";
    this.database.executeSql(qry, []);

    this.authservice.versenumberShow = selectedValue.currentTarget.value;
  }

  setSelectedParagraphMode(selectedValue: any) {
    var qry =
      "update config set value = '" +
      selectedValue.currentTarget.value +
      "' where id=4";
    this.database.executeSql(qry, []);

    this.authservice.paragraphMode = selectedValue.currentTarget.value;
  }
  hideAudioPanel() {
    this.audio_panel = 'audio-panel-hide';
    this.hideControls();
  }
  readAloud() {
    if (this.isTextSpanAvailable == 1) {
      if (this.readaloud_options == 'readaloud-options-hide') {
        this.readaloud_options = 'readaloud-options-show';
        this.speed_options = 'speed-options-hide';
        this.timer_options = 'timer-options-hide';
      } else this.readaloud_options = 'readaloud-options-hide';
    }
  }
  showTimer() {
    if (this.timer_options == 'timer-options-hide') {
      this.timer_options = 'timer-options-show';
      this.speed_options = 'speed-options-hide';
      this.readaloud_options = 'readaloud-options-hide';
    } else this.timer_options = 'timer-options-hide';
  }
  playSpead() {
    if (this.speed_options == 'speed-options-hide') {
      this.speed_options = 'speed-options-show';
      this.readaloud_options = 'readaloud-options-hide';
      this.timer_options = 'timer-options-hide';
    } else this.speed_options = 'speed-options-hide';
  }
  hideControls() {
    this.speed_options = 'speed-options-hide';
    this.readaloud_options = 'readaloud-options-hide';
    this.timer_options = 'timer-options-hide';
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
        const newAudioURL =
          'https://api.viviliam.com/assets/voiceover/' +
          this.authservice.defaultBibleId +
          '_' +
          this.authservice.defaultBibleVersionText +
          '/' +
          this.authservice.defaultBibleId +
          '_' +
          this.authservice.defaultBookNumber +
          '_' +
          this.authservice.defaultChapterNumber +
          '.mp3';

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
          } else {
            if (force === 1) {
              this.resetAudioState();
            }
          }
        }, 500);

        return; // Skip fetching timespan
      }

      // Proceed with initialization and fetch timespan
      fetch(
        'https://api.viviliam.com/assets/voiceover/' +
          this.authservice.defaultBibleId +
          '_' +
          this.authservice.defaultBibleVersionText +
          '/' +
          this.authservice.defaultBibleId +
          '_' +
          this.authservice.defaultBookNumber +
          '_' +
          this.authservice.defaultChapterNumber +
          '.json'
      )
        .then((res) => res.json())
        .then((json) => {
          this.timeSpan = json;
          this.timeSpanBook = this.authservice.defaultBookNumber;
          this.timeSpanChapter = this.authservice.defaultChapterNumber;
          this.voiceOverLength = this.timeSpan.length;
          this.isTextSpanAvailable = this.voiceOverLength > 0 ? 1 : 0;

          // Only change audio source if it's not already set to the current chapter
          const newAudioURL =
            'https://api.viviliam.com/assets/voiceover/' +
            this.authservice.defaultBibleId +
            '_' +
            this.authservice.defaultBibleVersionText +
            '/' +
            this.authservice.defaultBibleId +
            '_' +
            this.authservice.defaultBookNumber +
            '_' +
            this.authservice.defaultChapterNumber +
            '.mp3';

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
            } else {
              // Don't reset audio state if we're not restarting
              if (force === 1) {
                this.resetAudioState();
              }
            }
          }, 500);
        })
        .catch((e) => {
          console.error('Error loading JSON timespan data:', e);
          this.isTextSpanAvailable = 0;
          this.voiceOverStarted = 0;
          this.voiceOverState = 0;
          this.audioplaying = 'voiceover_notplaying';

          // Only change audio source if it's not already set
          const newAudioURL =
            'https://api.viviliam.com/assets/voiceover/' +
            this.authservice.defaultBibleId +
            '_' +
            this.authservice.defaultBibleVersionText +
            '/' +
            this.authservice.defaultBibleId +
            '_' +
            this.authservice.defaultBookNumber +
            '_' +
            this.authservice.defaultChapterNumber +
            '.mp3';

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
            } else {
              // Don't reset audio state if we're not restarting
              if (force === 1) {
                this.resetAudioState();
              }
            }
          }, 500);
        });
    }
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
            if (this.timer_counter_check - this.chapterPlayed > 1)
              this.timer_selected =
                (this.timer_counter_check - this.chapterPlayed).toString() +
                ' Chapters';
            else
              this.timer_selected =
                (this.timer_counter_check - this.chapterPlayed).toString() +
                ' Chapter';
          }
        }
      }
      if (this.navigateToNextVers == 1 || this.navigateToPreviousVers == 1) {
        this.audioCurrentTimeSeconds = 0;
        this.audioDuration = '';
        this.audioCurrentTime = '0:00';
        this.audioState = 'NOTSTARTED';
        this.audio.nativeElement.currentTime = 0;
        this.audioid = '';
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
    } else {
      var hours = Math.floor(sec / 3600); // get hours
      var minutes = Math.floor((sec - hours * 3600) / 60); // get minutes
      var seconds = Math.floor(sec - hours * 3600 - minutes * 60); //  get seconds
      var hoursOut, minutesOut, secondsOut;
      hoursOut = hours;
      minutesOut = minutes;
      secondsOut = seconds;
      // add 0 if value < 10; Example: 2 => 02
      if (hours < 10) {
        hoursOut = '0' + hours;
      }
      if (minutes < 10) {
        minutesOut = '0' + minutes;
      }
      if (seconds < 10) {
        secondsOut = '0' + seconds;
      }
      if (hours == 0) {
        hoursOut = '';
      }
      return minutesOut + ':' + secondsOut; // Return is HH : MM : SS
    }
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
    if (this.navInprogress == 0) {
      this.audioCurrentTimeSeconds = 0;
      this.audioCurrentTime = '0:00';
      this.audioDuration = '';
      this.audioState = 'NOTSTARTED';
      this.audio.nativeElement.currentTime = 0;
      this.audioid = '';
      this.resetAudioState();
      this.navigateToPreviousVers = 0;
      this.navigateToNextVers = 1;
      // Don't set navInprogress here - let the progress monitor set it
      // this.navInprogress = 1;
    }
  }
  doNavigatePrevious() {
    if (this.navInprogress == 0) {
      this.audioCurrentTimeSeconds = 0;
      this.audioCurrentTime = '0:00';
      this.audioDuration = '';
      this.audioState = 'NOTSTARTED';
      this.audio.nativeElement.currentTime = 0;
      this.audioid = '';
      this.resetAudioState();
      this.navigateToPreviousVers = 1;
      this.navigateToNextVers = 0;
      // Don't set navInprogress here - let the progress monitor set it
      // this.navInprogress = 1;
    }
  }
  closeAudio() {
    this.PauseAudio();
    this.audio_panel = 'audio-panel-hide';
    this.audioState = 'NOTSTARTED';
    this.audio.nativeElement.currentTime = 0;
    this.audioCurrentTimeSeconds = 0;
    this.audioCurrentTime = '0:00';
    this.audioDuration = '';
    this.audioid = '';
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
    if (
      this.audio.nativeElement.duration - this.audio.nativeElement.currentTime >
      s
    ) {
      this.audio.nativeElement.currentTime += s;
      this.audioCurrentTimeSeconds =
        (this.audio.nativeElement.currentTime * this.audioMaxLengthDummy) /
        this.audioMaxLength;
    } else {
      this.audio.nativeElement.currentTime = this.audio.nativeElement.duration;
      this.audioCurrentTimeSeconds =
        (this.audio.nativeElement.currentTime * this.audioMaxLengthDummy) /
        this.audioMaxLength;
    }
  }
  skipBackward(s) {
    if (this.audio.nativeElement.currentTime > s) {
      this.audio.nativeElement.currentTime -= s;
    } else {
      this.audio.nativeElement.currentTime = 0;
    }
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
    var selectedBibleText;
    for (var i = 0; i < this.bibleList.length; i++) {
      if (this.bibleList[i].id == bibleIdParam) {
        selectedBibleText = this.bibleList[i].title;
        break;
      }
    }
    return selectedBibleText;
  }
  public getSelectedCategory(selectedCategoryParam) {
    var selectedCategoryText;
    for (var i = 0; i < this.categoryList.length; i++) {
      if (this.categoryList[i].id == selectedCategoryParam) {
        selectedCategoryText = this.categoryList[i].title;
        break;
      }
    }
    return selectedCategoryText;
  }

  public getSelectedBookFrom(selectedCategoryParam) {
    var selectedBookFrom = 'Book From';
    for (var i = 0; i < this.booksFrom.length; i++) {
      if (this.booksFrom[i].bnumber == selectedCategoryParam) {
        selectedBookFrom =
          this.selectedLanguage == 'T'
            ? this.booksFrom[i].fullname_tamil
            : this.booksFrom[i].fullname_english;
        break;
      }
    }
    return selectedBookFrom;
  }
  public getSelectedBookTo(selectedCategoryParam) {
    var selectedBookTo = 'Book To';
    if (selectedCategoryParam == 1000) {
      selectedBookTo =
        this.selectedLanguage == 'T'
          ? this.booksTo[this.booksTo.length - 1].fullname_tamil
          : this.booksTo[this.booksTo.length - 1].fullname_english;
    }

    for (var i = 0; i < this.booksTo.length; i++) {
      if (this.booksTo[i].bnumber == selectedCategoryParam) {
        selectedBookTo =
          this.selectedLanguage == 'T'
            ? this.booksTo[i].fullname_tamil
            : this.booksTo[i].fullname_english;
        break;
      }
    }
    return selectedBookTo;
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

    if (!this.database) {
      // Create database connection if it doesn't exist yet
      this.databaseService
        .create({
          name: 'viviliam.db',
          location: 'default',
        })
        .then((db: DatabaseConnection) => {
          this.database = db;
          this.lastReadingPositionRetryCount = 0;
          // Now that we have the database, load the reading position
          this.authservice
            .loadLastReadingPosition(this.database)
            .catch((error) => {
              console.error('Error loading last reading position:', error);
            });
        })
        .catch((error) => {
          console.error('Error creating database connection:', error);
        });
    } else {
      // Database connection already exists, load reading position
      this.lastReadingPositionRetryCount = 0;
      this.authservice
        .loadLastReadingPosition(this.database)
        .catch((error) => {
          console.error('Error loading last reading position:', error);
        });
    }
  }

  // Save current reading state
  saveCurrentReadingState() {
    if (!this.database) {
      console.error('Cannot save reading state: database not initialized');
      return;
    }

    // Only save if we're on the read page
    if (this.authservice.currentPage === 'READ') {
      let qry1 =
        "update config set value='" +
        this.authservice.defaultBibleId +
        "' where id = 15;";
      let qry2 =
        "update config set value='" +
        this.authservice.defaultBookNumber +
        "' where id = 16;";
      let qry3 =
        "update config set value='" +
        this.authservice.defaultChapterNumber +
        "' where id = 17;";
      let qry4 =
        "update config set value='" +
        this.authservice.defaultBibleVersionText +
        "' where id = 18;";
      let qry5 =
        "update config set value='" +
        this.authservice.lastread_versescroll +
        "' where id = 19;";
      let qry6 =
        "update config set value='" +
        this.authservice.defaultVersNumber +
        "' where id = 20;";

      // Execute all queries to ensure state is fully saved
      this.database
        .executeSql(qry1, [])
        .then(() => this.database.executeSql(qry2, []))
        .then(() => this.database.executeSql(qry3, []))
        .then(() => this.database.executeSql(qry4, []))
        .then(() => this.database.executeSql(qry5, []))
        .then(() => this.database.executeSql(qry6, []))
        .catch((e) =>
          console.error('Error saving reading state:', JSON.stringify(e))
        );
    }
  }
}

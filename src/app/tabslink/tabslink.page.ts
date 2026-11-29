import { Component, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { addIcons } from "ionicons";
import { homeOutline, bookOutline, gridOutline, search, menu } from "ionicons/icons";
import { IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel } from "@ionic/angular/standalone";

@Component({
  selector: 'app-tabslink',
  templateUrl: './tabslink.page.html',
  styleUrls: ['./tabslink.page.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true,
  imports: [FormsModule, IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
})
export class TabslinkPage {
  constructor() {
    addIcons({ homeOutline, bookOutline, gridOutline, search, menu });
  }
}

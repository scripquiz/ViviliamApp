import { Component, ChangeDetectionStrategy, inject } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { NavController } from '@ionic/angular/standalone';
import { AuthserviceProvider } from 'src/providers/authservice/authservice';
import { IonLoaderService } from '../ion-loader.service';
import { addIcons } from "ionicons";
import { arrowBackOutline } from "ionicons/icons";
import { IonHeader, IonToolbar, IonTitle, IonButtons, IonIcon, IonContent } from "@ionic/angular/standalone";

@Component({
  selector: 'app-more-private-policy',
  templateUrl: './more-private-policy.page.html',
  styleUrls: ['./more-private-policy.page.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true,
  imports: [FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonIcon, IonContent],
})
export class MorePrivatePolicyPage {
  private ionLoaderService = inject(IonLoaderService);
  private navctrl = inject(NavController);
  private authservice = inject(AuthserviceProvider);

  navBack() {
    this.navctrl.back();
  }
  openPage(url: string) {
    window.open(url, '_blank');
  }
  // openPage(url, objThis)
  openMoreHelp() {
    var params = 'notifications';
    this.authservice.execute_api(params, this.checkforresponse, this);
    this.ionLoaderService.simpleLoader('Connecting...');
  }
  checkforresponse(status, _objAllData, objThis) {
    objThis.ionLoaderService.dismissLoader();
    if (status) {
      objThis.openPage('https://app.viviliam.com/privacy');
    } else {
      objThis.ionLoaderService.dismissLoader();
      objThis.authservice.showAlert(
        '',
        '',
        objThis.authservice.serverDownMessage
      );
    }
  }

  constructor() {
    addIcons({ arrowBackOutline });
  }
}

import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonList,
  IonItem,
  IonLabel,
  IonBadge,
  IonIcon
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { bookOutline, lockClosedOutline, personOutline, refreshOutline, alertCircleOutline, checkmarkDoneOutline, listOutline, peopleCircleOutline, gridOutline, logOutOutline, syncOutline, micOutline, swapHorizontalOutline, addCircleOutline, shieldCheckmarkOutline, desktopOutline, videocamOutline, statsChartOutline, barChartOutline, colorPaletteOutline, funnelOutline, notificationsOutline, saveOutline, sparklesOutline, accessibilityOutline, brushOutline, listCircleOutline, timeOutline, filterOutline, mailOutline, serverOutline, archiveOutline, calendarOutline, cloudDoneOutline, rocketOutline, hardwareChipOutline, contrastOutline, linkOutline, calculatorOutline, peopleOutline, buildOutline, colorWandOutline, bugOutline, personCircleOutline, documentTextOutline, openOutline, copyOutline, arrowBackOutline, phonePortraitOutline, checkmarkCircleOutline, createOutline, flaskOutline } from 'ionicons/icons';

@Component({
  selector: 'app-changelog',
  templateUrl: './changelog.page.html',
  styleUrls: ['./changelog.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonList,
    IonItem,
    IonLabel,
    IonBadge,
    IonIcon,
    FormsModule
  ]
})
export class ChangelogPage implements OnInit {

  constructor() {
    addIcons({ peopleCircleOutline, checkmarkDoneOutline, sparklesOutline, syncOutline, refreshOutline, shieldCheckmarkOutline, accessibilityOutline, brushOutline, notificationsOutline, saveOutline, colorPaletteOutline, funnelOutline, barChartOutline, statsChartOutline, listOutline, lockClosedOutline, personOutline, gridOutline, listCircleOutline, timeOutline, filterOutline, mailOutline, serverOutline, archiveOutline, calendarOutline, cloudDoneOutline, rocketOutline, hardwareChipOutline, contrastOutline, linkOutline, calculatorOutline, swapHorizontalOutline, bookOutline, peopleOutline, buildOutline, colorWandOutline, bugOutline, personCircleOutline, documentTextOutline, openOutline, copyOutline, arrowBackOutline, alertCircleOutline, desktopOutline, addCircleOutline, micOutline, logOutOutline, phonePortraitOutline, checkmarkCircleOutline, createOutline, flaskOutline, videocamOutline });
  }

  ngOnInit() {
  }

}

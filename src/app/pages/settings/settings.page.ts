import { UserMenuComponent } from '../../shared/components/user-menu/user-menu.component';
import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonButtons,
  IonBackButton,
  IonList,
  IonItem,
  IonSelect,
  IonSelectOption,
  IonIcon
} from '@ionic/angular/standalone';
import { ThemeService, ThemeMode, ColorTheme } from '../../shared/services/theme.service';
import { addIcons } from 'ionicons';
import { colorPaletteOutline, brushOutline } from 'ionicons/icons';
import { TimeSlotsManagerComponent } from './components/time-slots-manager/time-slots-manager.component';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.page.html',
  styleUrls: ['./settings.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    UserMenuComponent,
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonList,
    IonItem,
    IonSelect,
    IonSelectOption,
    IonIcon,
    FormsModule,
    TimeSlotsManagerComponent
  ]
})
export class SettingsPage {
  private themeService = inject(ThemeService);

  constructor() {
    addIcons({ colorPaletteOutline, brushOutline });
  }

  get currentTheme(): ThemeMode {
    return this.themeService.currentTheme();
  }

  get currentColorTheme(): ColorTheme {
    return this.themeService.currentColorTheme();
  }

  onThemeChange(event: any) {
    const newTheme = event.detail.value as ThemeMode;
    this.themeService.setTheme(newTheme);
  }

  onColorThemeChange(event: any) {
    const newColor = event.detail.value as ColorTheme;
    this.themeService.setColorTheme(newColor);
  }
}

import { Component, Injector, OnInit, inject, runInInjectionContext, ChangeDetectionStrategy } from '@angular/core';
import { IonApp, IonRouterOutlet, ToastController } from '@ionic/angular/standalone';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs/operators';
import { Router } from '@angular/router';
import { Auth, onAuthStateChanged } from '@angular/fire/auth';
import { ClassiService } from './pages/classes/services/classi.service';
import { UsersService } from './shared/services/users.service';
import { ActivitiesService } from './pages/activities/services/activities.service';
import { Messaging, getToken } from '@angular/fire/messaging';
import { environment } from 'src/environments/environment';
import { LocalLockService } from './shared/services/local-lock.service';
import { ThemeService } from './shared/services/theme.service';

/**
 * Componente principale dell'applicazione.
 * Gestisce l'inizializzazione e il monitoraggio dello stato di autenticazione dell'utente per il routing automatico.
 */
@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent implements OnInit {
  private auth = inject(Auth);
  private messaging = inject(Messaging);
  private injector = inject(Injector);
  private swUpdate = inject(SwUpdate);
  private toastController = inject(ToastController);
  private themeService = inject(ThemeService);

  constructor(
    private router: Router,
    private classiService: ClassiService,
    private usersService: UsersService,
    private activitiesService: ActivitiesService,
    private localLockService: LocalLockService
  ) {
    this.setupAuthListener();
  }

  ngOnInit() {
    this.themeService.initializeTheme();
    this.checkUpdate();
  }

  private setupAuthListener() {
    onAuthStateChanged(this.auth, async (user) => {
      const currentUrl = this.router.url;

      // Allow access to reset-password page regardless of auth state
      if (currentUrl.includes('reset-password')) {
        return;
      }

      if (!user) {
        // Se l'utente non è autenticato, reindirizza alla pagina di login
        if (!currentUrl.includes('login')) {
          this.router.navigate(['/login']);
        }
      }
      else {
        // Se l'utente è autenticato, controlla se l'app è bloccata localmente
        if (this.localLockService.isLocked()) {
          if (!currentUrl.includes('lock-screen')) {
            this.router.navigate(['/lock-screen']);
          }
          return; // Stop further processing if locked
        }

        // Se l'utente è autenticato e non bloccato, reindirizza alla dashboard se necessario
        if (!currentUrl.includes('dashboard') && currentUrl === '/login') {
          this.router.navigate(['/dashboard']);
        }

        try {
          // Request permission and get token
          const token = await runInInjectionContext(this.injector, () =>
            getToken(this.messaging, {
              vapidKey: (environment.firebaseConfig as any).vapidKey
            })
          );

          if (token) {
            console.log('FCM Token:', token);
            await this.usersService.updateUserFcmToken(user.uid, token);
          }
        } catch (error) {
          console.error('Error getting FCM token:', error);
        }
      }
    });
  }

  private async checkUpdate() {
    if (this.swUpdate.isEnabled) {
      this.swUpdate.versionUpdates.pipe(
        filter((evt): evt is VersionReadyEvent => evt.type === 'VERSION_READY')
      ).subscribe(async () => {
        const toast = await this.toastController.create({
          message: 'È disponibile una nuova versione dell\'app!',
          duration: 10000,
          position: 'top',
          buttons: [
            {
              text: 'Aggiorna',
              role: 'info',
              handler: () => {
                document.location.reload();
              }
            }
          ]
        });
        await toast.present();
      });

      try {
        await this.swUpdate.checkForUpdate();
      } catch (err) {
        console.error('Errore durante il controllo degli aggiornamenti:', err);
      }
    }
  }
}

import { Component, inject, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { form, schema, required, email, minLength, FormField, FormRoot } from '@angular/forms/signals';
import { IonContent, IonHeader, IonTitle, IonToolbar, IonItem, IonInput, IonButton, IonInputPasswordToggle, IonCard, IonCardContent, IonIcon, IonText } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { mailOutline, lockClosedOutline, logInOutline, personAddOutline, helpCircleOutline } from 'ionicons/icons';
import { Router, RouterModule } from '@angular/router';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { LocalLockService } from 'src/app/shared/services/local-lock.service';
import { AuthService } from 'src/app/shared/services/auth.service';
import { formatDbError } from 'src/app/shared/utils/db-error.util';

/**
 * Pagina di login.
 * Gestisce l'autenticazione tramite email e password utilizzando Firebase Auth.
 */
@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonButton,
    IonInput,
    IonItem,
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    RouterModule,
    IonInputPasswordToggle,
    IonCard,
    IonCardContent,
    IonIcon,
    IonText,
    FormField,
    FormRoot
  ]
})
export class LoginPage implements OnInit {
  private readonly router = inject(Router);
  private readonly $toaster = inject(ToasterService);
  private readonly localLockService = inject(LocalLockService);
  public readonly authService = inject(AuthService);

  loginModel = signal({ email: '', password: '' });

  loginForm = form(this.loginModel, schema((s) => {
    required(s.email);
    email(s.email);
    required(s.password);
    minLength(s.password, 8);
  }));

  error = signal<boolean>(false);
  errorMessage = signal<string>('');

  constructor() {
    addIcons({ mailOutline, lockClosedOutline, logInOutline, personAddOutline, helpCircleOutline });
  }

  ngOnInit() {}

  login() {
    const { email, password } = this.loginModel();

    if (!email || !password || password.length < 8) {
      this.$toaster.presentToast({ message: 'Credenziali non valide (password min 8)', position: 'top' });
      return;
    }

    this.authService
      .signInWithEmailAndPassword(email, password)
      .then((data) => {
        if (data) {
          this.error.set(false);
          this.errorMessage.set('');
          this.localLockService.setupPassword(password);
          this.router.navigate(['/dashboard']);
        } else {
          this.$toaster.presentToast({ message: 'Accesso non riuscito: riprova.', duration: 3500, position: 'top' }, 'danger');
        }
      })
      .catch((error: unknown) => {
        const formatted = formatDbError(error, 'Errore di accesso');
        console.error(error);
        this.$toaster.presentToast({ message: formatted, duration: 4000, position: 'bottom' }, 'danger');
        this.error.set(true);
        this.errorMessage.set(formatted);
      });
  }
}

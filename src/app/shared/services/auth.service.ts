import { Injectable, Injector, inject, runInInjectionContext } from '@angular/core';
import { Auth, User, authState, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, UserCredential } from '@angular/fire/auth';
import { Observable, firstValueFrom } from 'rxjs';

/**
 * Servizio per la gestione dell'autenticazione tramite @angular/fire/auth modulare.
 * Gestisce login, logout, stato utente e reset password rispettando l'Injection Context.
 */
@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly auth = inject(Auth);
  private readonly injector = inject(Injector);
  private readonly authState$ = authState(this.auth);

  /**
   * Effettua il login con email e password.
   */
  signInWithEmailAndPassword(email: string, password: string): Promise<UserCredential> {
    return runInInjectionContext(this.injector, () =>
      signInWithEmailAndPassword(this.auth, email, password)
    );
  }

  /**
   * Effettua il logout dell'utente corrente.
   */
  async logout(): Promise<void> {
    await runInInjectionContext(this.injector, () => signOut(this.auth));
  }

  /**
   * Restituisce un Observable dello stato di autenticazione dell'utente.
   */
  getUser(): Observable<User | null> {
    return this.authState$;
  }

  /**
   * Verifica se un utente è loggato in modo asincrono.
   */
  async isUserLogged(): Promise<boolean> {
    const user = await firstValueFrom(this.authState$);
    return !!user;
  }

  /**
   * Invia una email per il reset della password.
   */
  sendPasswordResetEmail(email: string): Promise<void> {
    return runInInjectionContext(this.injector, () =>
      sendPasswordResetEmail(this.auth, email)
    );
  }
}

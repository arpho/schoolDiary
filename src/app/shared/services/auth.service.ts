import { Injectable, inject } from '@angular/core';
import { Auth, User, authState, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, UserCredential } from '@angular/fire/auth';
import { Observable, firstValueFrom } from 'rxjs';

/**
 * Servizio per la gestione dell'autenticazione tramite @angular/fire/auth modulare.
 * Gestisce login, logout, stato utente e reset password.
 */
@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly auth = inject(Auth);

  /**
   * Effettua il login con email e password.
   */
  signInWithEmailAndPassword(email: string, password: string): Promise<UserCredential> {
    return signInWithEmailAndPassword(this.auth, email, password);
  }

  /**
   * Effettua il logout dell'utente corrente.
   */
  async logout(): Promise<void> {
    await signOut(this.auth);
  }

  /**
   * Restituisce un Observable dello stato di autenticazione dell'utente.
   */
  getUser(): Observable<User | null> {
    return authState(this.auth);
  }

  /**
   * Verifica se un utente è loggato in modo asincrono.
   */
  async isUserLogged(): Promise<boolean> {
    const user = await firstValueFrom(this.getUser());
    return !!user;
  }

  /**
   * Invia una email per il reset della password.
   */
  sendPasswordResetEmail(email: string): Promise<void> {
    return sendPasswordResetEmail(this.auth, email);
  }
}

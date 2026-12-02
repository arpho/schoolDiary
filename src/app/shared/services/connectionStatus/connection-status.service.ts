import { Injectable, OnDestroy, computed, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { ConnectionStatus } from '../../models/connectionStatus';

@Injectable({
  providedIn: 'root'
})
export class ConnectionStatusService implements OnDestroy {
  readonly status = signal<ConnectionStatus>(
    typeof navigator !== 'undefined' && navigator.onLine
      ? ConnectionStatus.Online
      : ConnectionStatus.Offline
  );

  readonly message = computed(() =>
    this.status() === ConnectionStatus.Online
      ? 'Back to online'
      : 'Connection lost! You are not connected to internet'
  );

  /** Observable mantenuto per retrocompatibilità */
  readonly connectionStatus$ = toObservable(this.status);

  private readonly onOnline = () => this.updateConnectionStatus(true);
  private readonly onOffline = () => this.updateConnectionStatus(false);

  constructor() {
    this.initializeConnectionEvents();
  }

  private initializeConnectionEvents(): void {
    if (typeof window === 'undefined') return;
    this.updateConnectionStatus(navigator.onLine);
    window.addEventListener('online', this.onOnline);
    window.addEventListener('offline', this.onOffline);
  }

  private updateConnectionStatus(isOnline: boolean): void {
    this.status.set(isOnline ? ConnectionStatus.Online : ConnectionStatus.Offline);
  }

  get connectionStatus(): ConnectionStatus {
    return this.status();
  }

  get connectionStatusMessage(): string {
    return this.message();
  }

  ngOnDestroy(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('online', this.onOnline);
    window.removeEventListener('offline', this.onOffline);
  }
}

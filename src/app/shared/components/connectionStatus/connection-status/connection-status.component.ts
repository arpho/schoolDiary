import {
  Component,
  ChangeDetectionStrategy,
  computed,
  inject
} from '@angular/core';

import { ConnectionStatus } from 'src/app/shared/models/connectionStatus';
import { IonIcon } from '@ionic/angular/standalone';
import { ConnectionStatusService } from 'src/app/shared/services/connectionStatus/connection-status.service';

/**
 * Componente che visualizza lo stato della connessione (Online/Offline) tramite Signal reattivi.
 */
@Component({
  selector: 'app-connection-status',
  standalone: true,
  imports: [IonIcon],
  template: `
    <div class="status-container">
      @if(isOnline()) {
        <ion-icon name="wifi" title="Online"></ion-icon>
      } @else {
        <ion-icon name="wifi-outline" title="Offline"></ion-icon>
      }
    </div>
  `,
  styles: [`
    .status-container {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border: 1px solid transparent;
      border-radius: 50%;
      background: rgba(var(--ion-color-primary-rgb), 0.1);
    }
    ion-icon {
      font-size: 20px;
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--ion-color-primary);
    }
    
    /* Stile per lo stato offline */
    :host-context(.ion-color-danger) ion-icon {
      color: var(--ion-color-danger);
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectionStatusComponent {
  readonly ConnectionStatus = ConnectionStatus;
  private readonly connectionStatusService = inject(ConnectionStatusService);

  readonly $connectionStatus = this.connectionStatusService.status;
  readonly isOnline = computed(() => this.$connectionStatus() === ConnectionStatus.Online);
}

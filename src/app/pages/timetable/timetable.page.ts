import { Component, OnInit, inject, signal, OnDestroy, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar, IonSpinner, IonText, IonIcon, ModalController, AlertController, IonFab, IonFabButton, IonButtons, IonButton, IonBackButton } from '@ionic/angular/standalone';
import { TimetableService } from './services/timetable.service';
import { UsersService } from 'src/app/shared/services/users.service';
import { TimetableModel } from './models/timetable.model';
import { QueryCondition } from 'src/app/shared/models/queryCondition';
import { TimetableToastUiComponent } from './components/timetable-toast-ui/timetable-toast-ui.component';
import { TimeslotDialogComponent } from './components/timeslot-dialog/timeslot-dialog.component';
import { AgendaService } from 'src/app/shared/services/agenda.service';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { formatDbError } from 'src/app/shared/utils/db-error.util';
import { AgendaEvent } from '../agenda/models/agendaEvent';
import { addIcons } from 'ionicons';
import { add, trash } from 'ionicons/icons';

@Component({
  selector: 'app-timetable',
  templateUrl: './timetable.page.html',
  styleUrls: ['./timetable.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, FormsModule, IonSpinner, IonText, IonIcon, TimetableToastUiComponent, IonFab, IonFabButton, IonButtons, IonButton, IonBackButton]
})
export class TimetablePage implements OnInit, OnDestroy {
  private timetableService = inject(TimetableService);
  private usersService = inject(UsersService);
  private agendaService = inject(AgendaService);

  timetable = signal<TimetableModel[]>([]);
  agendaEvents = signal<AgendaEvent[]>([]);
  loading = signal<boolean>(true);

  private unsubscribeTimetable: (() => void) | null = null;
  private unsubscribeAgenda: (() => void) | null = null;
  private modalController = inject(ModalController);
  private alertController = inject(AlertController);
  private toaster = inject(ToasterService);
  private dateRangeTimeout: any;

  constructor() {
    addIcons({ add, trash });
  }

  async ngOnInit() {
    const user = await this.usersService.getLoggedUser();
    if (user && user.key) {
      this.unsubscribeTimetable = this.timetableService.fetchTimetableListOnRealTime(
        (timetable) => {
          const slots = user.schoolTimeSlots || [];
          if (slots.length > 0) {
            // Ricalcola startTime e endTime dinamicamente in base a slotNames
            timetable.forEach(item => {
              if (item.slotNames && item.slotNames.length > 0) {
                const selectedSlots = item.slotNames.map(sn => slots.find(s => s.name === sn)).filter(s => !!s) as any[];
                if (selectedSlots.length > 0) {
                  selectedSlots.sort((a, b) => a.startTime.localeCompare(b.startTime));
                  item.startTime = selectedSlots[0].startTime;
                  item.endTime = selectedSlots[selectedSlots.length - 1].endTime;
                }
              }
            });
          }
          this.timetable.set(timetable);
          this.loading.set(false);
        },
        [new QueryCondition('teacherKey', '==', user.key)]
      );
    } else {
      this.loading.set(false);
    }
  }

  async onDateRangeChanged(event: {start: Date, end: Date}) {
    if (this.dateRangeTimeout) {
      clearTimeout(this.dateRangeTimeout);
    }

    this.dateRangeTimeout = setTimeout(async () => {
      const user = await this.usersService.getLoggedUser();
      if (!user || !user.classesKey || user.classesKey.length === 0) return;

      if (this.unsubscribeAgenda) {
        this.unsubscribeAgenda();
        this.unsubscribeAgenda = null;
      }

      const startStr = event.start.toISOString();
      const endStr = event.end.toISOString();

      this.unsubscribeAgenda = this.agendaService.getAgenda4targetedClassesOnrealtime(
         (events) => {
           this.agendaEvents.set(events);
         },
         [
           new QueryCondition('classKey', 'array-contains-any', user.classesKey),
           new QueryCondition('dataFine', '>=', startStr),
           new QueryCondition('dataFine', '<=', endStr)
         ]
      );
    }, 300);
  }

  ngOnDestroy() {
    if (this.unsubscribeTimetable) {
      this.unsubscribeTimetable();
    }
    if (this.unsubscribeAgenda) {
      this.unsubscribeAgenda();
    }
  }

  async onEventClick(item: TimetableModel | AgendaEvent) {
    if (item instanceof AgendaEvent || 'type' in item && !('day' in item)) {
        await this.openAgendaEventDialog(item as AgendaEvent);
    } else {
        await this.openTimeslotDialog(item as TimetableModel);
    }
  }

  async openAgendaEventDialog(event: AgendaEvent) {
    const modal = await this.modalController.create({
      component: (await import('../../shared/components/agenda-event-input/agenda-event-input.component')).AgendaEventInputComponent,
      componentProps: {
        event: event,
        classKey: event.classKey,
        teacherKey: event.teacherKey
      }
    });
    await modal.present();
  }

  async openTimeslotDialog(item?: TimetableModel) {
    const modal = await this.modalController.create({
      component: TimeslotDialogComponent,
      componentProps: {
        item: item
      }
    });

    modal.onDidDismiss().then(async (result) => {
      if (result.role === 'confirm' && result.data) {
        const newSlot = result.data as TimetableModel;

        if (item && item.key) {
          // Update existing item
          newSlot.setKey(item.key);
          newSlot.teacherKey = item.teacherKey; // Preserve teacher key
          try {
            await this.timetableService.updateTimetableItem(newSlot);
            await this.toaster.presentToast({
              message: 'Fascia oraria aggiornata con successo',
              duration: 2500,
              position: 'bottom'
            }, 'success');
          } catch (error) {
            console.error('Errore aggiornamento fascia oraria:', error);
            await this.toaster.presentToast({
              message: formatDbError(error, 'Errore durante l\'aggiornamento della fascia oraria'),
              duration: 4000,
              position: 'bottom'
            }, 'danger');
          }
        } else {
          // Create new item
          try {
            const user = await this.usersService.getLoggedUser();
            if (!user?.key) {
              throw new Error('Utente non autenticato');
            }
            newSlot.teacherKey = user.key;
            await this.timetableService.createTimetableItem(newSlot);
            await this.toaster.presentToast({
              message: 'Fascia oraria aggiunta con successo',
              duration: 2500,
              position: 'bottom'
            }, 'success');
          } catch (error) {
            console.error('Errore creazione fascia oraria:', error);
            await this.toaster.presentToast({
              message: formatDbError(error, 'Errore durante la creazione della fascia oraria'),
              duration: 4000,
              position: 'bottom'
            }, 'danger');
          }
        }
      } else if (result.role === 'delete' && item && item.key) {
        try {
          await this.timetableService.deleteTimetableItem(item.key);
          await this.toaster.presentToast({
            message: 'Fascia oraria eliminata con successo',
            duration: 2500,
            position: 'bottom'
          }, 'success');
        } catch (error) {
          console.error('Errore eliminazione fascia oraria:', error);
          await this.toaster.presentToast({
            message: formatDbError(error, 'Errore durante l\'eliminazione della fascia oraria'),
            duration: 4000,
            position: 'bottom'
          }, 'danger');
        }
      }
    });

    await modal.present();
  }

  async clearTimetable() {
    const alert = await this.alertController.create({
      header: 'Svuota Orario',
      message: 'Sei sicuro di voler eliminare tutto l\'orario? Questa azione non può essere annullata.',
      buttons: [
        {
          text: 'Annulla',
          role: 'cancel'
        },
        {
          text: 'Elimina tutto',
          role: 'destructive',
          handler: async () => {
            const currentTimetable = this.timetable();
            if (currentTimetable.length > 0) {
              try {
                await Promise.all(currentTimetable.map(item => this.timetableService.deleteTimetableItem(item.key)));
                console.log('Timetable cleared');
                await this.toaster.presentToast({
                  message: 'Orario svuotato con successo',
                  duration: 2500,
                  position: 'bottom'
                }, 'success');
              } catch (err) {
                console.error('Error clearing timetable', err);
                await this.toaster.presentToast({
                  message: formatDbError(err, 'Errore durante lo svuotamento dell\'orario'),
                  duration: 4000,
                  position: 'bottom'
                }, 'danger');
              }
            }
          }
        }
      ]
    });
    await alert.present();
  }
}

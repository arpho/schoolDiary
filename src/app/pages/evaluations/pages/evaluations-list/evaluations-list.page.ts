import { Component, OnInit, computed, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonTitle, IonToolbar,
  IonList,
  IonItem,
  IonLabel,
  IonIcon,
  IonButtons,
  IonBackButton,
  IonButton,
  IonBadge,
  ModalController,
  PopoverController,
  ActionSheetController,
  AlertController,
  IonGrid,
  IonRow,
  IonCol,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardContent
} from '@ionic/angular/standalone';
import { EvaluationService } from '../../services/evaluation/evaluation.service';
import { Evaluation } from '../../models/evaluation';
import { addIcons } from 'ionicons';
import {
  create,
  archive,
  ellipsisVertical,
  trash,
  eye,
  close,
  print,
  filter
} from 'ionicons/icons';
import { EvaluationDialogPage } from '../../evaluation-dialog/evaluation-dialog.page';
import { Evaluation2PdfComponent } from '../../components/evaluation2-pdf/evaluation2-pdf.component';
import { FilterPopupComponent } from '../../components/filterPopup/filter-popup/filter-popup.component';
import { QueryCondition } from 'src/app/shared/models/queryCondition';
import { ClasseModel } from 'src/app/pages/classes/models/classModel';
import { UserModel } from 'src/app/shared/models/userModel';
import { UsersService } from 'src/app/shared/services/users.service';
import { ClassiService } from 'src/app/pages/classes/services/classi.service';
import { ActivityModel } from "../../../activities/models/activityModel";
import { ActivitiesService } from 'src/app/pages/activities/services/activities.service';
import { UsersRole } from 'src/app/shared/models/usersRole';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { formatDbError } from 'src/app/shared/utils/db-error.util';
/**
 * Pagina che visualizza l'elenco delle valutazioni.
 * Supporta filtraggio, modifica, visualizzazione PDF e altre azioni sulle valutazioni.
 */
@Component({
  selector: 'app-evaluations-list',
  templateUrl: './evaluations-list.page.html',
  styleUrls: ['./evaluations-list.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonList,
    IonItem,
    IonLabel,
    IonIcon,
    DatePipe,
    IonButtons,
    IonBackButton,
    IonButton,
    IonBadge,
    IonGrid,
    IonRow,
    IonCol,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent
  ]
})
export class EvaluationsListPage implements OnInit {
  userCanEdit(evaluation: Evaluation) {
    return this.loggedUser()?.role === UsersRole.TEACHER && evaluation.teacherKey === this.loggedUser()?.key;
  }
  viewEvaluation(evaluation: Evaluation) {
    console.log("viewEvaluation", evaluation);
  }
  filterSignal = signal<QueryCondition[]>([])
  listaClassi = signal<ClasseModel[]>([])
  listaStudenti = signal<UserModel[]>([])
  listaAttivita = signal<ActivityModel[]>([])
  loggedUser = signal<UserModel | null>(null)
  constructor(
    private $service: EvaluationService,
    private popOverCtrl: PopoverController,
    private $users: UsersService,
    private $classi: ClassiService,
    private $activities: ActivitiesService
  ) {
    addIcons({
      create,
      archive,
      ellipsisVertical,
      trash,
      close,
      print,
      filter,
      eye
    });

    effect(() => {
      console.log("filterSignal updated* ", this.filterSignal());
      if (this.filterSignal().filter((condition: QueryCondition) => condition.field === 'classKey').length > 0) {
        const classKey = this.filterSignal().filter((condition: QueryCondition) => condition.field === 'classKey')[0].value;
        const queryConditions: QueryCondition[] = [new QueryCondition('classKey', '==', classKey)];
        const user = this.loggedUser();
        if (user) {// aggiorno le attività per la classe selezionata
          this.$activities.getActivities4teacherOnRealtime(user.key, (activities: ActivityModel[]) => {
            this.listaAttivita.set(activities);
          }, queryConditions);
          this.$service.getEvaluationsOnRealtime((evaluations: Evaluation[]) => {
            this.evaluationsList.set(evaluations);
          }, this.filterSignal());
        }
        // aggiorno la lista studenti per classe
        this.$users.getUsersByClass(classKey, (students: UserModel[]) => {
          console.log("students", students);
          this.listaStudenti.set(students);
        }, [new QueryCondition('role', '==', UsersRole.STUDENT)]);
      }
    })
  }

  badgefilter = computed(() => this.filterSignal().length);
  async openFilterPopup(event: Event) {
    console.log('Opening filter popup');
    const popover = await this.popOverCtrl.create({
      component: FilterPopupComponent,
      event,
      translucent: true,
      componentProps: {
        filter: this.filterSignal,
        listaClassi: this.listaClassi,
        listaAttivita: this.listaAttivita,
        listaStudenti: this.listaStudenti
      }
    });
    await popover.present();
  }

  async evaluationPdf(valutazione: Evaluation) {
    console.log("evaluationPdf", valutazione);
    const modal = await this.modalCtrl.create({
      component: Evaluation2PdfComponent,
      componentProps: {
        evaluation: valutazione
      }
    });
    await modal.present();
  }
  evaluationsList = signal<Evaluation[]>([]);

  private modalCtrl = inject(ModalController);
  private actionSheetCtrl = inject(ActionSheetController);
  private alertCtrl = inject(AlertController);
  private toaster = inject(ToasterService);

  async presentActionSheet(evaluation: Evaluation) {
    const buttons = [];
    
    if (this.userCanEdit(evaluation)) {
      buttons.push({
        text: 'Modifica',
        icon: 'create',
        handler: () => this.editEvaluation(evaluation)
      });
    }

    buttons.push({
      text: 'Archivia',
      icon: 'archive',
      handler: () => this.archiveEvaluation(evaluation)
    });

    buttons.push({
      text: 'Visualizza',
      icon: 'eye',
      handler: () => this.viewEvaluation(evaluation)
    });

    buttons.push({
      text: 'Stampa PDF',
      icon: 'print',
      handler: () => this.evaluationPdf(evaluation)
    });

    buttons.push({
      text: 'Elimina',
      role: 'destructive',
      icon: 'trash',
      handler: () => this.deleteEvaluation(evaluation)
    });

    buttons.push({
      text: 'Annulla',
      role: 'cancel',
      icon: 'close'
    });

    const actionSheet = await this.actionSheetCtrl.create({
      header: 'Opzioni Valutazione',
      buttons: buttons
    });

    await actionSheet.present();
  }


  async ngOnInit() {
    const user = await this.$users.getLoggedUser();
    this.loggedUser.set(user);
    console.log("user", user)
    if (user?.classesKey) {
      const classPromises = user.classesKey.map(classKey => this.$classi.fetchClasseOnCache(classKey));
      const classResults = await Promise.all(classPromises);
      const classi = classResults.filter((classe): classe is ClasseModel => classe !== undefined);
      this.listaClassi.set(classi);
      console.log("classi", classi)
      this.listaClassi.set(classi);
      const activitiesQuery: QueryCondition[] = [];

      this.$activities.getActivities4teacherOnRealtime(user?.key, (activities: ActivityModel[]) => {
        console.log("activities", activities);
        this.listaAttivita.set(activities);
      })
    }
    this.$service.getEvaluationsOnRealtime((evaluations: Evaluation[]) => {
      console.log("evaluations", evaluations);
      this.evaluationsList.set(evaluations);
    });
  }

  async editEvaluation(evaluation: Evaluation) {
    // Implement edit logic
    console.log('Editing evaluation:', evaluation);
    const modal = await this.modalCtrl.create({
      component: EvaluationDialogPage,
      componentProps: {
        evaluation: evaluation
      },
      cssClass: "fullscreen"
    });
    await modal.present();
  }

  archiveEvaluation(evaluation: Evaluation) {
    // Implement archive logic
    console.log('Archiving evaluation:', evaluation);
  }

  async deleteEvaluation(evaluation: Evaluation) {
    if (!evaluation?.key) return;

    const alert = await this.alertCtrl.create({
      header: 'Conferma eliminazione',
      message: `Sei sicuro di voler eliminare la valutazione "${evaluation.description || ''}"?`,
      buttons: [
        {
          text: 'Annulla',
          role: 'cancel'
        },
        {
          text: 'Elimina',
          role: 'destructive',
          handler: async () => {
            try {
              await this.$service.deleteEvaluation(evaluation);
              this.evaluationsList.update(list => list.filter(e => e.key !== evaluation.key));
              await this.toaster.presentToast({
                message: 'Valutazione eliminata con successo',
                duration: 2500,
                position: 'bottom'
              }, 'success');
            } catch (error) {
              console.error('Errore durante l\'eliminazione della valutazione:', error);
              await this.toaster.presentToast({
                message: formatDbError(error, 'Errore durante l\'eliminazione della valutazione'),
                duration: 4000,
                position: 'bottom'
              }, 'danger');
            }
          }
        }
      ]
    });

    await alert.present();
  }
}

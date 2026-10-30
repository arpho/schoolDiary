import { Component, OnInit, signal, ViewChild, ElementRef, input, inject, model, computed, ChangeDetectionStrategy, effect } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { form, schema, FormField, FormRoot, required } from '@angular/forms/signals';
import {
  IonButtons,
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonItem,
  IonLabel,
  IonInput,
  IonSelect,
  IonSelectOption,
  IonDatetime,
  IonButton,
  IonList,
  IonTextarea,
  IonIcon,
  IonItemDivider
} from '@ionic/angular/standalone';
import { add, trash, link, close, print } from 'ionicons/icons';
import { addIcons } from 'ionicons';
import { DocumentModel } from '../../classes/models/documentModel';
import { HasUnsavedChanges } from 'src/app/shared/guards/pending-changes.guard';
import { ActivatedRoute } from '@angular/router';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { formatDbError } from 'src/app/shared/utils/db-error.util';
import { GridsService } from 'src/app/shared/services/grids/grids.service';
import { Grids } from 'src/app/shared/models/grids';
import { Evaluation } from 'src/app/pages/evaluations/models/evaluation';
import { EvaluationService } from '../services/evaluation/evaluation.service';
import { EvaluateGridComponent } from 'src/app/pages/evaluations/components/evaluateGrid/evaluate-grid/evaluate-grid.component';
import { UsersService } from 'src/app/shared/services/users.service';
import { ModalController } from '@ionic/angular';
import { ActivitiesService } from 'src/app/pages/activities/services/activities.service';
import { ActivityModel } from 'src/app/pages/activities/models/activityModel';
import { QueryCondition } from 'src/app/shared/models/queryCondition';
import { ClasseModel } from '../../classes/models/classModel';
import { ActivityDialogComponent } from 'src/app/pages/activities/components/activityDialog/activity-dialog/activity-dialog.component';
import { ClassiService } from '../../classes/services/classi.service';

/**
 * Pagina modale per la creazione, modifica e visualizzazione di una valutazione.
 * Gestisce l'intero ciclo di vita di una valutazione tramite un dialog.
 */
@Component({
  selector: 'app-evaluation-dialog',
  templateUrl: './evaluation-dialog.page.html',
  styleUrls: ['./evaluation-dialog.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    IonButtons,
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonItem,
    IonLabel,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonDatetime,
    IonButton,
    IonList,
    IonTextarea,
    EvaluateGridComponent,
    IonIcon,
    IonItemDivider,
    FormField,
    FormRoot
]
})
export class EvaluationDialogPage implements OnInit, HasUnsavedChanges {
  private initialFormValues = '';
  private initialEnclosedDocuments = '[]';
  private initialGridSnapshot = '';

  private markAsSaved() {
    this.evaluationform().reset(this.evaluationform().value());
    this.initialFormValues = JSON.stringify(this.evaluationform().value());
    this.initialEnclosedDocuments = JSON.stringify(this.enclosedDocuments());
    this.initialGridSnapshot = JSON.stringify(this.grid());
  }

  /**
   * Verifica se ci sono modifiche non salvate nella valutazione.
   */
  hasUnsavedChanges(): boolean {
    const formChanged = this.evaluationform().dirty() ||
      JSON.stringify(this.evaluationform().value()) !== this.initialFormValues;
    const docsChanged = JSON.stringify(this.enclosedDocuments()) !== this.initialEnclosedDocuments;
    const gridChanged = JSON.stringify(this.grid()) !== this.initialGridSnapshot;
    return formChanged || docsChanged || gridChanged;
  }
  sortedActivities = computed(() =>
    [...this.activities()].sort((a, b) => {
      const dateA = new Date(a.date);
      const dateB = new Date(b.date);
      return dateB.getTime() - dateA.getTime();
    })
  );
  classesList = signal<ClasseModel[]>([]);

  evaluationModel = signal({
    description: '',
    note: '',
    data: new Date().toISOString(),
    grid: '',
    activityKey: '',
    classKey: '',
    studentKey: ''
  });

  evaluationform = form(this.evaluationModel, schema((s) => {
    // Add required validations if any
  }));

  async openActivityDialog() {
    const user = await this.$users.getLoggedUser()
    let classi: ClasseModel[] = [];
    if (user?.classes) {
      const classKeys = user.classesKey;
      const classPromises = classKeys.map(classKey => this.classiService.fetchClasseOnCache(classKey));
      const classResults = await Promise.all(classPromises);
      classi = classResults.filter((classe): classe is ClasseModel => classe !== undefined);
    }
    console.log("openActivityDialog");
    console.log("classi", classi)
    console.log("evaluationSignal", this.evaluationSignal());
    const activity = signal<ActivityModel>(new ActivityModel({
      teacherKey: user?.key,
      classKey: this.classKey, date: new Date().toISOString()
    }));
    console.log("new activity", activity())
    const modal = await this.modalCtrl.create({
      component: ActivityDialogComponent,
      componentProps: {
        listaClassi: classi,
        activity: activity()
      }
    });
    await modal.present();
    const result = await modal.onDidDismiss();
    if (result.data && result.role !== 'cancel') {
      console.log("local activity", activity());
      console.log("dismissed activity", result.data);
      const rawActivity = result.data.activity ?? result.data;
      const createdActivity = rawActivity instanceof ActivityModel
        ? rawActivity
        : new ActivityModel(rawActivity);
      this.activitiesService.addActivity(createdActivity).then((res: any) => {
        console.log("activity added", res);
        this.evaluationform().value.update(v => ({...v,
          activityKey: res.key
        }));
        this.toaster.presentToast({
          message: 'Attività creata con successo',
          duration: 2500,
          position: 'bottom'
        }, 'success');
      }).catch((error: any) => {
        console.error("Error adding activity", error);
        this.toaster.presentToast({
          message: formatDbError(error, 'Errore durante la creazione dell\'attività'),
          duration: 4000,
          position: 'bottom'
        }, 'danger');
      });
    }
  }

  close() {
    this.modalCtrl.dismiss();
  }

  async saveEvaluation() {
    if (!this.evaluationform().valid()) {
      this.toaster.presentToast({
        message: 'Compila tutti i campi obbligatori',
        position: 'top',
        duration: 3000
      }, 'danger');
      return;
    }

    if (this.evaluationform().valid()) {
      const evaluationData = this.evaluationform().value();
      try {
        const evaluation = new Evaluation(evaluationData);
        const loggedUser = await this.$users.getLoggedUser();
        if (loggedUser) {
          evaluation.teacherKey = loggedUser.key;
        }

        // Get values from route parameters
        console.log("studentKey from route params", this.studentKey);
        console.log("classKey from route params", this.classKey);

        evaluation.studentKey = evaluation.studentKey || this.studentKey;
        evaluation.classKey = evaluation.classKey || this.classKey;
        if (this.grid()) {
          evaluation.grid = this.grid()!;
          evaluation.gridsKey = this.grid()!.key;
          if (this.evaluateGridComponent) {
            evaluation.grid.indicatori = this.evaluateGridComponent.grid().indicatori;
          }
        }
        evaluation.enclosedDocuments = this.enclosedDocuments();

        console.log("evaluation", evaluation);
        console.log("evaluation serialzed", evaluation.serialize());

        if (this.evaluationKey) {
          evaluation.setKey(this.evaluationKey);
          await this.evaluationService.updateEvaluation(evaluation);
        } else {
          await this.evaluationService.addEvaluation(evaluation);
        }

        this.markAsSaved();
        console.log('Saving evaluation:', evaluationData);
        this.toaster.presentToast({
          message: 'Valutazione salvata con successo',
          duration: 3000,
          position: 'bottom'
        }, 'success');
        this.modalCtrl.dismiss();
      } catch (error) {
        console.error('Error saving evaluation:', error);
        this.toaster.presentToast({
          message: formatDbError(error, 'Errore nel salvataggio della valutazione'),
          duration: 4000,
          position: 'bottom'
        }, 'danger');
      }
    }
  }
  printEvaluation() {
    console.log("printEvaluation");
  }
  @ViewChild('evaluateGrid') evaluateGrid!: ElementRef;
  @ViewChild(EvaluateGridComponent) evaluateGridComponent!: EvaluateGridComponent;
  evaluation = input<Evaluation>(new Evaluation());
  evaluationSignal = signal<Evaluation>(new Evaluation());
  enclosedDocuments = signal<DocumentModel[]>([]);
  activities = signal<ActivityModel[]>([]);

  title = signal('');
  valutazione: Evaluation | null = null;
  classKey: string = '';
  studentKey: string = '';
  activityKey: string = '';
  grid = model<Grids>(new Grids());
  evaluationKey: string | null = null;
  griglie = signal<Grids[]>([]);
  modalCtrl = inject(ModalController);

  addDocument() {
    this.enclosedDocuments.update(docs => [...docs, new DocumentModel()]);
  }

  removeDocument(index: number) {
    this.enclosedDocuments.update(docs => docs.filter((_, i) => i !== index));
  }

  constructor(
    private route: ActivatedRoute,
    private toaster: ToasterService,
    private activitiesService: ActivitiesService,
    private $users: UsersService,
    private gridsService: GridsService,
    private evaluationService: EvaluationService,
    private classiService: ClassiService,

  ) {
    console.log("EvaluationDialogPage constructor");
    addIcons({ add, trash, link, close, print });
    this.markAsSaved();
    
    // Watch for activityKey changes
    effect(() => {
      const activityKey = this.evaluationModel().activityKey;
      if (activityKey) {
        const activity = this.activities().find((a: ActivityModel) => a.key === activityKey);
        console.log("Selected   activity", activityKey);
        if (activity) {
          // You might want to update title here if your model had a title
          this.evaluationform().value.update(v => ({...v,
            activityKey: activityKey,
          }));
        }
      }
    });
  }

  async ngOnInit() {
    const paramClassKey = this.route.snapshot.paramMap.get('classKey');
    console.log("paramClassKey", paramClassKey);
    // Initialize form controls with URL parameters
    this.classKey = this.route.snapshot.queryParams['classKey'] || this.route.snapshot.paramMap.get('classKey') || '';
    this.studentKey = this.route.snapshot.queryParams['studentKey'] || '';
    this.evaluationKey = this.evaluationSignal().key || this.route.snapshot.paramMap.get('evaluationKey') || this.route.snapshot.queryParams['evaluationKey'] || '';
    console.log("classKey", this.classKey);
    console.log("studentKey", this.studentKey);
    console.log("evaluationKey", this.evaluationKey);
    const user = await this.$users.getLoggedUser();

    this.evaluationSignal.set(new Evaluation(this.evaluation()))
    if (user) {
      console.log(" teacherKey*", user.key)
      this.activitiesService.getActivities4teacherOnRealtime(user.key, (activities: ActivityModel[]) => {
        console.log("activities*", activities);
        this.activities.set(activities);
      },
        [new QueryCondition('classKey', '==', this.classKey)]);
    }
    console.log("init evaluation-dialog");
    console.log("evaluation", this.evaluationSignal())
    
    this.evaluationform().value.update(v => ({...v,
      classKey: this.classKey,
      studentKey: this.studentKey
    }));

    if (this.evaluationSignal().key) {
      this.evaluationKey = this.evaluationSignal().key;
      this.title.set("rivedi valutazione");
      this.classKey = this.evaluationSignal().classKey;
      this.studentKey = this.evaluationSignal().studentKey;
      this.activityKey = this.evaluationSignal().activityKey;
      this.evaluationform().value.update(v => ({...v,
        description: this.evaluationSignal().description,
        note: this.evaluationSignal().note,
        data: this.evaluationSignal().data,
        classKey: this.evaluationSignal().classKey,
        studentKey: this.evaluationSignal().studentKey
      }));
      this.enclosedDocuments.set((this.evaluationSignal().enclosedDocuments || []).map(doc => new DocumentModel(doc)));
      this.grid.set(this.evaluationSignal().grid);
    } else {
      this.title.set("Nuova valutazione");
    }
    this.markAsSaved();

    this.gridsService.getGridsOnRealtime((grids: Grids[]) => {
      this.griglie.set(grids);
    });

    if (this.evaluationKey) {
      this.title.set("rivedi valutazione");
      this.evaluationService.fetchEvaluation(this.evaluationKey).then((evaluation: Evaluation) => {
        if (!evaluation) return;
        this.valutazione = evaluation;
        this.evaluationform().value.update(v => ({...v,
          description: evaluation.description,
          note: evaluation.note,
          data: evaluation.data,
          grid: evaluation.grid?.key || '',
          classKey: evaluation.classKey,
          studentKey: evaluation.studentKey
        }));
        this.enclosedDocuments.set((evaluation.enclosedDocuments || []).map(doc => new DocumentModel(doc)));
        if (evaluation.grid) {
          this.grid.set(evaluation.grid);
        }
        this.markAsSaved();
      });
    } else {
      this.title.set("Nuova valutazione");
    }


  }

}

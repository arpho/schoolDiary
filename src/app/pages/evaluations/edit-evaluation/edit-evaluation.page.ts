import { ChangeDetectionStrategy, Component, OnInit, inject, signal, effect, computed } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { form, schema, FormField, FormRoot, required } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { Evaluation } from '../models/evaluation';
import { EvaluationService } from '../services/evaluation/evaluation.service';
import { EvaluateGridComponent } from '../components/evaluateGrid/evaluate-grid/evaluate-grid.component';
import { formatDbError } from 'src/app/shared/utils/db-error.util';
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
  IonFab,
  IonFabButton,
  IonIcon,
  IonBackButton,
  IonNote,
  ModalController,
  IonItemDivider
} from '@ionic/angular/standalone';
import { Grids } from 'src/app/shared/models/grids';
import { UserModel } from 'src/app/shared/models/userModel';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { UsersService } from 'src/app/shared/services/users.service';
import { ActivityModel } from '../../activities/models/activityModel';
import { ActivitiesService } from '../../activities/services/activities.service';
import { QueryCondition } from 'src/app/shared/models/queryCondition';
import { GridsService } from 'src/app/shared/services/grids/grids.service';
import { ActivityDialogComponent } from '../../activities/components/activityDialog/activity-dialog/activity-dialog.component';
import { ClasseModel } from '../../classes/models/classModel';
import { ClassiService } from '../../classes/services/classi.service';
import { SubjectService } from '../../subjects-list/services/subjects/subject.service';
import { SubjectModel } from '../../subjects-list/models/subjectModel';
import { addIcons } from 'ionicons';
import { saveOutline, add, trash, link } from 'ionicons/icons';
import { DocumentModel } from '../../classes/models/documentModel';
import { HasUnsavedChanges } from 'src/app/shared/guards/pending-changes.guard';
import { StudentDisabilityPopupComponent } from 'src/app/shared/components/student-disability-popup/student-disability-popup.component';
import { ReadonlyHintTooltipComponent } from 'src/app/shared/components/readonly-hint-tooltip/readonly-hint-tooltip.component';
import { UsersRole } from 'src/app/shared/models/usersRole';
import { buildReadonlyEvaluationMessage } from 'src/app/shared/utils/evaluation-permissions.util';
/**
 * Pagina per la modifica di una valutazione esistente.
 * Carica i dati della valutazione, permette di modificarli e salvare le modifiche.
 */
@Component({
  selector: 'app-edit-evaluation',
  templateUrl: './edit-evaluation.page.html',
  styleUrls: ['./edit-evaluation.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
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
    IonFab,
    IonFabButton,
    IonIcon,
    IonBackButton,
    IonNote,
    EvaluateGridComponent,
    IonItemDivider,
    IonButtons,
    FormField,
    FormRoot,
    StudentDisabilityPopupComponent,
    ReadonlyHintTooltipComponent
  ]
})
export class EditEvaluationPage implements OnInit, HasUnsavedChanges {
  $classes = inject(ClassiService);
  modalCtrl = inject(ModalController);
  async openActivityDialog() {
    const teacher = await this.$users.fetchUserOnCache(this.teacherKey());
    console.log("teacher", teacher);
    let classi: ClasseModel[] = [];
    if (teacher?.classes) {
      const classKeys = teacher.classesKey;
      const classPromises = classKeys.map(classKey => this.$classes.fetchClasseOnCache(classKey));
      const classResults = await Promise.all(classPromises);
      classi = classResults.filter((classe): classe is ClasseModel => classe !== undefined);
    }

    const activity = signal<ActivityModel>(new ActivityModel({
      teacherKey: teacher?.key,
      classKey: this.classKey(),
      date: new Date().toISOString()
    }));
    const classi4Teacher = await Promise.all(teacher?.classesKey.map(classKey => this.$classes.fetchClasseOnCache(classKey)) || [])
    console.log("classi4Teacher", classi4Teacher);

    const modal = await this.modalCtrl.create({
      component: ActivityDialogComponent,
      componentProps: {
        listaClassi: classi4Teacher.filter((c): c is ClasseModel => c !== undefined),
        listaMaterie: this.subjects(),
        activity: activity(),
        selectedClass: this.classKey()
      }
    });
    await modal.present();

    const result = await modal.onDidDismiss();
    if (result.data && result.role !== 'cancel') {
      try {
        const createdActivity = result.data instanceof ActivityModel
          ? result.data
          : new ActivityModel(result.data);
        const newActivity = await this.$activites.addActivity(createdActivity);

        this.evaluationform().value.update(v => ({...v, ...({
          activityKey: newActivity.key
        })}));
        this.$toaster.presentToast({
          message: 'Attività creata con successo',
          duration: 2500,
          position: 'top'
        }, 'success');
      } catch (error) {
        console.error('Error creating activity:', error);
        this.$toaster.presentToast({
          message: formatDbError(error, 'Errore durante la creazione dell\'attività'),
          duration: 4000,
          position: 'top'
        }, 'danger');
      }
    }
  }
  async updateEvaluation() {
    if (!this.canEdit()) {
      this.$toaster.presentToast({
        message: this.readonlySaveMessage(),
        position: 'top',
        duration: 3500
      }, 'warning');
      return;
    }
    if (!this.isFormValid()) {
      this.$toaster.presentToast({
        message: 'Compila tutti i campi obbligatori e verifica che la griglia sia valida',
        position: 'top',
        duration: 3000
      }, 'danger');
      return;
    }
    const evaluation = this.evaluation();
    if (evaluation) {
      console.log("evaluation before ", evaluation);
      console.log("evaluationform", this.evaluationform().value());
      evaluation.build(this.evaluationform().value());
      console.log("evaluation after ", evaluation);
      evaluation.grid = this.grid();
      console.log("evaluation grid ", evaluation.grid);
      try {
        evaluation.enclosedDocuments = this.enclosedDocuments();
        await this.$evaluations.updateEvaluation(evaluation);
        this.markAsSaved();
        this.router.navigate(['/pdf-evaluation', evaluation.key]);
        this.$toaster.presentToast({
          message: 'Valutazione aggiornata con successo',
          duration: 2500,
          position: 'top'
        }, 'success');
      }
      catch (error) {
        console.error("Error updating evaluation:", error);
        this.$toaster.presentToast({
          message: formatDbError(error, 'Errore durante l\'aggiornamento della valutazione'),
          duration: 4000,
          position: 'top'
        }, 'danger');
      }
    }


  }

  studentKey = signal<string>("");
  classKey = signal<string>("");
  teacherKey = signal<string>("");
  enclosedDocuments = signal<DocumentModel[]>([]);
  activities = signal<ActivityModel[]>([]);
  title = signal('');
  grid = signal<Grids>(new Grids());
  griglie = signal<Grids[]>([]);
  student = signal<UserModel>(new UserModel());
  isGridValid = signal<boolean>(false);
  $users = inject(UsersService);
  private $activites = inject(ActivitiesService);
  private $grids = inject(GridsService);
  $evaluations = inject(EvaluationService);
  private $toaster = inject(ToasterService);
  route = inject(ActivatedRoute);
  evaluation = signal<Evaluation | null>(null);
  loggedUser = signal<UserModel | null>(null);
  authorTeacherName = signal<string>('');
  subjects = signal<SubjectModel[]>([]);
  $evaluation = inject(EvaluationService);

  canEdit = computed(() => {
    const user = this.loggedUser();
    const evaluation = this.evaluation();
    if (!user || !evaluation?.teacherKey) {
      return true;
    }
    if (user.role === UsersRole.ADMIN) {
      return true;
    }
    if (user.role === UsersRole.TEACHER) {
      return evaluation.teacherKey === user.key;
    }
    if (user.role === UsersRole.STUDENT) {
      return false;
    }
    return !user.key || evaluation.teacherKey === user.key;
  });

  readonlyMessage = computed(() =>
    buildReadonlyEvaluationMessage(this.authorTeacherName(), 'generic')
  );

  readonlySaveMessage = computed(() =>
    buildReadonlyEvaluationMessage(this.authorTeacherName(), 'save')
  );

  addDocument() {
    if (!this.canEdit()) return;
    this.enclosedDocuments.update(docs => [...docs, new DocumentModel()]);
  }

  removeDocument(index: number) {
    if (!this.canEdit()) return;
    this.enclosedDocuments.update(docs => docs.filter((_, i) => i !== index));
  }

  // Model
  evaluationModel = signal({
    description: '',
    note: '',
    data: new Date().toISOString(),
    gridKey: null as string | null,
    subjectKey: '',
    activityKey: '',
    classKey: '',
    studentKey: ''
  });

  // Form group declaration
  evaluationform = form(this.evaluationModel, schema((s) => {
    required(s.subjectKey);
    required(s.activityKey);
    // Note: grid validity is handled externally via isGridValid
  }));

  private initialFormValues = '';
  private initialEnclosedDocuments = '[]';
  private initialGridSnapshot = 'null';
  private formInitialized = false;
  private loadSequence = 0;

  constructor(private router: Router) {
    console.log("EditEvaluationPage constructor chiamato");
    addIcons({ add, link, trash, save: saveOutline });
    this.markAsSaved();
  }

  async ionViewWillEnter() {
    const key = this.studentKey();
    if (key) {
      const refreshedStudent =
        (await this.$users.fetchUser?.(key)) ||
        (await this.$users.fetchUserOnCache?.(key));
      if (refreshedStudent) {
        this.student.set(refreshedStudent instanceof UserModel ? refreshedStudent : new UserModel(refreshedStudent));
      }
    }
  }

  async ngOnInit() {
    const currentLoadId = ++this.loadSequence;
    console.log('ngOnInit - Inizio');
    this.formInitialized = false;
    const evaluationKey = this.route.snapshot.paramMap.get('evaluationKey');
    console.log('Evaluation key:', evaluationKey);

    if (typeof this.$users.getLoggedUser === 'function') {
      void Promise.resolve(this.$users.getLoggedUser()).then(currentUser => {
        if (currentLoadId !== this.loadSequence) {
          return;
        }
        this.loggedUser.set(currentUser || null);
        if (this.evaluation() && !this.canEdit()) {
          this.title.set('Dettaglio valutazione (sola lettura)');
        }
      });
    }

    if (evaluationKey) {
      try {
        console.log('Caricamento valutazione...');
        const evaluation = await this.$evaluation.fetchEvaluation(evaluationKey);
        if (currentLoadId !== this.loadSequence) {
          return;
        }
        console.log('Evaluation loaded:', JSON.parse(JSON.stringify(evaluation)));
        this.evaluation.set(evaluation);
        this.title.set("Modifica valutazione");
        this.title.set(this.canEdit() ? "Modifica valutazione" : "Dettaglio valutazione (sola lettura)");

        if (!evaluation) {
          throw new Error('Valutazione non trovata');
        }

        // Imposta i segnali prima di inizializzare il form
        this.evaluation.set(evaluation);
        this.classKey.set(evaluation.classKey || '');
        this.teacherKey.set(evaluation.teacherKey || '');
        this.studentKey.set(evaluation.studentKey || '');
        if (evaluation.teacherKey && typeof this.$users.fetchUserOnCache === 'function') {
          void Promise.resolve(this.$users.fetchUserOnCache(evaluation.teacherKey)).then(author => {
            if (currentLoadId === this.loadSequence && author) {
              this.authorTeacherName.set(`${author.lastName || ''} ${author.firstName || ''}`.trim());
            }
          });
        }
        if (evaluation.studentKey) {
          const loadedStudent =
            (await this.$users.fetchUser?.(evaluation.studentKey)) ||
            (await this.$users.fetchUserOnCache?.(evaluation.studentKey));
          if (currentLoadId !== this.loadSequence) {
            return;
          }
          if (loadedStudent) {
            this.student.set(loadedStudent instanceof UserModel ? loadedStudent : new UserModel(loadedStudent));
          }
        }
        this.grid.set(evaluation.grid || new Grids());
        this.initialGridSnapshot = JSON.stringify(this.getSelectedGrid());

        console.log('Segnali impostati:', {
          classKey: this.classKey(),
          teacherKey: this.teacherKey(),
          studentKey: this.studentKey(),
          grid: this.grid()
        });

        // Carica le griglie
        this.$grids.getGridsOnRealtime((griglie: Grids[]) => {
          console.log('Griglie caricate:', griglie);
          this.griglie.set(griglie);
        });

        // Carica le attività per l'insegnante e la classe
        this.$activites.getActivities4teacherOnRealtime(
          evaluation.teacherKey,
          (activities: ActivityModel[]) => {
            if (currentLoadId !== this.loadSequence) {
              return;
            }
            console.log('Activities loaded:', activities);
            this.activities.set(activities);
            if (!this.formInitialized) {
              this.formInitialized = true;
              // Inizializza il form solo dopo aver caricato tutto
              this.initializeForm(evaluation);
            }
          },
          [new QueryCondition('classKey', '==', evaluation.classKey)]
        );

        // Load subjects
        const subjects = await this.$users.getSubjectsByTeacherAndClass(evaluation.teacherKey, evaluation.classKey);
        if (currentLoadId !== this.loadSequence) {
          return;
        }
        this.subjects.set(subjects);
      } catch (error) {
        console.error('Error loading evaluation:', error);
        this.$toaster.presentToast({
          message: formatDbError(error, 'Errore nel caricamento della valutazione'),
          duration: 4000,
          position: 'top'
        }, 'danger');
      }
    }



  }



  private initializeForm(evaluation: Evaluation) {
    console.log('initializeForm - Inizio', {
      evaluation: JSON.parse(JSON.stringify(evaluation)),
      hasGrid: !!evaluation?.grid,
      hasActivities: this.activities().length > 0
    });

    // Gestisci la data in base al tipo
    let evaluationDateStr: string = new Date().toISOString();
    const data = evaluation?.data;

    if (!data) {
      evaluationDateStr = new Date().toISOString();
    } else if (typeof data === 'string') {
      evaluationDateStr = new Date(data).toISOString();
    } else if (Object.prototype.toString.call(data) === '[object Date]') {
      evaluationDateStr = (data as Date).toISOString();
    } else if (data && typeof (data as any).toDate === 'function') {
      evaluationDateStr = (data as any).toDate().toISOString();
    }

    try {
      const formValues = {
        description: evaluation?.description || '',
        note: evaluation?.note || '',
        data: evaluationDateStr,
        gridKey: evaluation?.grid?.key || null,
        subjectKey: evaluation?.subjectKey || '',
        activityKey: evaluation?.activityKey || '',
        classKey: evaluation?.classKey || '',
        studentKey: evaluation?.studentKey || ''
      };

      console.log('Valori del form da inizializzare:', formValues);
      console.log('Griglia corrente:', evaluation?.grid);
      this.grid.set(evaluation?.grid || new Grids());
      console.log('gridKey impostato a:', formValues.gridKey);
      this.enclosedDocuments.set((evaluation?.enclosedDocuments || []).map(doc => new DocumentModel(doc)));

      console.log('Valori del form da inizializzare:', formValues);

      // Update the form with the new values
      this.evaluationform().value.update(v => ({...v, ...(formValues)}));
      this.markAsSaved();

      console.log('Form aggiornato con valori:', {
        formValue: this.evaluationform().value(),
        formStatus: this.evaluationform().valid()
      });
    } catch (error) {
      console.error('Errore durante l\'inizializzazione del form:', error);
      throw error;
    }
  }

  isFormValid = computed(() => {
    return this.evaluationform().valid() && (!this.evaluationModel().gridKey || this.isGridValid());
  });

  onGridValidityChange(isValid: boolean) {
    this.isGridValid.set(isValid);
  }

  // Aggiungi questo metodo per ottenere la griglia selezionata
  getSelectedGrid = computed(() => {
    if (this.grid() && this.grid().key) { return this.grid() }
    else {
      const gridKey = this.evaluationModel().gridKey;
      if (!gridKey) return null;
      return this.griglie().find(g => g.key === gridKey) || null;
    }
  });

  private markAsSaved() {
    this.evaluationform().reset(this.evaluationform().value());
    this.initialFormValues = JSON.stringify(this.evaluationform().value());
    this.initialEnclosedDocuments = JSON.stringify(this.enclosedDocuments());
    this.initialGridSnapshot = JSON.stringify(this.getSelectedGrid());
  }

  /**
   * Verifica se ci sono modifiche non salvate nella valutazione.
   */
  hasUnsavedChanges(): boolean {
    if (!this.canEdit()) {
      return false;
    }
    const formChanged = this.evaluationform().dirty() ||
      JSON.stringify(this.evaluationform().value()) !== this.initialFormValues;
    const docsChanged = JSON.stringify(this.enclosedDocuments()) !== this.initialEnclosedDocuments;
    const gridChanged = JSON.stringify(this.getSelectedGrid()) !== this.initialGridSnapshot;
    return formChanged || docsChanged || gridChanged;
  }
}

import { Component, OnInit, signal, ViewChild, ElementRef, input, inject, model, computed, ChangeDetectionStrategy, effect } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { form, schema, FormField, FormRoot } from '@angular/forms/signals';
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
  IonTextarea,
  IonIcon,
  IonItemDivider,
  IonBackButton,
  IonFab,
  IonFabButton
} from '@ionic/angular/standalone';
import { add, trash, link, close, print, save, saveOutline } from 'ionicons/icons';
import { addIcons } from 'ionicons';
import { DocumentModel } from '../../classes/models/documentModel';
import { HasUnsavedChanges } from 'src/app/shared/guards/pending-changes.guard';
import { ActivatedRoute, Router } from '@angular/router';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { formatDbError } from 'src/app/shared/utils/db-error.util';
import { GridsService } from 'src/app/shared/services/grids/grids.service';
import { Grids } from 'src/app/shared/models/grids';
import { Evaluation } from 'src/app/pages/evaluations/models/evaluation';
import { EvaluationService } from '../services/evaluation/evaluation.service';
import { EvaluateGridComponent } from 'src/app/pages/evaluations/components/evaluateGrid/evaluate-grid/evaluate-grid.component';
import { UsersService } from 'src/app/shared/services/users.service';
import { UserModel } from 'src/app/shared/models/userModel';
import { ModalController } from '@ionic/angular/standalone';
import { ActivitiesService } from 'src/app/pages/activities/services/activities.service';
import { ActivityModel } from 'src/app/pages/activities/models/activityModel';
import { QueryCondition } from 'src/app/shared/models/queryCondition';
import { ClasseModel } from '../../classes/models/classModel';
import { ActivityDialogComponent } from 'src/app/pages/activities/components/activityDialog/activity-dialog/activity-dialog.component';
import { ClassiService } from '../../classes/services/classi.service';
import { SubjectModel } from 'src/app/pages/subjects-list/models/subjectModel';
import { StudentDisabilityPopupComponent } from 'src/app/shared/components/student-disability-popup/student-disability-popup.component';
import { ReadonlyHintTooltipComponent } from 'src/app/shared/components/readonly-hint-tooltip/readonly-hint-tooltip.component';
import { UsersRole } from 'src/app/shared/models/usersRole';
import { buildReadonlyEvaluationMessage } from 'src/app/shared/utils/evaluation-permissions.util';

/**
 * Pagina/modale unificata per la creazione e modifica di una valutazione con Signal Forms.
 */
@Component({
  selector: 'app-evaluation-dialog',
  templateUrl: './evaluation-dialog.page.html',
  styleUrls: ['./evaluation-dialog.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe,
    FormsModule,
    IonButtons,
    IonBackButton,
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
    IonTextarea,
    EvaluateGridComponent,
    IonIcon,
    IonItemDivider,
    IonFab,
    IonFabButton,
    FormField,
    FormRoot,
    StudentDisabilityPopupComponent,
    ReadonlyHintTooltipComponent
  ]
})
export class EvaluationDialogPage implements OnInit, HasUnsavedChanges {
  private readonly router = inject(Router);
  private initialFormValues = '';
  private initialEnclosedDocuments = '[]';
  private initialGridSnapshot = '';

  private markAsSaved() {
    this.evaluationform().reset(this.evaluationform().value());
    this.initialFormValues = JSON.stringify(this.evaluationform().value());
    this.initialEnclosedDocuments = JSON.stringify(this.enclosedDocuments());
    this.initialGridSnapshot = JSON.stringify(this.grid());
  }

  hasUnsavedChanges(): boolean {
    if (!this.canEdit()) {
      return false;
    }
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
  subjects = signal<SubjectModel[]>([]);
  student = signal<UserModel>(new UserModel());
  loggedUser = signal<UserModel | null>(null);
  existingTeacherKey = signal<string>('');
  authorTeacherName = signal<string>('');
  isGridValid = signal<boolean>(true);
  currentGrade = signal<number>(0);
  currentMaxGrade = signal<number>(0);

  canEdit = computed(() => {
    const user = this.loggedUser();
    const ownerTeacherKey = this.existingTeacherKey();
    // Per nuove valutazioni o se il proprietario non è presente, consente il salvataggio
    if (!ownerTeacherKey || !user) {
      return true;
    }
    if (user.role === UsersRole.ADMIN) {
      return true;
    }
    if (user.role === UsersRole.TEACHER) {
      return ownerTeacherKey === user.key;
    }
    if (user.role === UsersRole.STUDENT) {
      return false;
    }
    return !user.key || ownerTeacherKey === user.key;
  });

  readonlyMessage = computed(() =>
    buildReadonlyEvaluationMessage(this.authorTeacherName(), 'generic')
  );

  readonlySaveMessage = computed(() =>
    buildReadonlyEvaluationMessage(this.authorTeacherName(), 'save')
  );

  evaluationModel = signal({
    description: '',
    note: '',
    data: new Date().toISOString(),
    grid: '',
    subjectKey: '',
    activityKey: '',
    classKey: '',
    studentKey: ''
  });

  evaluationform = form(this.evaluationModel, schema(() => {}));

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
  teacherKey: string = '';
  activityKey: string = '';
  grid = model<Grids>(new Grids());
  evaluationKey: string | null = null;
  griglie = signal<Grids[]>([]);
  modalCtrl = inject(ModalController);

  constructor(
    private route: ActivatedRoute,
    private toaster: ToasterService,
    private activitiesService: ActivitiesService,
    private $users: UsersService,
    private gridsService: GridsService,
    private evaluationService: EvaluationService,
    private classiService: ClassiService
  ) {
    addIcons({ add, trash, link, close, print, save, 'save-outline': saveOutline });
    this.markAsSaved();

    let previousActivityKey = '';
    effect(() => {
      const model = this.evaluationModel();
      const activityKey = model.activityKey;
      if (activityKey && activityKey !== previousActivityKey) {
        previousActivityKey = activityKey;
        const activity = this.activities().find((a: ActivityModel) => a.key === activityKey);
        if (activity && !model.description && activity.title) {
          this.evaluationform().value.update(v => ({
            ...v,
            description: activity.title
          }));
        }
      } else if (!activityKey) {
        previousActivityKey = '';
      }
    });

    effect(() => {
      const gridKey = this.evaluationModel().grid;
      if (gridKey) {
        const foundGrid = this.griglie().find(g => g.key === gridKey);
        if (foundGrid && this.grid()?.key !== gridKey) {
          this.grid.set(foundGrid);
        }
      }
    });
  }

  addDocument() {
    if (!this.canEdit()) return;
    this.enclosedDocuments.update(docs => [...docs, new DocumentModel()]);
  }

  removeDocument(index: number) {
    if (!this.canEdit()) return;
    this.enclosedDocuments.update(docs => docs.filter((_, i) => i !== index));
  }

  onGridValidityChange(isValid: boolean) {
    this.isGridValid.set(isValid);
  }

  onGradeChange(grade: number) {
    this.currentGrade.set(grade);
  }

  onMaxGradeChange(maxGrade: number) {
    this.currentMaxGrade.set(maxGrade);
  }

  async openActivityDialog() {
    const user = await this.$users.getLoggedUser();
    let classi: ClasseModel[] = [];
    if (user?.classes) {
      const classKeys = user.classesKey;
      const classPromises = classKeys.map(classKey => this.classiService.fetchClasseOnCache(classKey));
      const classResults = await Promise.all(classPromises);
      classi = classResults.filter((classe): classe is ClasseModel => classe !== undefined);
    }
    const activity = signal<ActivityModel>(new ActivityModel({
      teacherKey: user?.key || this.teacherKey,
      classKey: this.classKey,
      subjectsKey: this.evaluationModel().subjectKey,
      date: new Date().toISOString()
    }));
    const modal = await this.modalCtrl.create({
      component: ActivityDialogComponent,
      componentProps: {
        listaClassi: classi,
        listaMaterie: this.subjects(),
        selectedClass: this.classKey,
        activity: activity()
      }
    });
    await modal.present();
    const result = await modal.onDidDismiss();
    if (result.data && result.role !== 'cancel') {
      const rawActivity = result.data.activity ?? result.data;
      const createdActivity = rawActivity instanceof ActivityModel
        ? rawActivity
        : new ActivityModel(rawActivity);
      this.activitiesService.addActivity(createdActivity).then((res: any) => {
        this.evaluationform().value.update(v => ({
          ...v,
          activityKey: res.key
        }));
        this.toaster.presentToast({
          message: 'Attività creata con successo',
          duration: 2500,
          position: 'bottom'
        }, 'success');
      }).catch((error: any) => {
        console.error('Error adding activity', error);
        this.toaster.presentToast({
          message: formatDbError(error, 'Errore durante la creazione dell\'attività'),
          duration: 4000,
          position: 'bottom'
        }, 'danger');
      });
    }
  }

  async close() {
    if (typeof this.modalCtrl?.getTop === 'function') {
      const topModal = await this.modalCtrl.getTop();
      if (topModal) {
        await this.modalCtrl.dismiss();
        return;
      }
      if (this.studentKey && this.teacherKey) {
        await this.router.navigate(['/evaluations4-student', this.studentKey, this.teacherKey], {
          queryParams: { classKey: this.classKey }
        });
        return;
      }
      await this.router.navigate(['/dashboard']);
    } else {
      await this.modalCtrl?.dismiss?.();
    }
  }

  async saveEvaluation() {
    if (!this.canEdit()) {
      this.toaster.presentToast({
        message: this.readonlySaveMessage(),
        position: 'top',
        duration: 3500
      }, 'warning');
      return;
    }
    if (!this.evaluationform().valid()) {
      this.toaster.presentToast({
        message: 'Compila tutti i campi obbligatori',
        position: 'top',
        duration: 3000
      }, 'danger');
      return;
    }

    const evaluationData = this.evaluationform().value();
    try {
      const evaluation = new Evaluation(evaluationData);
      const loggedUser = this.loggedUser() || await this.$users.getLoggedUser();
      if (this.evaluationKey && this.existingTeacherKey()) {
        // Preserva sempre il docente autore originale in caso di modifica
        evaluation.teacherKey = this.existingTeacherKey();
      } else if (loggedUser) {
        evaluation.teacherKey = loggedUser.key;
      } else if (this.teacherKey) {
        evaluation.teacherKey = this.teacherKey;
      }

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

      if (this.evaluationKey) {
        evaluation.setKey(this.evaluationKey);
        await this.evaluationService.updateEvaluation(evaluation);
      } else {
        await this.evaluationService.addEvaluation(evaluation);
      }

      this.markAsSaved();
      this.toaster.presentToast({
        message: 'Valutazione salvata con successo',
        duration: 3000,
        position: 'bottom'
      }, 'success');
      await this.close();
    } catch (error) {
      console.error('Error saving evaluation:', error);
      this.toaster.presentToast({
        message: formatDbError(error, 'Errore nel salvataggio della valutazione'),
        duration: 4000,
        position: 'bottom'
      }, 'danger');
    }
  }

  printEvaluation() {}

  async ionViewWillEnter() {
    if (this.studentKey) {
      const refreshedStudent = (await this.$users.fetchUser?.(this.studentKey)) || (await this.$users.getUser?.(this.studentKey));
      if (refreshedStudent) {
        this.student.set(refreshedStudent);
      }
    }
  }

  async ngOnInit() {
    this.classKey = this.route.snapshot.queryParams?.['classKey'] || this.route.snapshot.paramMap?.get('classKey') || '';
    this.studentKey = this.route.snapshot.queryParams?.['studentKey'] || this.route.snapshot.paramMap?.get('studentKey') || '';
    this.teacherKey = this.route.snapshot.queryParams?.['teacherKey'] || this.route.snapshot.paramMap?.get('teacherKey') || '';
    this.evaluationKey = this.evaluationSignal().key || this.route.snapshot.paramMap?.get('evaluationKey') || this.route.snapshot.queryParams?.['evaluationKey'] || '';

    if (this.studentKey) {
      const loadedStudent = (await this.$users.fetchUser?.(this.studentKey)) || (await this.$users.getUser?.(this.studentKey));
      if (loadedStudent) {
        this.student.set(loadedStudent);
      }
    }

    const user = await this.$users.getLoggedUser();
    this.loggedUser.set(user || null);
    const activeTeacherKey = this.teacherKey || user?.key || '';

    if (activeTeacherKey && this.classKey && this.$users.getSubjectsByTeacherAndClass) {
      const teacherSubjects = await this.$users.getSubjectsByTeacherAndClass(activeTeacherKey, this.classKey);
      this.subjects.set(teacherSubjects || []);
      if (teacherSubjects?.length > 0 && !this.evaluationModel().subjectKey) {
        this.evaluationform().value.update(v => ({ ...v, subjectKey: teacherSubjects[0].key }));
      }
    }

    this.evaluationSignal.set(new Evaluation(this.evaluation()));
    if (activeTeacherKey) {
      this.activitiesService.getActivities4teacherOnRealtime(
        activeTeacherKey,
        (activities: ActivityModel[]) => {
          this.activities.set(activities);
        },
        [new QueryCondition('classKey', '==', this.classKey)]
      );
    }

    this.evaluationform().value.update(v => ({
      ...v,
      classKey: this.classKey,
      studentKey: this.studentKey
    }));

    if (this.evaluationSignal().key) {
      this.evaluationKey = this.evaluationSignal().key;
      this.existingTeacherKey.set(this.evaluationSignal().teacherKey || '');
      this.title.set('rivedi valutazione');
      this.classKey = this.evaluationSignal().classKey;
      this.studentKey = this.evaluationSignal().studentKey;
      this.activityKey = this.evaluationSignal().activityKey;
      if (this.evaluationSignal().teacherKey) {
        await this.loadAuthorTeacherName(this.evaluationSignal().teacherKey);
      }
      this.evaluationform().value.update(v => ({
        ...v,
        description: this.evaluationSignal().description,
        note: this.evaluationSignal().note,
        data: this.evaluationSignal().data,
        subjectKey: this.evaluationSignal().subjectKey || v.subjectKey,
        classKey: this.evaluationSignal().classKey,
        studentKey: this.evaluationSignal().studentKey
      }));
      this.enclosedDocuments.set((this.evaluationSignal().enclosedDocuments || []).map(doc => new DocumentModel(doc)));
      this.grid.set(this.evaluationSignal().grid);
    } else {
      this.title.set('Nuova valutazione');
    }
    this.markAsSaved();

    this.gridsService.getGridsOnRealtime((grids: Grids[]) => {
      this.griglie.set(grids);
    });

    if (this.evaluationKey) {
      this.title.set('rivedi valutazione');
      this.evaluationService.fetchEvaluation(this.evaluationKey).then(async (evaluation: Evaluation) => {
        if (!evaluation) return;
        this.valutazione = evaluation;
        if (evaluation.teacherKey) {
          this.existingTeacherKey.set(evaluation.teacherKey);
          await this.loadAuthorTeacherName(evaluation.teacherKey);
        }
        this.evaluationform().value.update(v => ({
          ...v,
          description: evaluation.description,
          note: evaluation.note,
          data: evaluation.data,
          grid: evaluation.grid?.key || '',
          subjectKey: evaluation.subjectKey || v.subjectKey,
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
      this.title.set('Nuova valutazione');
    }
  }

  private async loadAuthorTeacherName(teacherKey: string): Promise<void> {
    const author =
      (typeof this.$users.fetchUserOnCache === 'function'
        ? await this.$users.fetchUserOnCache(teacherKey)
        : undefined) ||
      (typeof this.$users.getUser === 'function'
        ? await this.$users.getUser(teacherKey)
        : undefined);
    if (author) {
      this.authorTeacherName.set(`${author.lastName || ''} ${author.firstName || ''}`.trim());
    }
  }
}

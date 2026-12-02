import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { form, schema, FormField, FormRoot, required, minLength, maxLength } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonButtons,
  IonButton,
  IonIcon,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardSubtitle,
  IonCardContent,
  IonItem,
  IonLabel,
  IonGrid,
  IonRow,
  IonCol,
  IonNote,
  IonSpinner,
  IonFab,
  IonFabButton,
  IonInput,
  IonTextarea,
  IonDatetime
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBack,
  calendarOutline,
  timeOutline,
  schoolOutline,
  personOutline,
  create,
  warning,
  checkmarkCircleOutline,
  closeCircleOutline
} from 'ionicons/icons';
import { ActivityModel } from '../models/activityModel';
import { ActivitiesService } from '../services/activities.service';
import { ClasseModel } from 'src/app/pages/classes/models/classModel';
import { UserModel } from 'src/app/shared/models/userModel';
import { UsersRole } from 'src/app/shared/models/usersRole';
import { ClassiService } from 'src/app/pages/classes/services/classi.service';
import { UsersService } from 'src/app/shared/services/users.service';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { formatDbError } from 'src/app/shared/utils/db-error.util';

/**
 * Componente per visualizzare e modificare il dettaglio di un'attività con Signal Forms e OnPush.
 */
@Component({
  selector: 'app-activity-detail',
  templateUrl: './activity-detail.component.html',
  styleUrls: ['./activity-detail.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormField,
    FormRoot,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonButtons,
    IonButton,
    IonIcon,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardSubtitle,
    IonCardContent,
    IonItem,
    IonLabel,
    IonGrid,
    IonRow,
    IonCol,
    IonNote,
    IonSpinner,
    IonFab,
    IonFabButton,
    IonInput,
    IonTextarea,
    IonDatetime
  ]
})
export class ActivityDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly activitiesService = inject(ActivitiesService);
  private readonly classiService = inject(ClassiService);
  private readonly usersService = inject(UsersService);
  private readonly toaster = inject(ToasterService);

  readonly minDate = new Date().toISOString();

  activitySig = signal<ActivityModel | null>(null);
  classe = signal<ClasseModel | null>(null);
  teacher = signal<UserModel | null>(null);
  canEdit = signal<boolean>(false);
  isLoadingSig = signal<boolean>(true);
  errorSig = signal<string | null>(null);
  isEditModeSig = signal<boolean>(false);
  isSubmittedSig = signal<boolean>(false);
  private userRole?: UsersRole;

  activityModel = signal({
    title: '',
    description: '',
    classKey: '',
    date: this.minDate,
    dueDate: ''
  });

  activityForm = form(this.activityModel, schema((s) => {
    required(s.title);
    minLength(s.title, 3);
    maxLength(s.title, 100);
    required(s.description);
    minLength(s.description, 10);
    maxLength(s.description, 500);
    required(s.classKey);
    required(s.date);
  }));

  get activity(): ActivityModel | null { return this.activitySig(); }
  set activity(val: ActivityModel | null) { this.activitySig.set(val); }

  get isLoading(): boolean { return this.isLoadingSig(); }
  set isLoading(val: boolean) { this.isLoadingSig.set(val); }

  get error(): string | null { return this.errorSig(); }
  set error(val: string | null) { this.errorSig.set(val); }

  get isEditMode(): boolean { return this.isEditModeSig(); }
  set isEditMode(val: boolean) { this.isEditModeSig.set(val); }

  get isSubmitted(): boolean { return this.isSubmittedSig(); }
  set isSubmitted(val: boolean) { this.isSubmittedSig.set(val); }

  constructor() {
    addIcons({
      'arrow-back': arrowBack,
      'calendar-outline': calendarOutline,
      'time-outline': timeOutline,
      'school-outline': schoolOutline,
      'person-outline': personOutline,
      'create': create,
      'warning': warning,
      'checkmark-circle-outline': checkmarkCircleOutline,
      'close-circle-outline': closeCircleOutline
    });
  }

  async ngOnInit() {
    const activityKey = this.route.snapshot.paramMap.get('activityKey');

    if (!activityKey) {
      this.errorSig.set('Nessuna attività specificata');
      this.isLoadingSig.set(false);
      return;
    }

    try {
      const [claims, loggedUser, activity] = await Promise.all([
        this.usersService.getCustomClaims4LoggedUser ? this.usersService.getCustomClaims4LoggedUser() : Promise.resolve(null),
        this.usersService.getLoggedUser ? this.usersService.getLoggedUser() : Promise.resolve(null),
        this.activitiesService.getActivity(activityKey)
      ]);
      const role = (claims?.role ?? loggedUser?.role) as UsersRole | undefined;
      this.userRole = role;

      if (!activity) {
        this.errorSig.set('Attività non trovata');
        this.isLoadingSig.set(false);
        return;
      }

      this.activitySig.set(activity);

      const loggedUserKey = loggedUser?.key;
      const isTeacherOwner = !activity.teacherKey || (!!loggedUserKey && activity.teacherKey === loggedUserKey);
      this.canEdit.set(
        role === UsersRole.ADMIN ||
        (role === UsersRole.TEACHER && isTeacherOwner)
      );

      this.initializeForm();

      await Promise.all([
        this.loadClassDetails(),
        this.loadTeacherDetails()
      ]);
    } catch (err) {
      console.error('Errore nel caricamento dei dettagli:', err);
      this.errorSig.set('Si è verificato un errore nel caricamento dei dettagli');
    } finally {
      this.isLoadingSig.set(false);
    }
  }

  private async loadClassDetails() {
    const act = this.activitySig();
    if (!act?.classKey) return;

    try {
      const classe = await this.classiService.fetchClasse(act.classKey);
      if (classe) {
        this.classe.set(classe);
      }
    } catch (error) {
      console.error('Errore nel caricamento della classe:', error);
    }
  }

  private async loadTeacherDetails() {
    const act = this.activitySig();
    if (!act?.teacherKey) return;

    try {
      const teacher = await this.usersService.fetchUser(act.teacherKey);
      if (teacher) {
        this.teacher.set(teacher);
      }
    } catch (error) {
      console.error('Errore nel caricamento del docente:', error);
    }
  }

  private initializeForm(): void {
    const act = this.activitySig();
    const initialValues = {
      title: act?.title || '',
      description: act?.description || '',
      classKey: act?.classKey || '',
      date: act?.date || this.minDate,
      dueDate: act?.dueDate ? String(act.dueDate) : ''
    };
    this.activityModel.set(initialValues);
    this.activityForm().reset(initialValues);
  }

  toggleEditMode(): void {
    if (!this.canEdit()) return;
    const nextMode = !this.isEditModeSig();
    this.isEditModeSig.set(nextMode);
    if (!nextMode) {
      this.initializeForm();
    }
  }

  async onSubmit(): Promise<void> {
    if (!this.canEdit()) {
      this.errorSig.set('Operazione non consentita: permessi insufficienti');
      return;
    }

    this.isSubmittedSig.set(true);

    if (!this.activityForm().valid()) {
      return;
    }

    const act = this.activitySig();
    if (!act?.key) {
      this.errorSig.set('Impossibile salvare: ID attività mancante');
      return;
    }

    this.isLoadingSig.set(true);
    this.errorSig.set(null);

    try {
      const formValue = this.activityForm().value();
      const updatedActivity = new ActivityModel({
        ...act,
        ...formValue,
        key: act.key,
        date: formValue.date,
        dueDate: formValue.dueDate || ''
      }).setKey(act.key);

      await this.activitiesService.updateActivity(updatedActivity.key, updatedActivity);
      this.activitySig.set(updatedActivity);
      this.isEditModeSig.set(false);

      await this.toaster.presentToast({
        message: 'Attività aggiornata con successo',
        duration: 2500,
        position: 'bottom'
      }, 'success');
    } catch (error) {
      console.error('Errore durante il salvataggio:', error);
      const errorMessage = formatDbError(error, 'Errore durante il salvataggio dell\'attività');
      this.errorSig.set(errorMessage);
      await this.toaster.presentToast({
        message: errorMessage,
        duration: 4000,
        position: 'bottom'
      }, 'danger');
    } finally {
      this.isLoadingSig.set(false);
    }
  }

  onCancelEdit(): void {
    this.isEditModeSig.set(false);
    this.initializeForm();
  }

  goBack() {
    if (this.userRole === UsersRole.STUDENT) {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.router.navigate(['/activities-list']);
  }

  editActivity() {
    const act = this.activitySig();
    if (act?.key) {
      this.router.navigate(['/activity-dialog', act.key]);
    }
  }
}

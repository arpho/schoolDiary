import { Component, OnInit, Input, signal, effect, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  ModalController,
  IonBackButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonTitle,
  IonToolbar,
  IonLabel,
  IonButton,
  IonItem,
  IonButtons,
  IonSegment,
  IonSegmentButton
} from '@ionic/angular/standalone';

import { FormsModule } from '@angular/forms';
import { UsersRole } from 'src/app/shared/models/usersRole';
import { UserModel } from 'src/app/shared/models/userModel';
import { ClasseModel } from 'src/app/pages/classes/models/classModel';
import { UsersService } from 'src/app/shared/services/users.service';
import { ClassiService } from '../../classes/services/classi.service';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { formatDbError } from 'src/app/shared/utils/db-error.util';
import { ActivatedRoute, Router } from '@angular/router';
import { ReservedNotes4studentComponent } from "../components/reserved-notes4student/reserved-notes4student.component";
import { Evaluation4StudentComponent } from "../components/evaluation4-student/evaluation4-student.component";
import { UserGeneralities2Component } from '../components/user-generalities2/user-generalities2.component';
import { StudentAvatarComponent } from '../components/student-avatar/student-avatar.component';
import { StudentDisabilityComponent } from '../components/student-disability/student-disability.component';
import { DisabilityData } from '../components/student-disability/student-disability.component';
import { StudentDisabilityAiSummaryService } from 'src/app/shared/services/student-disability-ai-summary.service';
import { HasUnsavedChanges } from 'src/app/shared/guards/pending-changes.guard';
import { addIcons } from 'ionicons';
import { personOutline, sparklesOutline, documentTextOutline, menu, close, accessibilityOutline } from 'ionicons/icons';
import { AlertController } from '@ionic/angular/standalone';

type TabType = 'generalita' | 'disabilita' | 'note' | 'valutazioni';

/**
 * Pagina di dialogo principale per la gestione di un utente.
 * Integra i componenti per generalità, note riservate e valutazioni in tab separati.
 */
@Component({
  selector: 'app-user-dialog',
  templateUrl: './user-dialog.page.html',
  styleUrls: ['./user-dialog.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    IonBackButton,
    IonContent,
    IonHeader,
    IonIcon,
    IonTitle,
    IonToolbar,
    IonLabel,
    IonItem,
    IonButton,
    IonButtons,
    UserGeneralities2Component,
    ReservedNotes4studentComponent,
    Evaluation4StudentComponent,
    StudentAvatarComponent,
    StudentDisabilityComponent,
    IonSegment,
    IonSegmentButton
]
})
export class UserDialogPage implements OnInit, HasUnsavedChanges {
  @ViewChild(UserGeneralities2Component) generalitiesComp!: UserGeneralities2Component;

  // Gestione sidebar e tab
  selectedTab = signal<TabType>('generalita');
  sidebarOpen = signal<boolean>(false);

  selectTab(tab: TabType) {
    this.selectedTab.set(tab);
    this.sidebarOpen.set(false);
  }

  toggleSidebar() {
    this.sidebarOpen.update(v => !v);
  }
  nomeStudente() {
    return this.user()?.lastName + " " + this.user()?.firstName;
  }

  editedUser($event: any | UserModel) {
    this.user.set(new UserModel($event));
  }

  /** Aggiorna la foto profilo dopo l'upload */
  onPhotoChanged(newUrl: string) {
    const updated = new UserModel({ ...this.user(), photoUrl: newUrl });
    this.user.set(updated);
    if (updated.key) {
      this.$users.updateUser(updated.key, updated)
        .then(() => this.toaster.presentToast({ message: 'Foto profilo aggiornata con successo', duration: 2000, position: 'bottom' }, 'success'))
        .catch(e => {
          console.error('Errore salvataggio photoUrl:', e);
          this.toaster.presentToast({
            message: formatDbError(e, 'Errore durante il salvataggio della foto profilo'),
            duration: 4000,
            position: 'bottom'
          }, 'danger');
        });
    }
  }

  /** Timer per debounce del salvataggio disabilità */
  private _disabilitySaveTimer: ReturnType<typeof setTimeout> | null = null;
  private _summaryGenerationVersion = 0;
  isGeneratingDisabilitySummary = signal<boolean>(false);

  /** Aggiorna i dati disabilità + PDP quando il sotto-componente emette e rigenera il riassunto IA */
  onDisabilityChanged(data: DisabilityData) {
    const draft = new UserModel({
      ...this.user(),
      DVA: data.DVA,
      DSA: data.DSA,
      BES: data.BES,
      ADHD: data.ADHD,
      SSHL: data.SSHL,
      noteDisabilita: data.noteDisabilita,
      pdpUrl: data.pdpUrl
    });

    const provisionalSummary = this.aiSummaryService.hasDisabilityData(draft)
      ? this.aiSummaryService.buildLocalFallbackSummary(draft)
      : '';
    draft.riassuntoDisabilita = provisionalSummary;

    this.user.set(draft);

    // Persistere su Firestore con debounce e rigenerare il riassunto IA
    if (draft.key) {
      if (this._disabilitySaveTimer) clearTimeout(this._disabilitySaveTimer);
      this._disabilitySaveTimer = setTimeout(() => {
        this._disabilitySaveTimer = null;
        void this.saveDisabilityAndGenerateSummary(this.user());
      }, 800);
    }
  }

  /** Forza la rigenerazione manuale del riassunto IA nel tab Disabilità */
  onRegenerateDisabilitySummary() {
    if (this._disabilitySaveTimer) {
      clearTimeout(this._disabilitySaveTimer);
      this._disabilitySaveTimer = null;
    }
    void this.saveDisabilityAndGenerateSummary(this.user());
  }

  private async saveDisabilityAndGenerateSummary(snapshotUser: UserModel): Promise<void> {
    if (!snapshotUser?.key) return;
    const version = ++this._summaryGenerationVersion;
    const hasData = this.aiSummaryService.hasDisabilityData(snapshotUser);

    this.isGeneratingDisabilitySummary.set(hasData);

    try {
      // 1. Salva subito i dati aggiornati (con il riassunto provvisorio o vuoto) su Firestore
      await this.$users.updateUser(snapshotUser.key, snapshotUser);

      // 2. Se sono presenti dati sulla disabilità, genera la sintesi IA con Gemini e aggiorna il DB
      if (hasData) {
        const aiSummary = await this.aiSummaryService.generateFreshSummary(snapshotUser);
        if (version === this._summaryGenerationVersion && aiSummary) {
          const updatedWithAi = new UserModel({
            ...this.user(),
            riassuntoDisabilita: aiSummary
          });
          this.user.set(updatedWithAi);
          await this.$users.updateUser(updatedWithAi.key, updatedWithAi);
        }
      }

      if (version === this._summaryGenerationVersion) {
        this.toaster.presentToast({ message: 'Dati disabilità e sintesi IA salvati', duration: 1500, position: 'bottom' }, 'success');
      }
    } catch (e) {
      console.error('Errore salvataggio dati disabilità:', e);
      this.toaster.presentToast({
        message: formatDbError(e, 'Errore durante il salvataggio dei dati BES/PDP'),
        duration: 4000,
        position: 'bottom'
      }, 'danger');
    } finally {
      if (version === this._summaryGenerationVersion) {
        this.isGeneratingDisabilitySummary.set(false);
      }
    }
  }

  // Variabili di stato
  @Input() userKey: string = ""
  user = signal<UserModel>(new UserModel({ role: UsersRole.STUDENT }));

  @Input()
  set classKey(value: string | null) {
    if (value) {
      this._updateUserClass(value);
    }
  }

  get classKey(): string | null {
    return this.user()?.classKey || null;
  }

  // Metodo privato per aggiornare la classe dell'utente
  private _updateUserClass(classKeyValue: string) {
    const currentUser = this.user();
    if (currentUser) {
      // Crea un nuovo array di classi senza duplicati
      const updatedClasses = Array.from(new Set([
        ...(currentUser.classes || []).filter(c => c !== classKeyValue), // Rimuovi il valore se già presente
        classKeyValue
      ]));

      const updatedUser = new UserModel({
        ...currentUser,
        classes: updatedClasses,
        classKey: classKeyValue  // Sovrascrivi classKey invece di aggiungerlo
      });
      this.user.set(updatedUser);
    }
  }
  usersClasses = signal<ClasseModel[]>([]);
  elencoClassi = toSignal(this.$classes.getClassiOnRealtime(), { initialValue: [] });
  loggedUser = signal<UserModel>(new UserModel({ role: UsersRole.STUDENT }));
  $UsersRole = UsersRole;

  rolesValue: any[] = [];

  constructor(
    private readonly route: ActivatedRoute,
    private readonly $users: UsersService,
    private readonly $classes: ClassiService,
    private readonly toaster: ToasterService,
    private readonly router: Router,
    private readonly modalCtrl: ModalController,
    private readonly alertCtrl: AlertController,
    private readonly aiSummaryService: StudentDisabilityAiSummaryService
  ) {
    addIcons({
      'person': personOutline,
      'sparkles': sparklesOutline,
      'document-text': documentTextOutline,
      'accessibility-outline': accessibilityOutline,
      'menu': menu,
      'close': close
    });

    // Inizializzazione nel constructor


    effect(() => {
      this.usersClasses.set(this.user().assignedClasses);
    });
  }

  // Metodo del ciclo di vita di Ionic
  async ionViewWillEnter() {
    const modal = await this.modalCtrl.getTop();
    const classKey = modal?.componentProps?.['classKey'];
    if (classKey) {
      this._updateUserClass(classKey);
    }
  }

  async ngOnInit() {
    const loggedUser = await this.$users.getLoggedUser();
    if (loggedUser) {
      this.loggedUser.set(loggedUser);
    }

    const routeUserKey = this.route.snapshot.paramMap.get('userKey');
    if (routeUserKey) {
      this.userKey = routeUserKey;
    }

    const classKeyValue = this.classKey;
    if (classKeyValue) {
      this._updateUserClass(classKeyValue);
    }

    if (this.userKey) {
      try {
        const user = await this.$users.fetchUserOnCache(this.userKey);
        if (user instanceof UserModel) {
          this.user.set(user);
        }
      } catch (error) {
        console.error("Errore nel caricamento dell'utente:", error);
      }
    }

    this.rolesValue = Object.values(UsersRole).filter(v => typeof v === 'number');
  }


  hasUnsavedChanges(): boolean {
    return !!(this.generalitiesComp && this.generalitiesComp.hasUnsavedChanges());
  }

  async dismiss() {
    if (this._disabilitySaveTimer) {
      clearTimeout(this._disabilitySaveTimer);
      this._disabilitySaveTimer = null;
      await this.saveDisabilityAndGenerateSummary(this.user());
    }
    this.modalCtrl.dismiss();
  }

  save() {
    const user = this.user();
    user.key = this.user()?.key;
    const claims = {
      role: user.role,
      classes: user.classes,
      classKey: user.classKey || user.classe || null
    };
    if (user.key) {
      this.$users.updateUser(user.key, user)
        .then(() => this.toaster.presentToast({ message: "Utente aggiornato con successo", duration: 2500, position: "bottom" }, 'success'))
        .catch((err) => this.toaster.presentToast({
          message: formatDbError(err, "Errore durante l'aggiornamento dell'utente"),
          duration: 4000,
          position: "bottom"
        }, 'danger'));

      if (this.loggedUser().role === UsersRole.ADMIN) {
        this.$users.setUserClaims2user(user.key, claims)
          .then(() => this.toaster.presentToast({ message: "Autorizzazioni aggiornate", duration: 2500, position: "bottom" }, 'success'))
          .catch((err) => this.toaster.presentToast({
            message: formatDbError(err, "Errore durante l'aggiornamento delle autorizzazioni"),
            duration: 4000,
            position: "bottom"
          }, 'danger'));
      }
    } else {
      this.$users.createUser(user)
        .then(() => {
          this.toaster.presentToast({ message: "Utente creato con successo", duration: 2500, position: "bottom" }, 'success');
          this.modalCtrl.dismiss();
        })
        .catch((err) => this.toaster.presentToast({
          message: formatDbError(err, "Errore durante la creazione dell'utente"),
          duration: 4000,
          position: "bottom"
        }, 'danger'));
    }
  }
}


import { ChangeDetectorRef, Component, effect, input, OnInit, signal, ChangeDetectionStrategy, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { form, schema, FormField, FormRoot } from '@angular/forms/signals';
import { ClassiService } from 'src/app/pages/classes/services/classi.service';
import { addIcons } from 'ionicons';
import {
  saveOutline, documentTextOutline, trash, add,
  copyOutline, openOutline, schoolOutline, accessibilityOutline,
  personOutline, refreshOutline
} from 'ionicons/icons';
import { DocumentModel } from 'src/app/pages/classes/models/documentModel';
import {
  IonContent,
  IonItem,
  IonLabel,
  IonInput,
  IonSelect,
  IonSelectOption,
  IonFooter,
  IonFabButton,
  IonIcon,
  IonNote,
  IonFab,
  IonTextarea,
  IonButton,
  IonGrid,
  IonRow,
  IonCol,
  IonList
} from '@ionic/angular/standalone';
import { UserModel } from 'src/app/shared/models/userModel';
import { UsersRole } from 'src/app/shared/models/usersRole';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { UsersService } from 'src/app/shared/services/users.service';
import { formatDbError } from 'src/app/shared/utils/db-error.util';
import { ClasseModel } from 'src/app/pages/classes/models/classModel';
import { IonTextareaCustomEvent } from '@ionic/core';
import { ClassesFieldComponent } from 'src/app/pages/classes/components/classes-field/classes-field.component';
import { TextareaChangeEventDetail } from "@ionic/angular";
import { AssignedClass } from 'src/app/pages/subjects-list/models/assignedClass';
/**
 * Componente per la gestione delle generalità di un utente.
 * Gestisce dati anagrafici, ruolo, disabilità, PDP e assegnazione classi.
 */
@Component({
  selector: 'app-user-generalities2',
  templateUrl: './user-generalities2.component.html',
  styleUrls: ['./user-generalities2.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    IonContent,
    IonIcon,
    IonLabel,
    IonItem,
    IonSelectOption,
    IonNote,
    ClassesFieldComponent,
    IonFooter,
    IonFab,
    IonFabButton,
    IonTextarea,
    IonInput,
    IonSelect,
    IonButton,
    IonGrid,
    IonRow,
    IonCol,
    IonList,
    FormField,
    FormRoot
]
})
export class UserGeneralities2Component implements OnInit {
  user = input.required<UserModel>();

  rolesValue: any[] = [];
  rolesName: string[] = [];
  elencoClassi = signal<ClasseModel[]>([]);

  usersClasses = signal<AssignedClass[]>([]);
  $UsersRole = UsersRole;
  isAdmin = signal<boolean>(false);

  userModel = signal({
    firstName: '',
    lastName: '',
    userName: '',
    email: '',
    role: UsersRole.STUDENT,
    DVA: false,
    DSA: false,
    BES: false,
    ADHD: false,
    noteDisabilita: '',
    pdpUrl: '',
    phoneNumber: '',
    birthDate: '',
    classKey: '',
    classes: [] as string[]
  });

  userForm = form(this.userModel, schema((s) => ({})));

  /** Lista locale dei documenti PDP per lo studente */
  pdpList = signal<DocumentModel[]>([]);
  constructor(
    private $users: UsersService,
    private $classes: ClassiService,
    private toaster: ToasterService,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({
      'save': saveOutline,
      'pdf': documentTextOutline,
      'trash': trash,
      'add': add,
      'copy-outline': copyOutline,
      'open-outline': openOutline,
      'school-outline': schoolOutline,
      'accessibility-outline': accessibilityOutline,
      'person-outline': personOutline,
      'document-text-outline': documentTextOutline,
      'refresh-outline': refreshOutline
    });

    effect(() => {
      const user = this.user();
      if (user.key) {
        this.syncFormWithUser(user);
      }
    }, { allowSignalWrites: true });
  }

  onClassesChange(classes: AssignedClass[]) {
    this.usersClasses.set(classes);
    this.userForm().value.update(v => ({...v, classes: classes.map(c => c.key) }));
  }

  onNoteDisabilitaChange($event: IonTextareaCustomEvent<TextareaChangeEventDetail>) {
    const value = $event.detail.value || '';
    this.userForm().value.update(v => ({...v, noteDisabilita: value }));
  }

  private readonly userEffect = effect(async () => {
    const loggedUser = await this.$users.getLoggedUser();
    const user = this.user();
    if (loggedUser) {
      this.isAdmin.set(loggedUser.role === UsersRole.ADMIN);
      this.elencoClassi.set(loggedUser.assignedClasses);
    }
    this.usersClasses.set(this.elencoClassi().map(c => new AssignedClass(c)));
    if (user.key) {
      if (user.classesKey) {
        const classPromises = user.classesKey.map((classKey: string) => this.$classes.fetchClasseOnCache(classKey));
        await Promise.all(classPromises);
      }
      this.syncFormWithUser(user);
    }
  });

  ngOnInit() {
    this.cdr.detectChanges();
    this.rolesValue = Object.values(UsersRole).filter(v => typeof v === 'number');
  }

  ngAfterViewInit() {
    setTimeout(() => this.cdr.detectChanges());
  }

  generatePassword(): string {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let password = '';
    for (let i = 0; i < 8; i++) {
      password += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    return password;
  }

  regenerateEmail() {
    const v = this.userForm().value();
    if (v.firstName && v.lastName) {
      const cleanFirstName = v.firstName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '');
        
      const cleanLastName = v.lastName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '');
        
      const newEmail = `${cleanFirstName}.${cleanLastName}.studenti@iiscuriesraffa.it`;
      
      this.userForm().value.update(current => ({...current, email: newEmail }));
      this.userForm().markAsDirty();
    } else {
      this.toaster.presentToast({
        message: 'Inserisci nome e cognome per generare l\'email',
        duration: 2000,
        position: 'bottom'
      });
    }
  }

  save() {
    const formValue = this.userForm().value();
    // Escludiamo pdpUrl dal formValue: il campo del form è una stringa ausiliaria,
    // mentre il vero pdpUrl è un DocumentModel[] gestito separatamente tramite pdpList signal.
    const { pdpUrl: _ignoredPdpUrl, ...formValueWithoutPdp } = formValue;
    const userData = {
      ...this.user(),
      ...formValueWithoutPdp,
      role: this.isAdmin() ? formValueWithoutPdp.role : (this.user().role || UsersRole.STUDENT),
      pdpUrl: this.pdpList(),
      assignedClasses: this.usersClasses()
    };
    const user = new UserModel(userData);
    const claims = {
      role: user.role,
      classes: user.classes,
      classKey: user.classKey || user.classe || null,
    };
    if (user.key) {
      this.updateUser(user, claims);
    } else {
      user.password = this.generatePassword();
      this.createUser(user, claims);
    }
  }

  /** Attiva/disattiva un chip di disabilità */
  toggleChip(field: 'DVA' | 'DSA' | 'BES' | 'ADHD'): void {
    const current = this.userForm().value()[field];
    this.userForm().value.update(v => ({...v, [field]: !current }));
    this.userForm().markAsDirty();
  }

  /** Aggiunge un documento PDP vuoto alla lista */
  addPdp(): void {
    this.pdpList.update(list => [...list, new DocumentModel()]);
  }

  /** Rimuove il documento PDP all'indice specificato */
  removePdp(index: number): void {
    this.pdpList.update(list => list.filter((_, i) => i !== index));
  }

  /** Apre il link in una nuova scheda */
  openLink(url: string): void {
    if (url) {
      window.open(url, '_blank');
    }
  }

  /** Copia il link negli appunti */
  copyLink(url: string): void {
    if (url) {
      navigator.clipboard.writeText(url).then(() => {
        this.toaster.presentToast({
          message: 'Link copiato negli appunti',
          duration: 1500,
          position: 'bottom'
        });
      }).catch(() => {
        this.toaster.presentToast({
          message: 'Impossibile copiare il link',
          duration: 1500,
          position: 'bottom'
        });
      });
    }
  }

  private updateUser(user: UserModel, claims: any) {
    this.$users.updateUser(user.key, user)
      .then(() => {
        this.toaster.presentToast({
          message: "Utente aggiornato con successo",
          duration: 2500,
          position: "bottom"
        }, 'success');
        // Resettiamo il form per pulire lo stato dirty ed evitare l'avviso di modifiche non salvate
        this.userForm().reset(this.userForm().value());
        if (this.isAdmin()) {
          return this.updateUserClaims(user.key, claims);
        }
        return undefined;
      })
      .catch(error => {
        console.error("Errore aggiornamento utente:", error);
        this.toaster.presentToast({
          message: formatDbError(error, "Errore durante l'aggiornamento dell'utente"),
          duration: 4000,
          position: "bottom"
        }, 'danger');
      });
  }

  private createUser(user: UserModel, claims: any) {
    this.$users.createUser(user)
      .then((newUserId: string) => {

        this.toaster.presentToast({
          message: "Utente creato con successo",
          duration: 2500,
          position: "bottom"
        }, 'success');
        // Resettiamo il form per pulire lo stato dirty ed evitare l'avviso di modifiche non salvate
        this.userForm().reset(this.userForm().value());
        const targetUserId = user.key || newUserId;
        if (this.isAdmin() && targetUserId) {
          return this.updateUserClaims(targetUserId, claims);
        }
        return undefined;
      })
      .catch(error => {
        console.error("Error creating user:", error);
        this.toaster.presentToast({
          message: formatDbError(error, "Errore durante la creazione dell'utente"),
          duration: 4000,
          position: "bottom"
        }, 'danger');
      });
  }

  private updateUserClaims(userId: string, claims: any) {
    return this.$users.setUserClaims2user(userId, claims)
      .then(async (data: any) => {

        this.toaster.presentToast({
          message: "Autorizzazioni aggiornate con successo",
          duration: 2500,
          position: "bottom"
        }, 'success');
      })
      .catch(error => {
        console.error("Error setting claims:", error);
        this.toaster.presentToast({
          message: formatDbError(error, "Errore durante l'aggiornamento delle autorizzazioni"),
          duration: 4000,
          position: "bottom"
        }, 'danger');
      });
  }

  getErrorMessage(controlName: any): string {
    return 'Campo non valido';
  }

  isFieldInvalid(controlName: string): boolean {
    return false;
  }

  syncFormWithUser(user: UserModel) {
    if (user.key) {
      try {
        this.userForm().value.update(v => ({...v,
          firstName: user.firstName || '',
          lastName: user.lastName || '',
          userName: user.userName || '',
          email: user.email || '',
          role: user.role || UsersRole.STUDENT,
          DVA: user.DVA || false,
          DSA: user.DSA || false,
          BES: user.BES || false,
          ADHD: user.ADHD || false,
          noteDisabilita: user.noteDisabilita || '',
          pdpUrl: '',
          phoneNumber: user.phoneNumber || '',
          birthDate: user.birthDate ? String(user.birthDate) : '',
          classKey: user.classKey || '',
          classes: user.classesKey || []
        }));

        if (user.pdpUrl && Array.isArray(user.pdpUrl)) {
          this.pdpList.set(user.pdpUrl.map(doc => new DocumentModel({ ...doc })));
        } else {
          this.pdpList.set([]);
        }

        this.usersClasses.set(user.assignedClasses || []);
        this.cdr.detectChanges();
      } catch (error) {
        console.error("Errore sincronizzazione form:", error);
      }
    }
  }

  /**
   * Verifica se ci sono modifiche non salvate nel form.
   */
  hasUnsavedChanges(): boolean {
    return this.userForm().dirty();
  }
}


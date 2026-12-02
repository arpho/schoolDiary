import { Component, computed, OnInit, signal, CUSTOM_ELEMENTS_SCHEMA, inject, ChangeDetectionStrategy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActionSheetController, AlertController } from '@ionic/angular/standalone';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonCard,
  IonIcon,
  IonItem,
  IonBackButton,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonLabel
} from '@ionic/angular/standalone';
import { UserModel } from 'src/app/shared/models/userModel';
import { UsersRole } from 'src/app/shared/models/usersRole';
import { UsersService } from 'src/app/shared/services/users.service';
import { addIcons } from 'ionicons';
import {
  create,
  close,
  save,
  trash,
  ellipsisVertical,
  school,
  easel,
  shieldHalf
} from 'ionicons/icons';
import { Router } from '@angular/router';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { formatDbError } from 'src/app/shared/utils/db-error.util';
import { ClassiService } from '../../classes/services/classi.service';
import { ClasseModel } from '../../classes/models/classModel';

/**
 * Pagina che visualizza l'elenco degli utenti.
 * Permette di filtrare gli utenti per nome, classe e ruolo, e di gestirli (modifica/eliminazione).
 */
@Component({
  selector: 'app-users-list',
  templateUrl: './users-list.page.html',
  styleUrls: ['./users-list.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    CommonModule,
    FormsModule,
    IonItem,
    IonCard,
    IonIcon,
    IonBackButton,
    IonSearchbar,
    IonSelect,
    IonSelectOption,
    IonLabel
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class UsersListPage implements OnInit {
  private selectedUser: UserModel | null = null;

  async showUserActions(user: UserModel) {
    console.log("showUserActions", user);
    this.selectedUser = user;
    const actionSheet = await this.actionSheetController.create({
      header: `${user.lastName} ${user.firstName}`,
      subHeader: user.email,
      buttons: [
        {
          text: 'Modifica',
          icon: 'create',
          handler: () => {
            this.editUser(user.key);
          }
        },
        {
          text: 'Elimina',
          role: 'destructive',
          icon: 'trash',
          handler: () => {
            this.deleteUser(user.key);
          }
        },
        {
          text: 'Annulla',
          role: 'cancel',
          icon: 'close'
        }
      ]
    });

    await actionSheet.present();
  }

  async deleteUser(userKey: string) {
    if (!userKey) return;
    const target = this.userList().find(u => u.key === userKey) || this.selectedUser;
    const displayName = target ? this.factoryName(target) : userKey;

    const alert = await this.alertController.create({
      header: 'Conferma eliminazione',
      message: `Sei sicuro di voler eliminare l'utente "${displayName}"?`,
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
              await this.usersService.deleteUser(userKey);
              this.userList.update(list => list.filter(u => u.key !== userKey));
              await this.toaster.presentToast({
                message: 'Utente eliminato con successo',
                duration: 2500,
                position: 'bottom'
              }, 'success');
            } catch (error) {
              console.error('Errore durante l\'eliminazione dell\'utente:', error);
              await this.toaster.presentToast({
                message: formatDbError(error, 'Errore durante l\'eliminazione dell\'utente'),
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

  editUser(userKey: string) {
    this.router.navigate(['user-dialog', userKey]);
  }

  private readonly usersService = inject(UsersService);
  private readonly router = inject(Router);
  private readonly toaster = inject(ToasterService);
  private readonly classesService = inject(ClassiService);
  private readonly actionSheetController = inject(ActionSheetController);
  private readonly alertController = inject(AlertController);

  userList = signal<UserModel[]>([]);
  classes = toSignal(this.classesService.getClassiOnRealtime(), { initialValue: [] });
  usersRole = UsersRole;

  searchTerm = signal<string>('');
  selectedClass = signal<string>('');
  selectedRole = signal<string | number>('');

  users2BeShown = computed(() => {
    const list = this.userList();
    const term = this.searchTerm().toLowerCase().trim();
    const classFilter = this.selectedClass();
    const rawRole = this.selectedRole();
    const roleFilter = rawRole !== '' && rawRole !== null && rawRole !== undefined ? Number(rawRole) : null;

    let filteredUsers = list;

    if (term) {
      filteredUsers = filteredUsers.filter(user =>
        user.firstName?.toLowerCase().includes(term) ||
        user.lastName?.toLowerCase().includes(term) ||
        user.email?.toLowerCase().includes(term) ||
        this.factoryName(user).toLowerCase().includes(term)
      );
    }

    if (classFilter) {
      filteredUsers = filteredUsers.filter(user => user.classKey === classFilter);
    }

    if (roleFilter !== null && !Number.isNaN(roleFilter)) {
      filteredUsers = filteredUsers.filter(user => user.role === roleFilter);
    }

    return [...filteredUsers].sort((a, b) => this.factoryName(a).localeCompare(this.factoryName(b)));
  });

  constructor() {
    addIcons({
      ellipsisVertical,
      create,
      close,
      save,
      trash,
      school,
      easel,
      shieldHalf
    });
  }

  private factoryName(user: UserModel): string {
    return `${user.lastName || ''} ${user.firstName || ''}`.trim();
  }

  ngOnInit() {
    const cb = (users: UserModel[]) => {
      this.userList.set(users);
    };
    this.usersService.getUsersOnRealTime(cb);
  }

  getRoleIcon(role: UsersRole): string {
    switch (role) {
      case UsersRole.STUDENT:
        return 'school';
      case UsersRole.TEACHER:
        return 'easel';
      case UsersRole.ADMIN:
        return 'shield-half';
      default:
        return 'person';
    }
  }

  getRoleLabel(role: UsersRole): string {
    switch (role) {
      case UsersRole.STUDENT:
        return 'Studente';
      case UsersRole.TEACHER:
        return 'Docente';
      case UsersRole.ADMIN:
        return 'Amministratore';
      default:
        return 'Utente';
    }
  }

  getRoleClass(role: UsersRole): string {
    switch (role) {
      case UsersRole.STUDENT:
        return 'role-student';
      case UsersRole.TEACHER:
        return 'role-teacher';
      case UsersRole.ADMIN:
        return 'role-admin';
      default:
        return 'role-unknown';
    }
  }

  getStudentClassName(classKey: string): string {
    if (!classKey) return 'Non assegnata';
    const found = this.classes().find(c => c.key === classKey);
    return found ? found.classe : 'Non assegnata';
  }

  getTeacherClassesNames(assignedClasses: any[]): string {
    if (!assignedClasses || assignedClasses.length === 0) {
      return 'Nessuna classe';
    }
    return assignedClasses
      .map(ac => {
        if (ac && ac.classe) return ac.classe;
        const key = ac && ac.key;
        if (key) {
          const found = this.classes().find(c => c.key === key);
          return found ? found.classe : '';
        }
        return '';
      })
      .filter(name => !!name)
      .join(', ') || 'Nessuna classe';
  }

}

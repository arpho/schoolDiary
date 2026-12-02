import { Component, OnInit, signal, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { UsersService } from 'src/app/shared/services/users.service';
import { UserModel } from 'src/app/shared/models/userModel';
import { DashboardAdminComponent } from 'src/app/shared/components/dashboard-admin/dashboard-admin';
import { UsersRole } from 'src/app/shared/models/usersRole';
import { DashboardTeacherComponent } from 'src/app/shared/components/dashboard-teacher/dashboard-teacher';
import { DashboardStudentComponent } from 'src/app/shared/components/dashboard-student/dashboard-student';
import { UserMenuComponent } from 'src/app/shared/components/user-menu/user-menu.component';
import { ConnectionStatusComponent } from "src/app/shared/components/connectionStatus/connection-status/connection-status.component";

/**
 * Pagina della Dashboard.
 * Visualizza il componente dashboard appropriato (Admin, Teacher, Student) in base al ruolo dell'utente loggato.
 */
@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    CommonModule,
    FormsModule,
    UserMenuComponent,
    ConnectionStatusComponent
  ]
})
export class DashboardPage implements OnInit {
  private Users = inject(UsersService);

  loggdUser = signal<UserModel>(new UserModel());
  dashboards = {
    [UsersRole.ADMIN]: DashboardAdminComponent,
    [UsersRole.TEACHER]: DashboardTeacherComponent,
    [UsersRole.STUDENT]: DashboardStudentComponent
  }

  async ngOnInit() {
    const loggedUser = await this.Users.getLoggedUser();
    if (loggedUser) {
      console.log("loggedUser", loggedUser)
      this.loggdUser.set(loggedUser)
      console.log("loggdUser", this.loggdUser())
      console.log("role", this.loggdUser().role)
      console.log("dashboard", this.dashboards[this.loggdUser().role])
    }
  }
}

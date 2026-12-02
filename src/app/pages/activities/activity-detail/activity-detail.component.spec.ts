import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ActivityDetailComponent } from './activity-detail.component';
import { ActivatedRoute } from '@angular/router';
import { ActivitiesService } from '../services/activities.service';
import { ActivityModel } from '../models/activityModel';
import { ClassiService } from '../../classes/services/classi.service';
import { UsersService } from 'src/app/shared/services/users.service';
import { UsersRole } from 'src/app/shared/models/usersRole';
import { UserModel } from 'src/app/shared/models/userModel';
import { ToasterService } from 'src/app/shared/services/toaster.service';

describe('ActivityDetailComponent', () => {
  let component: ActivityDetailComponent;
  let fixture: ComponentFixture<ActivityDetailComponent>;
  let updateActivitySpy: jasmine.Spy;
  let getClaimsSpy: jasmine.Spy;
  let getLoggedUserSpy: jasmine.Spy;
  let presentToastSpy: jasmine.Spy;

  beforeEach(async () => {
    const existingActivity = new ActivityModel({
      key: '1',
      title: 'Titolo iniziale',
      description: 'Descrizione valida iniziale',
      classKey: 'class-1',
      teacherKey: 'teacher-1',
      date: '2025-05-10T00:00:00.000Z'
    }).setKey('1');

    updateActivitySpy = jasmine.createSpy('updateActivity').and.returnValue(Promise.resolve());
    getClaimsSpy = jasmine.createSpy('getCustomClaims4LoggedUser').and.returnValue(Promise.resolve({ role: UsersRole.TEACHER }));
    getLoggedUserSpy = jasmine.createSpy('getLoggedUser').and.returnValue(
      Promise.resolve(new UserModel({ role: UsersRole.TEACHER }).setKey('teacher-1'))
    );
    presentToastSpy = jasmine.createSpy('presentToast').and.returnValue(Promise.resolve());

    await TestBed.configureTestingModule({
      imports: [ActivityDetailComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '1' } } } },
        {
          provide: ActivitiesService,
          useValue: {
            getActivity: jasmine.createSpy('getActivity').and.returnValue(Promise.resolve(existingActivity)),
            updateActivity: updateActivitySpy
          }
        },
        { provide: ClassiService, useValue: { fetchClasse: jasmine.createSpy('fetchClasse').and.returnValue(Promise.resolve(null)) } },
        { provide: ToasterService, useValue: { presentToast: presentToastSpy, showToast: presentToastSpy } },
        {
          provide: UsersService,
          useValue: {
            fetchUser: jasmine.createSpy('fetchUser').and.returnValue(Promise.resolve(null)),
            getCustomClaims4LoggedUser: getClaimsSpy,
            getLoggedUser: getLoggedUserSpy
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ActivityDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should submit an ActivityModel instance to updateActivity when saving changes', async () => {
    component.toggleEditMode();
    component.activityModel.update(v => ({
      ...v,
      title: 'Titolo aggiornato',
      description: 'Descrizione aggiornata valida'
    }));

    await component.onSubmit();

    expect(updateActivitySpy).toHaveBeenCalledTimes(1);
    const [keyArg, modelArg] = updateActivitySpy.calls.mostRecent().args;
    expect(keyArg).toBe('1');
    expect(modelArg instanceof ActivityModel).toBeTrue();
    expect(typeof modelArg.serialize).toBe('function');
    expect(modelArg.title).toBe('Titolo aggiornato');
    expect(component.isEditMode).toBeFalse();
    expect(presentToastSpy).toHaveBeenCalledWith(
      jasmine.objectContaining({ message: 'Attività aggiornata con successo' }),
      'success'
    );
  });

  it('should display an exhaustive error toast when updateActivity fails', async () => {
    updateActivitySpy.and.returnValue(Promise.reject({ code: 'permission-denied', message: 'Missing or insufficient permissions.' }));
    component.toggleEditMode();
    component.activityModel.update(v => ({
      ...v,
      title: 'Titolo aggiornato',
      description: 'Descrizione aggiornata valida'
    }));

    await component.onSubmit();

    expect(presentToastSpy).toHaveBeenCalledWith(
      jasmine.objectContaining({ message: jasmine.stringMatching(/permessi insufficienti/) }),
      'danger'
    );
  });

  it('should disallow editing when logged-in teacher is not the owner of the activity', async () => {
    getLoggedUserSpy.and.returnValue(Promise.resolve(new UserModel({ role: UsersRole.TEACHER }).setKey('teacher-2')));
    await component.ngOnInit();
    expect(component.canEdit()).toBeFalse();
  });

  it('should allow editing any activity when logged-in user is ADMIN', async () => {
    getClaimsSpy.and.returnValue(Promise.resolve({ role: UsersRole.ADMIN }));
    getLoggedUserSpy.and.returnValue(Promise.resolve(new UserModel({ role: UsersRole.ADMIN }).setKey('admin-1')));
    await component.ngOnInit();
    expect(component.canEdit()).toBeTrue();
  });
});

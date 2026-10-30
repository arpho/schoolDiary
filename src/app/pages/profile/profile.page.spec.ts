import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProfilePage } from './profile.page';

import { provideRouter, ActivatedRoute } from '@angular/router';
import { UsersService } from 'src/app/shared/services/users.service';
import { ClassiService } from 'src/app/pages/classes/services/classi.service';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { of } from 'rxjs';
import { UserModel } from 'src/app/shared/models/userModel';
import { UsersRole } from 'src/app/shared/models/usersRole';
import { ReactiveFormsModule } from '@angular/forms';

describe('ProfilePage', () => {
  let component: ProfilePage;
  let fixture: ComponentFixture<ProfilePage>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProfilePage, ReactiveFormsModule],
      providers: [
        provideRouter([]),
        { provide: UsersService, useValue: { fetchUser: jasmine.createSpy('fetchUser').and.returnValue(Promise.resolve(new UserModel())), updateUser: jasmine.createSpy('updateUser') } },
        { provide: ClassiService, useValue: { getClassiOnRealtime: jasmine.createSpy('getClassiOnRealtime').and.returnValue(of([])) } },
        { provide: ToasterService, useValue: { showToast: jasmine.createSpy('showToast') } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: () => 'test-user-key'
              }
            }
          }
        }
      ]
    });
    fixture = TestBed.createComponent(ProfilePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should preserve existing role and restricted fields when updating profile', async () => {
    const usersService = TestBed.inject(UsersService) as any;
    const teacherProfile = new UserModel({
      firstName: 'Mario',
      lastName: 'Rossi',
      email: 'mario.rossi@scuola.it',
      role: UsersRole.TEACHER,
      classesKey: ['class-1'],
      noteDisabilita: 'nota riservata'
    }).setKey('test-user-key');

    usersService.fetchUser.and.returnValue(Promise.resolve(teacherProfile));
    usersService.updateUser.and.returnValue(Promise.resolve());

    component.ngOnInit();
    await fixture.whenStable();

    component.profileForm().value.update(v => ({ ...v, phoneNumber: '3331234567' }));
    await component.onSubmit();

    expect(usersService.updateUser).toHaveBeenCalledTimes(1);
    const [savedKey, savedUser] = usersService.updateUser.calls.mostRecent().args;
    expect(savedKey).toBe('test-user-key');
    expect(savedUser.role).toBe(UsersRole.TEACHER);
    expect(savedUser.phoneNumber).toBe('3331234567');
    expect(savedUser.classes).toContain('class-1');
  });
});

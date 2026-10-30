import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TimetablePage } from './timetable.page';
import { TimetableService } from './services/timetable.service';
import { UsersService } from 'src/app/shared/services/users.service';
import { AgendaService } from 'src/app/shared/services/agenda.service';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { ModalController } from '@ionic/angular/standalone';

describe('TimetablePage', () => {
  let component: TimetablePage;
  let fixture: ComponentFixture<TimetablePage>;

  beforeEach(async () => {
    const timetableServiceSpy = jasmine.createSpyObj('TimetableService', ['fetchTimetableListOnRealTime', 'createTimetableItem', 'updateTimetableItem', 'deleteTimetableItem']);
    const usersServiceSpy = jasmine.createSpyObj('UsersService', ['getLoggedUser']);
    const agendaServiceSpy = jasmine.createSpyObj('AgendaService', ['getAgenda4targetedClassesOnrealtime']);
    const modalControllerSpy = jasmine.createSpyObj('ModalController', ['create']);
    const toasterSpy = jasmine.createSpyObj('ToasterService', ['presentToast', 'showToast']);

    usersServiceSpy.getLoggedUser.and.returnValue(Promise.resolve({ key: 'user-id', classesKey: ['class-1'] }));

    await TestBed.configureTestingModule({
      imports: [TimetablePage],
      providers: [
        { provide: TimetableService, useValue: timetableServiceSpy },
        { provide: UsersService, useValue: usersServiceSpy },
        { provide: AgendaService, useValue: agendaServiceSpy },
        { provide: ToasterService, useValue: toasterSpy },
        { provide: ModalController, useValue: modalControllerSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TimetablePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show confirmation toast when creating a timetable slot', async () => {
    const timetableService = TestBed.inject(TimetableService) as jasmine.SpyObj<TimetableService>;
    const modalCtrl = TestBed.inject(ModalController) as jasmine.SpyObj<ModalController>;
    const toaster = TestBed.inject(ToasterService) as jasmine.SpyObj<ToasterService>;

    timetableService.createTimetableItem.and.returnValue(Promise.resolve({ key: 'slot-1' } as any));
    let dismissResolver!: (val: any) => void;
    modalCtrl.create.and.returnValue(Promise.resolve({
      present: () => Promise.resolve(),
      onDidDismiss: () => new Promise(res => { dismissResolver = res; })
    } as any));

    await component.openTimeslotDialog();
    dismissResolver({ role: 'confirm', data: { day: 1, startTime: '08:00', endTime: '09:00' } });
    await new Promise(res => setTimeout(res, 0));

    expect(timetableService.createTimetableItem).toHaveBeenCalled();
    expect(toaster.presentToast).toHaveBeenCalledWith(
      jasmine.objectContaining({ message: 'Fascia oraria aggiunta con successo' }),
      'success'
    );
  });

  it('should show exhaustive error toast when deleting a timetable slot fails', async () => {
    const timetableService = TestBed.inject(TimetableService) as jasmine.SpyObj<TimetableService>;
    const modalCtrl = TestBed.inject(ModalController) as jasmine.SpyObj<ModalController>;
    const toaster = TestBed.inject(ToasterService) as jasmine.SpyObj<ToasterService>;

    timetableService.deleteTimetableItem.and.returnValue(Promise.reject({ code: 'permission-denied' }));
    let dismissResolver!: (val: any) => void;
    modalCtrl.create.and.returnValue(Promise.resolve({
      present: () => Promise.resolve(),
      onDidDismiss: () => new Promise(res => { dismissResolver = res; })
    } as any));

    await component.openTimeslotDialog({ key: 'slot-1' } as any);
    dismissResolver({ role: 'delete' });
    await new Promise(res => setTimeout(res, 0));

    expect(toaster.presentToast).toHaveBeenCalledWith(
      jasmine.objectContaining({ message: jasmine.stringMatching(/permessi insufficienti/) }),
      'danger'
    );
  });
});

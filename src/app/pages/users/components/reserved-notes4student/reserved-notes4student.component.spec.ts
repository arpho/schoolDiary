import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IonicModule } from '@ionic/angular';

import { ReservedNotes4studentComponent } from './reserved-notes4student.component';
import { UsersService } from 'src/app/shared/services/users.service';
import { ReservedNotes4studentsService } from '../../services/reservedNotes4Students/reserved-notes4students.service';

describe('ReservedNotes4studentComponent', () => {
  let component: ReservedNotes4studentComponent;
  let fixture: ComponentFixture<ReservedNotes4studentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IonicModule.forRoot(), ReservedNotes4studentComponent],
      providers: [
        { provide: UsersService, useValue: { getLoggedUser: jasmine.createSpy('getLoggedUser') } },
        { provide: ReservedNotes4studentsService, useValue: { getNotesByStudentAndOwner: jasmine.createSpy('getNotesByStudentAndOwner').and.returnValue(Promise.resolve([])), getNotesOnRealtime: jasmine.createSpy('getNotesOnRealtime') } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ReservedNotes4studentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should subscribe to realtime notes when studentkey and ownerkey are set and unsubscribe on destroy', async () => {
    const notesService = TestBed.inject(ReservedNotes4studentsService) as any;
    const unsubscribeSpy = jasmine.createSpy('unsubscribe');
    notesService.getNotesOnRealtime.and.returnValue(unsubscribeSpy);

    component.studentkey = 'student-1';
    component.ownerkey = 'teacher-1';
    await fixture.whenStable();

    expect(notesService.getNotesByStudentAndOwner).toHaveBeenCalledWith('student-1', 'teacher-1');
    expect(notesService.getNotesOnRealtime).toHaveBeenCalledWith('teacher-1', 'student-1', jasmine.any(Function));

    component.ngOnDestroy();
    expect(unsubscribeSpy).toHaveBeenCalled();
  });
});

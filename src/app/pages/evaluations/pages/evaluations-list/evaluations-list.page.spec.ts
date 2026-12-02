import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EvaluationsListPage } from './evaluations-list.page';
import { EvaluationService } from '../../services/evaluation/evaluation.service';
import { provideIonicAngular, PopoverController, ModalController, AlertController, ActionSheetController } from '@ionic/angular/standalone';
import { UsersRole } from 'src/app/shared/models/usersRole';
import { UserModel } from 'src/app/shared/models/userModel';
import { Evaluation } from '../../models/evaluation';
import { UsersService } from 'src/app/shared/services/users.service';
import { ClassiService } from 'src/app/pages/classes/services/classi.service';
import { ActivitiesService } from 'src/app/pages/activities/services/activities.service';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FilterPopupComponent } from '../../components/filterPopup/filter-popup/filter-popup.component';
import { EvaluationDialogPage } from '../../evaluation-dialog/evaluation-dialog.page';
import { Evaluation2PdfComponent } from '../../components/evaluation2-pdf/evaluation2-pdf.component';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';

describe('EvaluationsListPage', () => {
  let component: EvaluationsListPage;
  let fixture: ComponentFixture<EvaluationsListPage>;

  const evaluationServiceMock = {
    getEvaluationsOnRealtime: jasmine.createSpy('getEvaluationsOnRealtime'),
    getEvaluations: jasmine.createSpy('getEvaluations').and.returnValue(of([]))
  };

  const popoverCtrlMock = {
    create: jasmine.createSpy('create').and.returnValue(Promise.resolve({ present: () => Promise.resolve(), onDidDismiss: () => Promise.resolve({ data: null }) })),
    dismiss: jasmine.createSpy('dismiss')
  };

  const usersServiceMock = {
    getLoggedUser: jasmine.createSpy('getLoggedUser').and.returnValue(Promise.resolve({ key: 'teacher1', classesKey: [] })),
    getUsersByClass: jasmine.createSpy('getUsersByClass')
  };

  const classiServiceMock = {
    fetchClasseOnCache: jasmine.createSpy('fetchClasseOnCache')
  };

  const activitiesServiceMock = {
    getActivities4teacherOnRealtime: jasmine.createSpy('getActivities4teacherOnRealtime')
  };

  const modalCtrlMock = {
    create: jasmine.createSpy('create').and.returnValue(Promise.resolve({ present: () => Promise.resolve(), onDidDismiss: () => Promise.resolve({ data: null }) })),
    dismiss: jasmine.createSpy('dismiss')
  };
  
  const alertSpy = jasmine.createSpyObj('AlertController', ['create']);
  const actionSheetSpy = jasmine.createSpyObj('ActionSheetController', ['create']);
  const toasterSpy = jasmine.createSpyObj('ToasterService', ['presentToast', 'showToast']);

  beforeEach(async () => {
    actionSheetSpy.create.calls.reset();
    actionSheetSpy.create.and.returnValue(Promise.resolve({ present: () => Promise.resolve() } as any));
    toasterSpy.presentToast.calls.reset();
    alertSpy.create.calls.reset();

    await TestBed.configureTestingModule({
      imports: [EvaluationsListPage],
      providers: [
        provideIonicAngular(),
        { provide: EvaluationService, useValue: evaluationServiceMock },
        { provide: PopoverController, useValue: popoverCtrlMock },
        { provide: UsersService, useValue: usersServiceMock },
        { provide: ClassiService, useValue: classiServiceMock },
        { provide: ActivitiesService, useValue: activitiesServiceMock },
        { provide: ModalController, useValue: modalCtrlMock },
        { provide: AlertController, useValue: alertSpy },
        { provide: ActionSheetController, useValue: actionSheetSpy },
        { provide: ToasterService, useValue: toasterSpy },
        provideRouter([])
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA]
    })
    .overrideComponent(EvaluationsListPage, {
      remove: { imports: [FilterPopupComponent, EvaluationDialogPage, Evaluation2PdfComponent] }
    })
    .compileComponents();


    fixture = TestBed.createComponent(EvaluationsListPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should prevent non-owner teachers from editing, archiving or deleting other teachers evaluations', async () => {
    component.loggedUser.set(new UserModel({ key: 'teacher1', role: UsersRole.TEACHER }));
    const otherEval = new Evaluation({ description: 'Altro docente', teacherKey: 'teacher2' }).setKey('ev2');
    const ownEval = new Evaluation({ description: 'Mio voto', teacherKey: 'teacher1' }).setKey('ev1');

    expect(component.userCanEdit(ownEval)).toBeTrue();
    expect(component.userCanEdit(otherEval)).toBeFalse();

    // Admin can edit any evaluation
    component.loggedUser.set(new UserModel({ key: 'admin1', role: UsersRole.ADMIN }));
    expect(component.userCanEdit(otherEval)).toBeTrue();

    // Switch back to non-owner teacher and check ActionSheet + guards
    component.loggedUser.set(new UserModel({ key: 'teacher1', role: UsersRole.TEACHER }));
    await component.presentActionSheet(otherEval);
    const args = actionSheetSpy.create.calls.mostRecent().args[0];
    const buttonTexts = (args?.buttons || []).map((b: any) => b.text);
    expect(buttonTexts).not.toContain('Modifica');
    expect(buttonTexts).not.toContain('Archivia');
    expect(buttonTexts).not.toContain('Elimina');
    expect(buttonTexts).toContain('Stampa PDF');

    await component.deleteEvaluation(otherEval);
    expect(alertSpy.create).not.toHaveBeenCalled();
    expect(toasterSpy.presentToast).toHaveBeenCalled();

    // Anche editEvaluation e archiveEvaluation devono essere bloccati con toast warning
    modalCtrlMock.create.calls.reset();
    toasterSpy.presentToast.calls.reset();
    await component.editEvaluation(otherEval);
    expect(modalCtrlMock.create).not.toHaveBeenCalled();
    expect(toasterSpy.presentToast).toHaveBeenCalledWith(
      jasmine.objectContaining({ message: jasmine.stringMatching(/Non puoi modificare/) }),
      'warning'
    );

    toasterSpy.presentToast.calls.reset();
    component.archiveEvaluation(otherEval);
    expect(toasterSpy.presentToast).toHaveBeenCalledWith(
      jasmine.objectContaining({ message: jasmine.stringMatching(/sola lettura/i) }),
      'warning'
    );
  });

  it('should render readonly tooltip and teacher name only on other teachers cards and allow full actions on own cards', async () => {
    component.loggedUser.set(new UserModel({ key: 'teacher1', role: UsersRole.TEACHER }));
    component.teachersMap.set(new Map([['teacher1', 'Rossi Mario'], ['teacher2', 'Verdi Elena']]));
    const ownEval = new Evaluation({ description: 'Mia valutazione', teacherKey: 'teacher1' }).setKey('ev1');
    const otherEval = new Evaluation({ description: 'Valutazione collega', teacherKey: 'teacher2' }).setKey('ev2');
    component.evaluationsList.set([ownEval, otherEval]);
    fixture.detectChanges();

    const cards: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll('ion-card');
    expect(cards.length).toBe(2);
    expect(cards[0].querySelector('app-readonly-hint-tooltip')).toBeNull();
    expect(cards[1].querySelector('app-readonly-hint-tooltip')).toBeTruthy();
    expect(cards[1].textContent).toContain('Verdi Elena');
    expect(cards[1].querySelector('[popover="hint"]')?.textContent).toContain('Verdi Elena');

    // ActionSheet su valutazione propria deve contenere Modifica, Archivia ed Elimina
    await component.presentActionSheet(ownEval);
    const ownArgs = actionSheetSpy.create.calls.mostRecent().args[0];
    const ownButtons = (ownArgs?.buttons || []).map((b: any) => b.text);
    expect(ownButtons).toContain('Modifica');
    expect(ownButtons).toContain('Archivia');
    expect(ownButtons).toContain('Elimina');
    expect(ownArgs?.subHeader).toBeUndefined();
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EvaluationDialogPage } from './evaluation-dialog.page';
import { ActivatedRoute } from '@angular/router';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { ActivitiesService } from 'src/app/pages/activities/services/activities.service';
import { UsersService } from 'src/app/shared/services/users.service';
import { GridsService } from 'src/app/shared/services/grids/grids.service';
import { EvaluationService } from '../services/evaluation/evaluation.service';
import { ClassiService } from '../../classes/services/classi.service';
import { IonicModule } from '@ionic/angular';
import { AlertController, ModalController } from '@ionic/angular/standalone';
import { Evaluation } from 'src/app/pages/evaluations/models/evaluation';
import { ActivityModel } from 'src/app/pages/activities/models/activityModel';
import { DocumentModel } from '../../classes/models/documentModel';
import { UserModel } from 'src/app/shared/models/userModel';
import { UsersRole } from 'src/app/shared/models/usersRole';
import { of } from 'rxjs';

describe('EvaluationDialogPage', () => {
  let component: EvaluationDialogPage;
  let fixture: ComponentFixture<EvaluationDialogPage>;

  const toasterSpy = jasmine.createSpyObj('ToasterService', ['presentToast']);
  const activitiesSpy = jasmine.createSpyObj('ActivitiesService', ['getActivities4teacherOnRealtime', 'addActivity']);
  const usersSpy = jasmine.createSpyObj('UsersService', ['getLoggedUser']);
  const gridsSpy = jasmine.createSpyObj('GridsService', ['getGridsOnRealtime']);
  const evaluationSpy = jasmine.createSpyObj('EvaluationService', ['fetchEvaluation', 'updateEvaluation', 'addEvaluation']);
  const classesSpy = jasmine.createSpyObj('ClassiService', ['fetchClasseOnCache']);

  const modalSpy = jasmine.createSpyObj('ModalController', ['dismiss', 'create']);
  const alertSpy = jasmine.createSpyObj('AlertController', ['create']);

  beforeEach(async () => {
    // Setup default mock returns
    usersSpy.getLoggedUser.and.returnValue(Promise.resolve({ key: 'teacher1', classesKey: [] }));
    modalSpy.create.and.returnValue(Promise.resolve({ present: () => Promise.resolve(), onDidDismiss: () => Promise.resolve({ data: null }) }));

    TestBed.configureTestingModule({
      imports: [IonicModule.forRoot(), EvaluationDialogPage],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null }, queryParams: {} } } },
        { provide: ToasterService, useValue: toasterSpy },
        { provide: ActivitiesService, useValue: activitiesSpy },
        { provide: UsersService, useValue: usersSpy },
        { provide: GridsService, useValue: gridsSpy },
        { provide: EvaluationService, useValue: evaluationSpy },
        { provide: ClassiService, useValue: classesSpy },
        { provide: ClassiService, useValue: classesSpy },
        { provide: ModalController, useValue: modalSpy },
        { provide: AlertController, useValue: alertSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(EvaluationDialogPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should not report unsaved changes after loading an evaluation with enclosedDocuments and should reset state on save', async () => {
    const existingEval = new Evaluation({
      description: 'Orale storia',
      note: 'Ottimo',
      data: '2026-10-30T10:00:00.000Z',
      classKey: 'cls-1',
      studentKey: 'stu-1',
      enclosedDocuments: [new DocumentModel({ descrizione: 'Mappa', path: 'https://example.com/mappa.pdf' })]
    }).setKey('eval-dialog-1');

    fixture.componentRef.setInput('evaluation', existingEval);
    evaluationSpy.fetchEvaluation.and.returnValue(Promise.resolve(existingEval));
    await component.ngOnInit();

    expect(component.enclosedDocuments().length).toBe(1);
    expect(component.hasUnsavedChanges()).toBeFalse();

    component.evaluationform.description().markAsDirty();
    component.evaluationform().value.update(v => ({ ...v, description: 'Orale storia aggiornato' }));
    expect(component.hasUnsavedChanges()).toBeTrue();

    evaluationSpy.updateEvaluation.and.returnValue(Promise.resolve());
    let unsavedAtDismiss: boolean | undefined;
    modalSpy.dismiss.and.callFake(() => {
      unsavedAtDismiss = component.hasUnsavedChanges();
      return Promise.resolve(true);
    });

    await component.saveEvaluation();

    expect(evaluationSpy.updateEvaluation).toHaveBeenCalled();
    expect(unsavedAtDismiss).toBeFalse();
    expect(component.hasUnsavedChanges()).toBeFalse();
  });

  it('should select an activity and auto-fill description once without triggering an infinite signal loop', async () => {
    component.activities.set([
      new ActivityModel({ key: 'act-1', title: 'Verifica di Matematica', date: '2026-11-30T08:00:00.000Z' }).setKey('act-1')
    ]);

    component.evaluationform().value.update(v => ({
      ...v,
      description: '',
      activityKey: 'act-1'
    }));

    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.evaluationModel().activityKey).toBe('act-1');
    expect(component.evaluationModel().description).toBe('Verifica di Matematica');
  });

  it('should block saving, show readonly tooltips/banner, and disable document mutations when another teacher opens an evaluation', async () => {
    evaluationSpy.updateEvaluation.calls.reset();
    toasterSpy.presentToast.calls.reset();

    component.loggedUser.set(new UserModel({ key: 'teacher1', role: UsersRole.TEACHER }));
    component.existingTeacherKey.set('teacher2');
    component.authorTeacherName.set('Verdi Anna');
    component.evaluationKey = 'eval-other-1';
    component.enclosedDocuments.set([new DocumentModel({ descrizione: 'Allegato', path: 'https://example.com/a.pdf' })]);
    fixture.detectChanges();

    expect(component.canEdit()).toBeFalse();
    expect(component.hasUnsavedChanges()).toBeFalse();

    // Banner + 3 pulsanti Salva disabilitati con tooltip (header, form footer, FAB)
    const banner: HTMLElement | null = fixture.nativeElement.querySelector('.readonly-banner');
    expect(banner).toBeTruthy();
    expect(banner?.textContent).toContain('Verdi Anna');
    expect(fixture.nativeElement.querySelectorAll('button[aria-disabled="true"]').length).toBe(3);

    // Blocco modifica allegati
    component.addDocument();
    expect(component.enclosedDocuments().length).toBe(1);
    component.removeDocument(0);
    expect(component.enclosedDocuments().length).toBe(1);

    await component.saveEvaluation();

    expect(evaluationSpy.updateEvaluation).not.toHaveBeenCalled();
    expect(toasterSpy.presentToast).toHaveBeenCalledWith(
      jasmine.objectContaining({ message: jasmine.stringMatching(/Verdi Anna/) }),
      'warning'
    );
  });

  it('should preserve the original teacherKey when an ADMIN updates another teacher evaluation', async () => {
    evaluationSpy.updateEvaluation.calls.reset();
    evaluationSpy.updateEvaluation.and.returnValue(Promise.resolve());
    modalSpy.dismiss.and.returnValue(Promise.resolve(true));

    component.loggedUser.set(new UserModel({ key: 'admin-99', role: UsersRole.ADMIN }));
    component.existingTeacherKey.set('teacher-author-7');
    component.evaluationKey = 'eval-admin-edit-1';
    component.evaluationform().value.update(v => ({
      ...v,
      description: 'Verifica aggiornata da admin',
      classKey: 'cls-1',
      studentKey: 'stu-1'
    }));
    fixture.detectChanges();

    expect(component.canEdit()).toBeTrue();

    await component.saveEvaluation();

    expect(evaluationSpy.updateEvaluation).toHaveBeenCalled();
    const savedEval: Evaluation = evaluationSpy.updateEvaluation.calls.mostRecent().args[0];
    expect(savedEval.teacherKey).toBe('teacher-author-7');
    expect(savedEval.key).toBe('eval-admin-edit-1');
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EditEvaluationPage } from './edit-evaluation.page';
import { IonicModule } from '@ionic/angular';
import { ModalController, AlertController, NavController } from '@ionic/angular/standalone';
import { Router, ActivatedRoute } from '@angular/router';
import { ClassiService } from '../../classes/services/classi.service';
import { UsersService } from 'src/app/shared/services/users.service';
import { ActivitiesService } from '../../activities/services/activities.service';
import { GridsService } from 'src/app/shared/services/grids/grids.service';
import { EvaluationService } from '../services/evaluation/evaluation.service';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { SubjectService } from '../../subjects-list/services/subjects/subject.service';
import { EvaluateGridComponent } from '../components/evaluateGrid/evaluate-grid/evaluate-grid.component';
import { DocumentModel } from '../../classes/models/documentModel';
import { Grids } from 'src/app/shared/models/grids';
import { Indicatore } from 'src/app/shared/models/indicatore';
import { Evaluation } from '../models/evaluation';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';

describe('EditEvaluationPage', () => {
  let component: EditEvaluationPage;
  let fixture: ComponentFixture<EditEvaluationPage>;

  const classiSpy = jasmine.createSpyObj('ClassiService', ['fetchClasseOnCache']);
  const modalSpy = jasmine.createSpyObj('ModalController', ['create', 'dismiss']);
  const usersSpy = jasmine.createSpyObj('UsersService', ['fetchUserOnCache', 'getLoggedUser', 'getSubjectsByTeacherAndClass']);
  const activitiesSpy = jasmine.createSpyObj('ActivitiesService', ['addActivity', 'getActivities4teacherOnRealtime']);
  const gridsSpy = jasmine.createSpyObj('GridsService', ['getGridsOnRealtime']);
  const evaluationSpy = jasmine.createSpyObj('EvaluationService', ['fetchEvaluation', 'updateEvaluation']);
  const toasterSpy = jasmine.createSpyObj('ToasterService', ['presentToast']);
  const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
  const alertSpy = jasmine.createSpyObj('AlertController', ['create']);
  const navSpy = jasmine.createSpyObj('NavController', ['navigateBack']);
  const subjectsSpy = jasmine.createSpyObj('SubjectService', ['fetchSubjectsByKeys']);

  beforeEach(async () => {
    // Setup default returns
    evaluationSpy.fetchEvaluation.and.returnValue(Promise.resolve({}));
    usersSpy.fetchUserOnCache.and.returnValue(Promise.resolve({}));
    
    TestBed.configureTestingModule({
      imports: [IonicModule.forRoot(), EditEvaluationPage],
      providers: [
        { provide: ClassiService, useValue: classiSpy },
        { provide: ModalController, useValue: modalSpy },
        { provide: UsersService, useValue: usersSpy },
        { provide: ActivitiesService, useValue: activitiesSpy },
        { provide: GridsService, useValue: gridsSpy },
        { provide: EvaluationService, useValue: evaluationSpy },
        { provide: ToasterService, useValue: toasterSpy },
        { provide: Router, useValue: routerSpy },
        { provide: AlertController, useValue: alertSpy },
        { provide: NavController, useValue: navSpy },
        { provide: SubjectService, useValue: subjectsSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: () => 'eval123' },
              queryParams: {}
            }
          }
        }
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EditEvaluationPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show exhaustive error toast when updateEvaluation fails', async () => {
    toasterSpy.presentToast.calls.reset();
    evaluationSpy.updateEvaluation.and.returnValue(Promise.reject({ code: 'permission-denied' }));

    component.evaluation.set({
      key: 'eval123',
      build: jasmine.createSpy('build'),
      grid: null,
      enclosedDocuments: []
    } as any);
    component.evaluationform().value.update(v => ({
      ...v,
      subjectKey: 'subj-1',
      activityKey: 'act-1'
    }));

    await component.updateEvaluation();

    expect(toasterSpy.presentToast).toHaveBeenCalledWith(
      jasmine.objectContaining({ message: jasmine.stringMatching(/permessi insufficienti/) }),
      'danger'
    );
    expect(component.hasUnsavedChanges()).toBeTrue();
  });

  it('should not report unsaved changes right after loading an evaluation with enclosedDocuments', async () => {
    const loadedEval = new Evaluation({
      description: 'Verifica scritta',
      note: 'Buon lavoro',
      data: '2026-10-30T10:00:00.000Z',
      subjectKey: 'subj-1',
      activityKey: 'act-1',
      classKey: 'cls-1',
      studentKey: 'stu-1',
      teacherKey: 'tch-1',
      grid: new Grids({ key: 'grid-1', indicatori: [new Indicatore({ descrizione: 'Ind 1', valore: 10, voto: 8 })] }),
      enclosedDocuments: [new DocumentModel({ descrizione: 'Compito', path: 'https://example.com/doc.pdf' })]
    }).setKey('eval123');

    evaluationSpy.fetchEvaluation.and.returnValue(Promise.resolve(loadedEval));
    usersSpy.getSubjectsByTeacherAndClass.and.returnValue(Promise.resolve([]));
    activitiesSpy.getActivities4teacherOnRealtime.and.callFake((_tKey: string, cb: (acts: any[]) => void) => {
      cb([]);
      return () => {};
    });

    await component.ngOnInit();

    expect(component.enclosedDocuments().length).toBe(1);
    expect(component.hasUnsavedChanges()).toBeFalse();
  });

  it('should clear unsaved changes before navigating when updateEvaluation succeeds', async () => {
    const loadedEval = new Evaluation({
      description: 'Verifica iniziale',
      note: '',
      data: '2026-10-30T10:00:00.000Z',
      subjectKey: 'subj-1',
      activityKey: 'act-1',
      classKey: 'cls-1',
      studentKey: 'stu-1',
      teacherKey: 'tch-1',
      enclosedDocuments: [new DocumentModel({ descrizione: 'Allegato', path: 'https://example.com/a.pdf' })]
    }).setKey('eval123');

    evaluationSpy.fetchEvaluation.and.returnValue(Promise.resolve(loadedEval));
    usersSpy.getSubjectsByTeacherAndClass.and.returnValue(Promise.resolve([]));
    activitiesSpy.getActivities4teacherOnRealtime.and.callFake((_tKey: string, cb: (acts: any[]) => void) => {
      cb([]);
      return () => {};
    });

    await component.ngOnInit();
    expect(component.hasUnsavedChanges()).toBeFalse();

    // Simulate user editing the form (both value change and dirty flag) and adding a document
    component.evaluationform.description().markAsDirty();
    component.evaluationform().value.update(v => ({
      ...v,
      description: 'Verifica modificata'
    }));
    component.addDocument();
    expect(component.hasUnsavedChanges()).toBeTrue();

    evaluationSpy.updateEvaluation.and.returnValue(Promise.resolve());
    let unsavedDuringNavigate: boolean | undefined;
    routerSpy.navigate.and.callFake(() => {
      unsavedDuringNavigate = component.hasUnsavedChanges();
      return Promise.resolve(true);
    });

    await component.updateEvaluation();

    expect(evaluationSpy.updateEvaluation).toHaveBeenCalled();
    expect(unsavedDuringNavigate).toBeFalse();
    expect(component.hasUnsavedChanges()).toBeFalse();
  });

  it('should detect unsaved changes when an indicator score in the grid is modified', async () => {
    const loadedEval = new Evaluation({
      description: 'Verifica con griglia',
      subjectKey: 'subj-1',
      activityKey: 'act-1',
      classKey: 'cls-1',
      studentKey: 'stu-1',
      teacherKey: 'tch-1',
      grid: new Grids({ key: 'grid-1', indicatori: [new Indicatore({ descrizione: 'Ind 1', valore: 10, voto: 7 })] })
    }).setKey('eval123');

    evaluationSpy.fetchEvaluation.and.returnValue(Promise.resolve(loadedEval));
    usersSpy.getSubjectsByTeacherAndClass.and.returnValue(Promise.resolve([]));
    activitiesSpy.getActivities4teacherOnRealtime.and.callFake((_tKey: string, cb: (acts: any[]) => void) => {
      cb([]);
      return () => {};
    });

    await component.ngOnInit();
    expect(component.hasUnsavedChanges()).toBeFalse();

    // Modify indicator score inside the grid
    component.grid().indicatori[0].voto = 9;
    expect(component.hasUnsavedChanges()).toBeTrue();
  });
});

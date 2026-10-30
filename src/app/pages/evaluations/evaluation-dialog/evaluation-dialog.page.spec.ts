import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EvaluationDialogPage } from './evaluation-dialog.page';
import { ActivatedRoute } from '@angular/router';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { ActivitiesService } from 'src/app/pages/activities/services/activities.service';
import { UsersService } from 'src/app/shared/services/users.service';
import { GridsService } from 'src/app/shared/services/grids/grids.service';
import { EvaluationService } from '../services/evaluation/evaluation.service';
import { ClassiService } from '../../classes/services/classi.service';
import { ModalController, IonicModule } from '@ionic/angular';
import { AlertController } from '@ionic/angular/standalone';
import { Evaluation } from 'src/app/pages/evaluations/models/evaluation';
import { DocumentModel } from '../../classes/models/documentModel';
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
});

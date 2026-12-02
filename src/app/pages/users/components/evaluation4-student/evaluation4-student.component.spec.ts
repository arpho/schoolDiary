import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IonicModule } from '@ionic/angular';
import { ActionSheetController, AlertController, ToastController, ModalController } from '@ionic/angular/standalone';
import { Evaluation4StudentComponent } from './evaluation4-student.component';
import { UsersService } from 'src/app/shared/services/users.service';
import { EvaluationService } from '../../../../pages/evaluations/services/evaluation/evaluation.service';
import { ActivitiesService } from 'src/app/pages/activities/services/activities.service';
import { SubjectService } from 'src/app/pages/subjects-list/services/subjects/subject.service';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { UserModel } from 'src/app/shared/models/userModel';

import { UsersRole } from 'src/app/shared/models/usersRole';
import { Evaluation } from 'src/app/pages/evaluations/models/evaluation';

describe('Evaluation4StudentComponent', () => {
  let component: Evaluation4StudentComponent;
  let fixture: ComponentFixture<Evaluation4StudentComponent>;
  let usersSpy: jasmine.SpyObj<UsersService>;
  let evaluationSpy: jasmine.SpyObj<EvaluationService>;
  let actionSheetSpy: jasmine.SpyObj<ActionSheetController>;
  let alertSpy: jasmine.SpyObj<AlertController>;
  let toastSpy: jasmine.SpyObj<ToastController>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    usersSpy = jasmine.createSpyObj('UsersService', ['getLoggedUser', 'getUser', 'fetchUserOnCache']);
    evaluationSpy = jasmine.createSpyObj('EvaluationService', [
      'getEvaluation4studentAndTeacher',
      'getEvaluationsOnRealtime',
      'deleteEvaluation'
    ]);
    const activitiesSpy = jasmine.createSpyObj('ActivitiesService', ['fetchActivityOnCache']);
    const subjectSpy = jasmine.createSpyObj('SubjectService', ['fetchSubject']);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    actionSheetSpy = jasmine.createSpyObj('ActionSheetController', ['create']);
    alertSpy = jasmine.createSpyObj('AlertController', ['create']);
    toastSpy = jasmine.createSpyObj('ToastController', ['create']);
    const modalSpy = jasmine.createSpyObj('ModalController', ['create', 'dismiss']);

    usersSpy.getLoggedUser.and.returnValue(Promise.resolve(new UserModel({ key: 't1', role: UsersRole.TEACHER })));
    usersSpy.fetchUserOnCache.and.callFake(async (k: string) => {
      if (k === 't2') return new UserModel({ key: 't2', firstName: 'Laura', lastName: 'Bianchi', role: UsersRole.TEACHER });
      return new UserModel({ key: 't1', firstName: 'Mario', lastName: 'Rossi', role: UsersRole.TEACHER });
    });
    evaluationSpy.getEvaluationsOnRealtime.and.callFake((cb: any) => {
      cb([]);
      return () => {};
    });
    evaluationSpy.getEvaluation4studentAndTeacher.and.callFake((s: string, t: string, cb: any) => cb([]));
    actionSheetSpy.create.and.returnValue(Promise.resolve({ present: () => Promise.resolve(), dismiss: () => Promise.resolve() } as any));
    alertSpy.create.and.returnValue(Promise.resolve({ present: () => Promise.resolve() } as any));
    toastSpy.create.and.returnValue(Promise.resolve({ present: () => Promise.resolve() } as any));

    await TestBed.configureTestingModule({
      imports: [IonicModule.forRoot(), Evaluation4StudentComponent],
      providers: [
        { provide: UsersService, useValue: usersSpy },
        { provide: EvaluationService, useValue: evaluationSpy },
        { provide: ActivitiesService, useValue: activitiesSpy },
        { provide: SubjectService, useValue: subjectSpy },
        { provide: Router, useValue: routerSpy },
        { provide: ActionSheetController, useValue: actionSheetSpy },
        { provide: AlertController, useValue: alertSpy },
        { provide: ToastController, useValue: toastSpy },
        { provide: ModalController, useValue: modalSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Evaluation4StudentComponent);
    component = fixture.componentInstance;

    // Set required inputs
    fixture.componentRef.setInput('studentkey', 's1');
    fixture.componentRef.setInput('teacherkey', 't1');

    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should query all evaluations for the student (cross-teacher) and allow filtering by "Tutti i docenti" vs "Solo i miei"', () => {
    expect(evaluationSpy.getEvaluationsOnRealtime).toHaveBeenCalled();

    const ownEval = new Evaluation({ description: 'Verifica propria', studentKey: 's1', teacherKey: 't1' }).setKey('e1');
    const otherEval = new Evaluation({ description: 'Verifica collega', studentKey: 's1', teacherKey: 't2' }).setKey('e2');

    component.loggedUser.set(new UserModel({ key: 't1', role: UsersRole.TEACHER }));
    component.evaluationsList.set([ownEval, otherEval]);
    fixture.detectChanges();

    // Default: tutti i docenti
    expect(component.teacherFilter()).toBe('all');
    expect(component.filteredEvaluations().length).toBe(2);

    // Filtro "Solo i miei"
    component.teacherFilter.set('mine');
    fixture.detectChanges();
    expect(component.filteredEvaluations().length).toBe(1);
    expect(component.filteredEvaluations()[0].key).toBe('e1');

    // Ritorno a "Tutti i docenti"
    component.teacherFilter.set('all');
    fixture.detectChanges();
    expect(component.filteredEvaluations().length).toBe(2);
  });

  it('should show another teacher evaluation as read-only with explanatory tooltips and block edit/archive/delete', async () => {
    const ownEval = new Evaluation({ description: 'Verifica propria', studentKey: 's1', teacherKey: 't1' }).setKey('e1');
    const otherEval = new Evaluation({ description: 'Verifica collega', studentKey: 's1', teacherKey: 't2' }).setKey('e2');

    component.loggedUser.set(new UserModel({ key: 't1', role: UsersRole.TEACHER }));
    component.teachersMap.set(new Map([['t1', 'Rossi Mario'], ['t2', 'Bianchi Laura']]));
    component.evaluationsList.set([ownEval, otherEval]);
    component.expandedCard.set('e2');
    fixture.detectChanges();

    expect(component.userCanEdit(ownEval)).toBeTrue();
    expect(component.userCanEdit(otherEval)).toBeFalse();
    expect(component.isOtherTeacherEval(otherEval)).toBeTrue();

    // Verifica presenza badge docente e tooltip esplicativi (toggletip + disabled Modifica/Elimina)
    const cards: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll('.eval-card');
    expect(cards.length).toBe(2);

    // Card propria: nessun tooltip sola lettura, pulsanti attivi Modifica ed Elimina
    expect(cards[0].querySelectorAll('app-readonly-hint-tooltip').length).toBe(0);
    expect(cards[0].querySelector('.action-btn.edit')).toBeTruthy();
    expect(cards[0].querySelector('.action-btn.delete')).toBeTruthy();

    // Card collega: 3 tooltip (badge Solo lettura + Modifica disabilitato + Elimina disabilitato)
    const otherCardTooltips = cards[1].querySelectorAll('app-readonly-hint-tooltip');
    expect(otherCardTooltips.length).toBe(3);
    const disabledBtns = cards[1].querySelectorAll('button[aria-disabled="true"]');
    expect(disabledBtns.length).toBe(2);
    expect(cards[1].querySelector('.action-btn.pdf')).toBeTruthy();
    expect(cards[1].querySelector('.teacher-tag')?.textContent).toContain('Bianchi Laura');

    const messages = Array.from(cards[1].querySelectorAll('[popover="hint"]')).map(el => el.textContent || '');
    expect(messages.some(m => m.includes('Non puoi modificare') && m.includes('Bianchi Laura'))).toBeTrue();
    expect(messages.some(m => m.includes('Non puoi eliminare') && m.includes('Bianchi Laura'))).toBeTrue();

    // Blocco edit, archive, confirmDelete e delete su valutazione altrui
    await component.editEvaluation(otherEval);
    expect(routerSpy.navigate).not.toHaveBeenCalled();

    component.archiveEvaluation(otherEval);
    await component.confirmDelete(otherEval);
    expect(alertSpy.create).not.toHaveBeenCalled();

    await component.deleteEvaluation(otherEval);
    expect(evaluationSpy.deleteEvaluation).not.toHaveBeenCalled();
    expect(toastSpy.create).toHaveBeenCalled();

    // ActionSheet omette Modifica/Archivia/Elimina per otherEval ma include PDF e subHeader esplicativo
    await component.openActionSheet(otherEval, new Event('click'));
    const actionSheetArgs = actionSheetSpy.create.calls.mostRecent().args[0];
    const buttonTexts = (actionSheetArgs?.buttons || []).map((b: any) => b.text);
    expect(buttonTexts).not.toContain('Modifica');
    expect(buttonTexts).not.toContain('Archivia');
    expect(buttonTexts).not.toContain('Elimina');
    expect(buttonTexts).toContain('Esporta in PDF');
    expect(actionSheetArgs?.subHeader).toContain('Bianchi Laura');
  });

  it('should NOT show teacher read-only tooltips or disabled edit/delete buttons to a STUDENT', () => {
    const evalItem = new Evaluation({ description: 'Verifica', studentKey: 's1', teacherKey: 't2' }).setKey('e2');
    component.loggedUser.set(new UserModel({ key: 's1', role: UsersRole.STUDENT }));
    component.evaluationsList.set([evalItem]);
    fixture.detectChanges();

    expect(component.isTeacherLoggedIn()).toBeFalse();
    expect(component.userCanEdit(evalItem)).toBeFalse();
    expect(component.isOtherTeacherEval(evalItem)).toBeFalse();
    expect(fixture.nativeElement.querySelectorAll('app-readonly-hint-tooltip').length).toBe(0);
    expect(fixture.nativeElement.querySelector('.teacher-filter-chips')).toBeNull();
  });

  it('should allow ADMIN to edit and delete evaluations assigned by any teacher', () => {
    const evalItem = new Evaluation({ description: 'Verifica collega', studentKey: 's1', teacherKey: 't2' }).setKey('e2');
    component.loggedUser.set(new UserModel({ key: 'admin-1', role: UsersRole.ADMIN }));
    component.evaluationsList.set([evalItem]);
    fixture.detectChanges();

    expect(component.userCanEdit(evalItem)).toBeTrue();
    expect(component.isOtherTeacherEval(evalItem)).toBeFalse();
    expect(fixture.nativeElement.querySelectorAll('app-readonly-hint-tooltip').length).toBe(0);
    expect(fixture.nativeElement.querySelector('.action-btn.edit')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.action-btn.delete')).toBeTruthy();
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Evaluations4ActivityPage } from './evaluations4-activity.page';
import { ActivatedRoute } from '@angular/router';
import { ActivitiesService } from '../activities/services/activities.service';
import { EvaluationService } from '../evaluations/services/evaluation/evaluation.service';
import { UsersService } from '../../shared/services/users.service';
import { IonicModule } from '@ionic/angular';
import { ActionSheetController } from '@ionic/angular/standalone';
import { UsersRole } from 'src/app/shared/models/usersRole';
import { UserModel } from 'src/app/shared/models/userModel';
import { of } from 'rxjs';

describe('Evaluations4ActivityPage', () => {
  let component: Evaluations4ActivityPage;
  let fixture: ComponentFixture<Evaluations4ActivityPage>;

  const activitiesSpy = jasmine.createSpyObj('ActivitiesService', ['fetchActivityOnCache']);
  const evaluationSpy = jasmine.createSpyObj('EvaluationService', ['getEvaluationsOnRealtime']);
  const usersSpy = jasmine.createSpyObj('UsersService', ['fetchUserOnCache']);
  
  const activatedRouteMock = {
    snapshot: {
      paramMap: {
        get: (key: string) => 'test-activity-key'
      }
    }
  };

  beforeEach(async () => {
    activitiesSpy.fetchActivityOnCache.and.returnValue(Promise.resolve(undefined));
    evaluationSpy.getEvaluationsOnRealtime.and.returnValue(() => {});
    usersSpy.fetchUserOnCache.and.returnValue(Promise.resolve(undefined));

    await TestBed.configureTestingModule({
      imports: [IonicModule.forRoot(), Evaluations4ActivityPage],
      providers: [
        { provide: ActivatedRoute, useValue: activatedRouteMock },
        { provide: ActivitiesService, useValue: activitiesSpy },
        { provide: EvaluationService, useValue: evaluationSpy },
        { provide: UsersService, useValue: usersSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Evaluations4ActivityPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should calculate statistics and indicator statistics correctly', () => {
    component.evaluations.set([
      {
        gradeInDecimal: 8,
        grid: {
          indicatori: [
            { descrizione: 'Correttezza', voto: 8, valore: '10' },
            { descrizione: 'Completezza', voto: 7, valore: '10' }
          ]
        }
      },
      {
        gradeInDecimal: 6,
        grid: {
          indicatori: [
            { descrizione: 'Correttezza', voto: 6, valore: '10' },
            { descrizione: 'Completezza', voto: 5, valore: '10' }
          ]
        }
      }
    ]);

    expect(component.averageGrade()).toBe(7);
    expect(component.maxGrade()).toBe(8);
    expect(component.minGrade()).toBe(6);

    const stats = component.indicatorStats();
    expect(stats.length).toBe(2);

    const correttezza = stats.find(s => s.descrizione === 'Correttezza');
    expect(correttezza).toBeDefined();
    expect(correttezza?.avgVoto).toBe(7);
    expect(correttezza?.percentage).toBe(70);

    const completezza = stats.find(s => s.descrizione === 'Completezza');
    expect(completezza).toBeDefined();
    expect(completezza?.avgVoto).toBe(6);
    expect(completezza?.percentage).toBe(60);

    const counters = component.gradeCounters();
    expect(counters.length).toBe(2);
    expect(counters[0]).toEqual({ voto: 8, count: 1, percentage: 50 });
    expect(counters[1]).toEqual({ voto: 6, count: 1, percentage: 50 });

    const dist = component.gradeDistribution();
    expect(dist.high).toBe(1);
    expect(dist.mid).toBe(1);
    expect(dist.low).toBe(0);
    expect(dist.highPct).toBe(50);
    expect(dist.midPct).toBe(50);
    expect(dist.lowPct).toBe(0);
  });

  it('should return correct performance grade color, class, and label', () => {
    // High performance (>= 7)
    expect(component.getGradeColor(8)).toBe('success');
    expect(component.getGradeLevelClass(8)).toBe('grade-high');
    expect(component.getGradePerformanceLabel(8)).toContain('elevato');

    expect(component.getGradeColor(7)).toBe('success');
    expect(component.getGradeLevelClass(7)).toBe('grade-high');

    // Mid performance (>= 5 && < 7)
    expect(component.getGradeColor(6.5)).toBe('warning');
    expect(component.getGradeLevelClass(6.5)).toBe('grade-mid');
    expect(component.getGradePerformanceLabel(6.5)).toContain('sufficiente');

    expect(component.getGradeColor(5)).toBe('warning');
    expect(component.getGradeLevelClass(5)).toBe('grade-mid');

    // Low performance (< 5)
    expect(component.getGradeColor(4.5)).toBe('danger');
    expect(component.getGradeLevelClass(4.5)).toBe('grade-low');
    expect(component.getGradePerformanceLabel(4.5)).toContain('insufficiente');

    // Null/undefined/NaN cases
    expect(component.getGradeColor(null)).toBe('medium');
    expect(component.getGradeLevelClass(null)).toBe('grade-none');
    expect(component.getGradePerformanceLabel(null)).toBe('Valutazione non disponibile');

    expect(component.getGradeColor(undefined)).toBe('medium');
    expect(component.getGradeLevelClass(undefined)).toBe('grade-none');

    expect(component.getGradeColor(NaN)).toBe('medium');
    expect(component.getGradeLevelClass(NaN)).toBe('grade-none');
  });

  it('should filter evaluations by student name and grade performance using signals', () => {
    component.evaluations.set([
      { studentName: 'Mario Rossi', gradeInDecimal: 8.5 },
      { studentName: 'Luigi Verdi', gradeInDecimal: 6.0 },
      { studentName: 'Anna Bianchi', gradeInDecimal: 4.5 },
      { studentName: 'Giulia Neri', gradeInDecimal: 7.0 }
    ]);

    // Initial state: no filters active
    expect(component.isFiltered()).toBeFalse();
    expect(component.filteredEvaluations().length).toBe(4);

    // Filter by student name (case-insensitive substring)
    component.searchStudentName.set('mario');
    expect(component.isFiltered()).toBeTrue();
    expect(component.filteredEvaluations().length).toBe(1);
    expect(component.filteredEvaluations()[0].studentName).toBe('Mario Rossi');

    // Filter by partial match
    component.searchStudentName.set('i');
    expect(component.filteredEvaluations().length).toBe(4);

    // Clear search
    component.searchStudentName.set('');
    expect(component.isFiltered()).toBeFalse();

    // Filter by performance: High (>= 7)
    component.setGradeFilter('high');
    expect(component.isFiltered()).toBeTrue();
    expect(component.filteredEvaluations().length).toBe(2); // Mario (8.5), Giulia (7.0)

    // Filter by performance: Mid (>= 5 and < 7)
    component.setGradeFilter('mid');
    expect(component.filteredEvaluations().length).toBe(1); // Luigi (6.0)

    // Filter by performance: Low (< 5)
    component.setGradeFilter('low');
    expect(component.filteredEvaluations().length).toBe(1); // Anna (4.5)

    // Combined filter: grade 'high' and name 'giulia'
    component.setGradeFilter('high');
    component.searchStudentName.set('giulia');
    expect(component.filteredEvaluations().length).toBe(1);
    expect(component.filteredEvaluations()[0].studentName).toBe('Giulia Neri');

    // Reset filters
    component.resetFilters();
    expect(component.isFiltered()).toBeFalse();
    expect(component.searchStudentName()).toBe('');
    expect(component.gradeFilter()).toBe('all');
    expect(component.filteredEvaluations().length).toBe(4);
  });

  it('should restrict actions to read-only for evaluations assigned by another teacher and render tooltip in DOM', async () => {
    const actionSheetCtrl = TestBed.inject(ActionSheetController);
    const createSpy = spyOn(actionSheetCtrl, 'create').and.returnValue(
      Promise.resolve({ present: () => Promise.resolve(), dismiss: () => Promise.resolve() } as any)
    );

    component.loggedUser.set(new UserModel({ key: 't1', role: UsersRole.TEACHER }));
    const otherEval = { key: 'e2', teacherKey: 't2', teacherName: 'Verdi Giulia', studentName: 'Mario Rossi', gradeInDecimal: 7, voto: 7, votoMax: 10 };
    const ownEval = { key: 'e1', teacherKey: 't1', teacherName: 'Rossi Paolo', studentName: 'Anna Bianchi', gradeInDecimal: 8, voto: 8, votoMax: 10 };

    component.evaluations.set([ownEval, otherEval]);
    fixture.detectChanges();

    expect(component.userCanEdit(ownEval)).toBeTrue();
    expect(component.userCanEdit(otherEval)).toBeFalse();
    expect(component.isOtherTeacherEval(otherEval)).toBeTrue();

    // Verifica DOM: tooltip Solo lettura solo sulla riga dell'altro docente
    const items: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll('ion-item.eval-list-item');
    expect(items.length).toBe(2);
    expect(items[0].querySelector('app-readonly-hint-tooltip')).toBeNull();
    expect(items[1].querySelector('app-readonly-hint-tooltip')).toBeTruthy();
    expect(items[1].querySelector('[popover="hint"]')?.textContent).toContain('Verdi Giulia');
    expect(items[1].textContent).toContain('Docente: Verdi Giulia');

    // ActionSheet su valutazione di altro docente: sola lettura + subHeader esplicativo
    await component.openActionSheet(otherEval, new Event('click'));
    const args = createSpy.calls.mostRecent().args[0];
    const buttonTexts = (args?.buttons || []).map((b: any) => b.text);
    expect(buttonTexts).not.toContain('Modifica');
    expect(buttonTexts).not.toContain('Archivia');
    expect(buttonTexts).not.toContain('Elimina');
    expect(buttonTexts).toContain('Esporta in PDF');
    expect(args?.subHeader).toContain('Verdi Giulia');

    // ActionSheet su valutazione propria: tutte le azioni abilitate
    await component.openActionSheet(ownEval, new Event('click'));
    const ownArgs = createSpy.calls.mostRecent().args[0];
    const ownButtonTexts = (ownArgs?.buttons || []).map((b: any) => b.text);
    expect(ownButtonTexts).toContain('Modifica');
    expect(ownButtonTexts).toContain('Archivia');
    expect(ownButtonTexts).toContain('Elimina');
    expect(ownArgs?.subHeader).toBeUndefined();

    // ADMIN può modificare/eliminare qualsiasi valutazione
    component.loggedUser.set(new UserModel({ key: 'admin-1', role: UsersRole.ADMIN }));
    expect(component.userCanEdit(otherEval)).toBeTrue();
    expect(component.isOtherTeacherEval(otherEval)).toBeFalse();
  });
});

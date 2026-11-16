import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StudentDisabilityPopupComponent } from './student-disability-popup.component';
import { UserModel } from '../../models/userModel';
import { DocumentModel } from 'src/app/pages/classes/models/documentModel';
import { StudentDisabilityAiSummaryService } from '../../services/student-disability-ai-summary.service';

describe('StudentDisabilityPopupComponent', () => {
  let component: StudentDisabilityPopupComponent;
  let fixture: ComponentFixture<StudentDisabilityPopupComponent>;
  let aiSummaryService: StudentDisabilityAiSummaryService;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [StudentDisabilityPopupComponent]
    }).compileComponents();

    aiSummaryService = TestBed.inject(StudentDisabilityAiSummaryService);
    fixture = TestBed.createComponent(StudentDisabilityPopupComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('should create and display student full name', () => {
    const student = new UserModel({
      firstName: 'Mario',
      lastName: 'Rossi'
    });
    fixture.componentRef.setInput('student', student);
    fixture.detectChanges();

    expect(component).toBeTruthy();
    expect(component.fullName()).toBe('Rossi Mario');
    const triggerEl: HTMLElement = fixture.nativeElement.querySelector('.student-name-trigger');
    expect(triggerEl.textContent).toContain('Rossi Mario');
  });

  it('should compute active disability flags, notes, and PDP links', () => {
    const student = new UserModel({
      firstName: 'Lucia',
      lastName: 'Bianchi',
      DSA: true,
      ADHD: true,
      DVA: false,
      BES: false,
      SSHL: false,
      noteDisabilita: ' Mappe concettuali e tempi aggiuntivi ',
      pdpUrl: [new DocumentModel({ descrizione: 'PDP 2026', path: 'https://example.com/pdp.pdf' })]
    });
    fixture.componentRef.setInput('student', student);
    fixture.detectChanges();

    expect(component.hasAnyDisabilityInfo()).toBeTrue();
    expect(component.activeFlags().map(f => f.code)).toEqual(['DSA', 'ADHD']);
    expect(component.noteDisabilita()).toBe('Mappe concettuali e tempi aggiuntivi');
    expect(component.pdpDocuments().length).toBe(1);
  });

  it('should open popup on mouseenter, generate AI summary, and close on Escape', async () => {
    const summarizeSpy = spyOn(aiSummaryService, 'summarizeStudentDisability').and.resolveTo(
      'Sintesi IA: studente con BES, prevedere verifiche programmate.'
    );

    const student = new UserModel({
      key: 'student-verdi',
      firstName: 'Marco',
      lastName: 'Verdi',
      BES: true,
      noteDisabilita: 'Verifiche programmate'
    });
    fixture.componentRef.setInput('student', student);
    fixture.detectChanges();

    expect(component.isOpen()).toBeFalse();

    const triggerEl: HTMLButtonElement = fixture.nativeElement.querySelector('.student-name-trigger');
    triggerEl.dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();

    expect(component.isOpen()).toBeTrue();
    expect(summarizeSpy).toHaveBeenCalledWith(student);

    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.aiSummary()).toBe('Sintesi IA: studente con BES, prevedere verifiche programmate.');
    const summaryEl: HTMLElement | null = fixture.nativeElement.querySelector('.ai-summary-content');
    expect(summaryEl?.textContent).toContain('Sintesi IA: studente con BES');

    component.onEscapeKey();
    fixture.detectChanges();

    expect(component.isOpen()).toBeFalse();
  });

  it('should immediately display and update persisted riassuntoDisabilita when student data changes', () => {
    const initialStudent = new UserModel({
      key: 'student-10',
      firstName: 'Sara',
      lastName: 'Blu',
      DSA: true,
      riassuntoDisabilita: 'Primo riassunto salvato su DB.'
    });
    fixture.componentRef.setInput('student', initialStudent);
    fixture.detectChanges();

    expect(component.aiSummary()).toBe('Primo riassunto salvato su DB.');

    const updatedStudent = new UserModel({
      key: 'student-10',
      firstName: 'Sara',
      lastName: 'Blu',
      DSA: true,
      ADHD: true,
      riassuntoDisabilita: 'Secondo riassunto aggiornato dopo modifica nel tab Disabilità.'
    });
    fixture.componentRef.setInput('student', updatedStudent);
    fixture.detectChanges();

    expect(component.aiSummary()).toBe('Secondo riassunto aggiornato dopo modifica nel tab Disabilità.');
  });
});

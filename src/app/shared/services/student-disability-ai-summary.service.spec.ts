import { TestBed } from '@angular/core/testing';
import { StudentDisabilityAiSummaryService } from './student-disability-ai-summary.service';
import { UserModel } from '../models/userModel';
import { DocumentModel } from 'src/app/pages/classes/models/documentModel';

describe('StudentDisabilityAiSummaryService', () => {
  let service: StudentDisabilityAiSummaryService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(StudentDisabilityAiSummaryService);
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should generate and cache AI summary using Gemini model when available', async () => {
    const student = new UserModel({
      key: 'student-1',
      firstName: 'Lucia',
      lastName: 'Bianchi',
      DSA: true,
      noteDisabilita: 'Consentire mappe concettuali e 30% di tempo extra.',
      pdpUrl: [new DocumentModel({ descrizione: 'PDP 2025/2026', path: 'https://example.com/pdp.pdf' })]
    });

    const geminiSpy = spyOn<any>(service, 'callGeminiModel').and.resolveTo(
      '**Studentessa con DSA**: consentire mappe concettuali e 30% di tempo aggiuntivo, facendo riferimento al PDP allegato.'
    );

    const summary1 = await service.summarizeStudentDisability(student);
    expect(summary1).toBe(
      'Studentessa con DSA: consentire mappe concettuali e 30% di tempo aggiuntivo, facendo riferimento al PDP allegato.'
    );
    expect(geminiSpy).toHaveBeenCalledTimes(1);

    // Chiamata successiva: deve usare la cache senza richiamare il modello
    const summary2 = await service.summarizeStudentDisability(student);
    expect(summary2).toBe(summary1);
    expect(geminiSpy).toHaveBeenCalledTimes(1);
    expect(service.getCachedSummary(student)).toBe(summary1);
  });

  it('should fall back gracefully to local summary when Gemini model call fails', async () => {
    const student = new UserModel({
      key: 'student-2',
      firstName: 'Marco',
      lastName: 'Verdi',
      BES: true,
      ADHD: true,
      noteDisabilita: 'Brevi pause durante le prove scritte'
    });

    spyOn<any>(service, 'callGeminiModel').and.rejectWith(new Error('Network error'));

    const summary = await service.summarizeStudentDisability(student);
    expect(summary).toContain('BES');
    expect(summary).toContain('ADHD');
    expect(summary).toContain('Brevi pause durante le prove scritte.');
  });

  it('should return persisted riassuntoDisabilita from UserModel immediately and regenerate on generateFreshSummary', async () => {
    const student = new UserModel({
      key: 'student-3',
      firstName: 'Giulia',
      lastName: 'Neri',
      DSA: true,
      noteDisabilita: 'Uso calcolatrice',
      riassuntoDisabilita: 'Riassunto salvato sul DB: uso calcolatrice consentito.'
    });

    const geminiSpy = spyOn<any>(service, 'callGeminiModel').and.resolveTo(
      'Nuovo riassunto rigenerato dopo modifica nel tab disabilità.'
    );

    expect(service.getCachedSummary(student)).toBe('Riassunto salvato sul DB: uso calcolatrice consentito.');
    const fromSaved = await service.summarizeStudentDisability(student);
    expect(fromSaved).toBe('Riassunto salvato sul DB: uso calcolatrice consentito.');
    expect(geminiSpy).not.toHaveBeenCalled();

    const regenerated = await service.generateFreshSummary(student);
    expect(regenerated).toBe('Nuovo riassunto rigenerato dopo modifica nel tab disabilità.');
    expect(geminiSpy).toHaveBeenCalledTimes(1);
  });
});


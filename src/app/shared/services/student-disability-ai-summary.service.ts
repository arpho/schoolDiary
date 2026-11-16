import { Injectable } from '@angular/core';
import { getApp, getApps } from 'firebase/app';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai';
import { UserModel } from '../models/userModel';

const STORAGE_PREFIX = 'schooldiary_ai_disability_summary_v1:';
const GEMINI_MODEL_NAME = 'gemini-3.8-flash';

@Injectable({
  providedIn: 'root'
})
export class StudentDisabilityAiSummaryService {
  private readonly memoryCache = new Map<string, string>();
  private readonly inFlightRequests = new Map<string, Promise<string>>();

  /**
   * Costruisce una chiave univoca basata sullo stato attuale dei dati di disabilità/BES dello studente.
   * Se le note o i flag cambiano, la chiave cambia automaticamente invalidando la cache.
   */
  buildCacheKey(student: UserModel | null | undefined): string {
    if (!student) return '';
    const pdpDescriptions = (student.pdpUrl || [])
      .filter(doc => !!(doc?.descrizione || doc?.path))
      .map(doc => (doc.descrizione || 'PDP').trim());

    const payload = JSON.stringify({
      id: student.key || `${student.lastName || ''}_${student.firstName || ''}`,
      DVA: !!student.DVA,
      DSA: !!student.DSA,
      BES: !!student.BES,
      ADHD: !!student.ADHD,
      SSHL: !!student.SSHL,
      note: (student.noteDisabilita || '').trim(),
      riassunto: (student.riassuntoDisabilita || '').trim(),
      pdp: pdpDescriptions
    });

    return `${STORAGE_PREFIX}${this.hashString(payload)}`;
  }

  /**
   * Restituisce il riassunto salvato sul profilo studente (DB) oppure presente in cache locale.
   */
  getCachedSummary(student: UserModel | null | undefined): string | null {
    if (!student || !this.hasDisabilityData(student)) return null;

    const savedOnProfile = (student.riassuntoDisabilita || '').trim();
    if (savedOnProfile) {
      return savedOnProfile;
    }

    const cacheKey = this.buildCacheKey(student);
    if (!cacheKey) return null;

    const fromMemory = this.memoryCache.get(cacheKey);
    if (fromMemory) {
      return fromMemory;
    }

    try {
      if (typeof sessionStorage !== 'undefined') {
        const fromSession = sessionStorage.getItem(cacheKey);
        if (fromSession) {
          this.memoryCache.set(cacheKey, fromSession);
          return fromSession;
        }
      }
    } catch {
      // Ignora errori di accesso a sessionStorage (es. modalità privata restrittiva)
    }

    return null;
  }

  /**
   * Forza la rigenerazione del riassunto tramite IA (o fallback locale) ignorando la cache.
   * Da invocare ogni volta che vengono variati i dati nel tab Disabilità & PDP prima di salvarli su Firestore.
   */
  async generateFreshSummary(student: UserModel | null | undefined): Promise<string> {
    if (!student || !this.hasDisabilityData(student)) {
      return '';
    }

    const studentWithoutOldSummary = new UserModel({
      ...student,
      riassuntoDisabilita: ''
    });
    const cacheKey = this.buildCacheKey(studentWithoutOldSummary);

    const requestPromise = this.generateSummaryInternal(studentWithoutOldSummary, cacheKey).finally(() => {
      this.inFlightRequests.delete(cacheKey);
    });

    this.inFlightRequests.set(cacheKey, requestPromise);
    return requestPromise;
  }

  /**
   * Restituisce il riassunto salvato sul DB (o in cache) oppure lo genera se mancante.
   */
  async summarizeStudentDisability(student: UserModel | null | undefined): Promise<string> {
    if (!student || !this.hasDisabilityData(student)) {
      return '';
    }

    const savedOnProfile = (student.riassuntoDisabilita || '').trim();
    if (savedOnProfile) {
      return savedOnProfile;
    }

    const cached = this.getCachedSummary(student);
    if (cached) {
      return cached;
    }

    const cacheKey = this.buildCacheKey(student);
    const existingRequest = this.inFlightRequests.get(cacheKey);
    if (existingRequest) {
      return existingRequest;
    }

    const requestPromise = this.generateSummaryInternal(student, cacheKey).finally(() => {
      this.inFlightRequests.delete(cacheKey);
    });

    this.inFlightRequests.set(cacheKey, requestPromise);
    return requestPromise;
  }

  hasDisabilityData(student: UserModel | null | undefined): boolean {
    if (!student) return false;
    const hasFlags = !!(student.DVA || student.DSA || student.BES || student.ADHD || student.SSHL);
    const hasNotes = (student.noteDisabilita || '').trim().length > 0;
    const hasPdp = (student.pdpUrl || []).some(doc => !!(doc?.descrizione || doc?.path));
    return hasFlags || hasNotes || hasPdp;
  }

  /**
   * Costruisce una sintesi locale deterministica di fallback nel caso in cui
   * Firebase AI Logic non sia raggiungibile o configurato.
   */
  buildLocalFallbackSummary(student: UserModel): string {
    const activeLabels: string[] = [];
    if (student.DVA) activeLabels.push('DVA (Diversamente Abile)');
    if (student.DSA) activeLabels.push('DSA (Disturbi Specifici dell\'Apprendimento)');
    if (student.BES) activeLabels.push('BES (Bisogni Educativi Speciali)');
    if (student.ADHD) activeLabels.push('ADHD (Deficit di Attenzione/Iperattività)');
    if (student.SSHL) activeLabels.push('SSHL (Studente Sportivo di Alto Livello)');

    const parts: string[] = [];
    if (activeLabels.length > 0) {
      parts.push(`Profilo con ${activeLabels.join(', ')}.`);
    }

    const note = (student.noteDisabilita || '').trim();
    if (note) {
      const compactNote = note.length > 160 ? `${note.slice(0, 157).trim()}...` : note;
      parts.push(`Indicazioni: ${compactNote}${compactNote.endsWith('.') ? '' : '.'}`);
    }

    const pdpList = (student.pdpUrl || []).filter(doc => !!(doc?.descrizione || doc?.path));
    if (pdpList.length > 0) {
      parts.push(
        pdpList.length === 1
          ? 'È presente 1 documento PDP allegato da consultare per la valutazione.'
          : `Sono presenti ${pdpList.length} documenti PDP allegati da consultare per la valutazione.`
      );
    }

    return parts.join(' ');
  }

  protected async callGeminiModel(prompt: string): Promise<string> {
    if (getApps().length === 0) {
      throw new Error('FirebaseApp non inizializzata');
    }
    const app = getApp();
    const ai = getAI(app, { backend: new GoogleAIBackend() });
    const model = getGenerativeModel(ai, {
      model: GEMINI_MODEL_NAME,
      systemInstruction:
        'Sei un assistente didattico per docenti. Riassumi in italiano, in massimo 2 brevi frasi in testo semplice (senza elenchi puntati o asterischi markdown), le informazioni su disabilità/BES, misure compensative/dispensative e PDP dello studente per orientare rapidamente il docente durante la valutazione.'
    });

    const result = await model.generateContent(prompt);
    return (result.response.text() || '').trim();
  }

  private async generateSummaryInternal(student: UserModel, cacheKey: string): Promise<string> {
    const prompt = this.buildPrompt(student);

    try {
      const aiText = await this.callGeminiModel(prompt);
      const cleaned = this.cleanSummaryText(aiText);
      if (cleaned) {
        this.saveToCache(cacheKey, cleaned);
        return cleaned;
      }
    } catch {
      // Fallback silenzioso alla sintesi locale in caso di assenza rete o servizio AI non abilitato
    }

    const fallback = this.buildLocalFallbackSummary(student);
    if (fallback) {
      this.memoryCache.set(cacheKey, fallback);
    }
    return fallback;
  }

  private buildPrompt(student: UserModel): string {
    const flags: string[] = [];
    if (student.DVA) flags.push('DVA (Diversamente Abile)');
    if (student.DSA) flags.push('DSA (Disturbi Specifici dell\'Apprendimento)');
    if (student.BES) flags.push('BES (Bisogni Educativi Speciali)');
    if (student.ADHD) flags.push('ADHD (Deficit Attenzione / Iperattività)');
    if (student.SSHL) flags.push('SSHL (Studente Sportivo di Alto Livello)');

    const note = (student.noteDisabilita || '').trim();
    const pdpDocs = (student.pdpUrl || [])
      .filter(doc => !!(doc?.descrizione || doc?.path))
      .map(doc => doc.descrizione || 'Documento PDP');

    return [
      'Genera una sintesi operativa (massimo 2 frasi brevi in italiano) per il docente che sta valutando lo studente:',
      `- Certificazioni/Flag attivi: ${flags.length ? flags.join(', ') : 'Nessuno'}`,
      `- Note disabilità / indicazioni didattiche: ${note || 'Nessuna nota specifica'}`,
      `- Documenti PDP allegati: ${pdpDocs.length ? pdpDocs.join(', ') : 'Nessuno'}`
    ].join('\n');
  }

  private cleanSummaryText(text: string): string {
    return text
      .replace(/\*\*/g, '')
      .replace(/^[-*•]\s+/gm, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private saveToCache(cacheKey: string, summary: string): void {
    this.memoryCache.set(cacheKey, summary);
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(cacheKey, summary);
      }
    } catch {
      // Ignora errori di quota o permessi su sessionStorage
    }
  }

  private hashString(input: string): string {
    let hash = 5381;
    for (let i = 0; i < input.length; i++) {
      hash = ((hash << 5) + hash) ^ input.charCodeAt(i);
    }
    return (hash >>> 0).toString(36);
  }
}


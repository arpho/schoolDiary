import { formatDbError } from './db-error.util';

describe('formatDbError', () => {
  it('should explain permission-denied errors clearly in Italian', () => {
    const err = { code: 'firestore/permission-denied', message: 'Missing or insufficient permissions.' };
    const result = formatDbError(err, 'Errore durante il salvataggio della nota');
    expect(result).toContain('Errore durante il salvataggio della nota');
    expect(result).toContain('permessi insufficienti');
  });

  it('should explain storage/unauthorized errors clearly', () => {
    const err = { code: 'storage/unauthorized', message: 'User is not authorized' };
    const result = formatDbError(err, 'Errore caricamento foto');
    expect(result).toContain('permessi insufficienti');
  });

  it('should explain unauthenticated errors clearly', () => {
    const err = { code: 'functions/unauthenticated' };
    const result = formatDbError(err, 'Errore creazione utente');
    expect(result).toContain('sessione scaduta o utente non autenticato');
  });

  it('should explain network/unavailable errors clearly', () => {
    const err = { code: 'unavailable', message: 'The service is currently unavailable.' };
    const result = formatDbError(err, 'Errore eliminazione attività');
    expect(result).toContain('servizio temporaneamente non raggiungibile o connessione assente');
  });

  it('should explain not-found errors clearly', () => {
    const err = { code: 'not-found' };
    const result = formatDbError(err, 'Errore aggiornamento evento');
    expect(result).toContain('non è stato trovato');
  });

  it('should explain already-exists and email-already-in-use errors clearly', () => {
    const err = { code: 'auth/email-already-in-use' };
    const result = formatDbError(err, 'Errore registrazione');
    expect(result).toContain('già presente nel sistema');
  });

  it('should preserve custom Error messages without duplicating context', () => {
    const err = new Error('Campo obbligatorio mancante');
    const result = formatDbError(err, 'Errore salvataggio valutazione');
    expect(result).toBe('Errore salvataggio valutazione: Campo obbligatorio mancante');
  });

  it('should return fallback message when error is unknown or null', () => {
    const result = formatDbError(null, 'Errore eliminazione classe');
    expect(result).toBe('Errore eliminazione classe: si è verificato un errore imprevisto.');
  });
});


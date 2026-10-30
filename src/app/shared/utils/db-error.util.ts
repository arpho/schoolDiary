/**
 * Estrae il codice errore normalizzato da un errore Firebase / Firestore / Auth / Storage / Functions.
 */
function extractErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') {
    return '';
  }
  const rawCode = (error as { code?: unknown }).code;
  if (typeof rawCode !== 'string') {
    return '';
  }
  const normalized = rawCode.trim().toLowerCase();
  const slashIndex = normalized.lastIndexOf('/');
  return slashIndex >= 0 ? normalized.slice(slashIndex + 1) : normalized;
}

/**
 * Estrae il messaggio testuale pulito da un oggetto errore generico.
 */
function extractErrorMessage(error: unknown): string {
  if (!error) {
    return '';
  }
  if (typeof error === 'string') {
    return error.trim();
  }
  if (error instanceof Error) {
    return error.message.replace(/^FirebaseError:\s*/i, '').trim();
  }
  if (typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string') {
      return msg.replace(/^FirebaseError:\s*/i, '').trim();
    }
  }
  return '';
}

/**
 * Formatta un errore di un'operazione database / Firebase in un messaggio in italiano
 * esaustivo e comprensibile per l'utente finale, preservando la causa specifica.
 *
 * @param error Oggetto errore restituito da Firestore, Storage, Cloud Functions o Auth.
 * @param context Contesto dell'operazione (es. "Errore durante il salvataggio dell'attività").
 * @returns Stringa descrittiva pronta per essere mostrata in un toast o alert.
 */
export function formatDbError(error: unknown, context: string): string {
  const code = extractErrorCode(error);
  const message = extractErrorMessage(error);
  const lowerMessage = message.toLowerCase();

  if (
    code === 'permission-denied' ||
    code === 'unauthorized' ||
    lowerMessage.includes('missing or insufficient permissions') ||
    lowerMessage.includes('permission-denied') ||
    lowerMessage.includes('insufficient permissions')
  ) {
    return `${context}: permessi insufficienti per eseguire l'operazione (verifica il tuo ruolo o la proprietà della risorsa).`;
  }

  if (
    code === 'unauthenticated' ||
    code === 'user-token-expired' ||
    code === 'requires-recent-login' ||
    code === 'invalid-user-token'
  ) {
    return `${context}: sessione scaduta o utente non autenticato. Effettua nuovamente l'accesso.`;
  }

  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'network-request-failed' ||
    lowerMessage.includes('client is offline') ||
    lowerMessage.includes('failed to fetch') ||
    lowerMessage.includes('networkerror')
  ) {
    return `${context}: servizio temporaneamente non raggiungibile o connessione assente. Verifica la rete e riprova.`;
  }

  if (code === 'not-found' || code === 'object-not-found' || code === 'user-not-found') {
    return `${context}: l'elemento richiesto non è stato trovato o è già stato eliminato.`;
  }

  if (
    code === 'already-exists' ||
    code === 'email-already-in-use' ||
    code === 'email-already-exists'
  ) {
    return `${context}: elemento o indirizzo email già presente nel sistema.`;
  }

  if (
    code === 'invalid-credential' ||
    code === 'wrong-password' ||
    code === 'invalid-login-credentials'
  ) {
    return `${context}: email o password non corretti.`;
  }

  if (code === 'user-disabled') {
    return `${context}: questo account è stato disabilitato.`;
  }

  if (code === 'too-many-requests') {
    return `${context}: troppi tentativi ravvicinati. Attendi qualche minuto e riprova.`;
  }

  if (code === 'invalid-email') {
    return `${context}: indirizzo email non valido.`;
  }

  if (code === 'weak-password') {
    return `${context}: la password scelta è troppo debole (usa almeno 8 caratteri).`;
  }

  if (code === 'invalid-argument') {
    const detail = message ? ` (${message})` : '';
    return `${context}: dati inviati non validi o incompleti${detail}.`;
  }

  if (code === 'failed-precondition') {
    const detail = message ? ` (${message})` : '';
    return `${context}: prerequisito non soddisfatto per completare l'operazione${detail}.`;
  }

  if (code === 'resource-exhausted' || code === 'quota-exceeded') {
    return `${context}: limite di richieste o spazio di archiviazione superato. Riprova più tardi.`;
  }

  if (code === 'cancelled' || code === 'canceled') {
    return `${context}: operazione annullata.`;
  }

  if (code === 'aborted') {
    return `${context}: conflitto di concorrenza durante il salvataggio. Riprova.`;
  }

  if (message) {
    if (message.toLowerCase().startsWith(context.toLowerCase())) {
      return message;
    }
    return `${context}: ${message}`;
  }

  return `${context}: si è verificato un errore imprevisto.`;
}

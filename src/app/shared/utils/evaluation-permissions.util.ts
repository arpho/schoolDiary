import { Evaluation } from 'src/app/pages/evaluations/models/evaluation';
import { UserModel } from 'src/app/shared/models/userModel';
import { UsersRole } from 'src/app/shared/models/usersRole';

/**
 * Verifica se l'utente loggato può modificare, archiviare o eliminare una valutazione.
 * - ADMIN: può sempre agire su qualsiasi valutazione.
 * - TEACHER: può agire solo sulle valutazioni da lui assegnate (teacherKey === user.key).
 * - STUDENT / altri: sola lettura.
 */
export function canUserEditEvaluation(
  user: UserModel | null | undefined,
  evaluation: Pick<Evaluation, 'teacherKey'> | null | undefined
): boolean {
  if (!user || user.role === undefined || user.role === null || !evaluation) {
    return false;
  }
  if (user.role === UsersRole.ADMIN) {
    return true;
  }
  if (user.role === UsersRole.TEACHER) {
    return !!evaluation.teacherKey && evaluation.teacherKey === user.key;
  }
  return false;
}

/**
 * Indica se l'utente loggato è un docente che sta visualizzando in sola lettura
 * una valutazione assegnata da un altro docente.
 */
export function isOtherTeacherEvaluation(
  user: UserModel | null | undefined,
  evaluation: Pick<Evaluation, 'teacherKey'> | null | undefined
): boolean {
  if (!user || !evaluation) {
    return false;
  }
  return user.role === UsersRole.TEACHER && !canUserEditEvaluation(user, evaluation);
}

/**
 * Restituisce un messaggio esplicativo chiaro per i tooltip di sola lettura
 * sulle valutazioni assegnate da altri docenti.
 */
export function buildReadonlyEvaluationMessage(
  teacherName?: string | null,
  action: 'generic' | 'edit' | 'delete' | 'save' = 'generic'
): string {
  const authorLabel = teacherName?.trim()
    ? `dal docente ${teacherName.trim()}`
    : 'da un altro docente';

  switch (action) {
    case 'edit':
      return `Non puoi modificare questa valutazione: è stata assegnata ${authorLabel}. Puoi solo consultarla o esportarla in PDF.`;
    case 'delete':
      return `Non puoi eliminare questa valutazione: è stata assegnata ${authorLabel}. Solo il docente autore o un amministratore può eliminarla.`;
    case 'save':
      return `Salvataggio non consentito: questa valutazione è stata assegnata ${authorLabel} ed è in sola lettura.`;
    default:
      return `Valutazione in sola lettura: è stata assegnata ${authorLabel}. Solo il docente autore o un amministratore può modificarla o eliminarla.`;
  }
}


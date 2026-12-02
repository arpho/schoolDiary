import { Evaluation } from 'src/app/pages/evaluations/models/evaluation';
import { UserModel } from 'src/app/shared/models/userModel';
import { UsersRole } from 'src/app/shared/models/usersRole';
import {
  buildReadonlyEvaluationMessage,
  canUserEditEvaluation,
  isOtherTeacherEvaluation
} from './evaluation-permissions.util';

describe('evaluation-permissions.util', () => {
  const teacher1 = new UserModel({ key: 'teacher-1', role: UsersRole.TEACHER, firstName: 'Mario', lastName: 'Rossi' });
  const teacher2 = new UserModel({ key: 'teacher-2', role: UsersRole.TEACHER, firstName: 'Laura', lastName: 'Bianchi' });
  const admin = new UserModel({ key: 'admin-1', role: UsersRole.ADMIN, firstName: 'Admin', lastName: 'User' });
  const student = new UserModel({ key: 'student-1', role: UsersRole.STUDENT, firstName: 'Luca', lastName: 'Verdi' });

  const evalByTeacher1 = new Evaluation({ teacherKey: 'teacher-1', studentKey: 'student-1' }).setKey('ev-1');
  const evalWithoutTeacher = new Evaluation({ teacherKey: '', studentKey: 'student-1' }).setKey('ev-legacy');

  describe('canUserEditEvaluation', () => {
    it('should allow ADMIN to edit any evaluation, including legacy evaluations without teacherKey', () => {
      expect(canUserEditEvaluation(admin, evalByTeacher1)).toBeTrue();
      expect(canUserEditEvaluation(admin, evalWithoutTeacher)).toBeTrue();
    });

    it('should allow TEACHER to edit only their own evaluations', () => {
      expect(canUserEditEvaluation(teacher1, evalByTeacher1)).toBeTrue();
      expect(canUserEditEvaluation(teacher2, evalByTeacher1)).toBeFalse();
      expect(canUserEditEvaluation(teacher1, evalWithoutTeacher)).toBeFalse();
    });

    it('should deny STUDENT from editing any evaluation', () => {
      expect(canUserEditEvaluation(student, evalByTeacher1)).toBeFalse();
      expect(canUserEditEvaluation(student, evalWithoutTeacher)).toBeFalse();
    });

    it('should return false for null/undefined user, missing role, or null/undefined evaluation', () => {
      const userWithoutRole = { key: 'teacher-1' } as UserModel;
      expect(canUserEditEvaluation(null, evalByTeacher1)).toBeFalse();
      expect(canUserEditEvaluation(undefined, evalByTeacher1)).toBeFalse();
      expect(canUserEditEvaluation(userWithoutRole, evalByTeacher1)).toBeFalse();
      expect(canUserEditEvaluation(teacher1, null)).toBeFalse();
      expect(canUserEditEvaluation(teacher1, undefined)).toBeFalse();
    });
  });

  describe('isOtherTeacherEvaluation', () => {
    it('should return true only when a TEACHER views an evaluation not owned by them', () => {
      expect(isOtherTeacherEvaluation(teacher2, evalByTeacher1)).toBeTrue();
      expect(isOtherTeacherEvaluation(teacher1, evalWithoutTeacher)).toBeTrue();
    });

    it('should return false for owner TEACHER, ADMIN, and STUDENT', () => {
      expect(isOtherTeacherEvaluation(teacher1, evalByTeacher1)).toBeFalse();
      expect(isOtherTeacherEvaluation(admin, evalByTeacher1)).toBeFalse();
      expect(isOtherTeacherEvaluation(student, evalByTeacher1)).toBeFalse();
      expect(isOtherTeacherEvaluation(null, evalByTeacher1)).toBeFalse();
      expect(isOtherTeacherEvaluation(teacher2, null)).toBeFalse();
    });
  });

  describe('buildReadonlyEvaluationMessage', () => {
    it('should include trimmed teacher name when provided across all action types', () => {
      expect(buildReadonlyEvaluationMessage('  Bianchi Laura  ', 'generic')).toContain('dal docente Bianchi Laura');
      expect(buildReadonlyEvaluationMessage('Bianchi Laura', 'edit')).toContain('Non puoi modificare questa valutazione');
      expect(buildReadonlyEvaluationMessage('Bianchi Laura', 'edit')).toContain('dal docente Bianchi Laura');
      expect(buildReadonlyEvaluationMessage('Bianchi Laura', 'delete')).toContain('Non puoi eliminare questa valutazione');
      expect(buildReadonlyEvaluationMessage('Bianchi Laura', 'delete')).toContain('dal docente Bianchi Laura');
      expect(buildReadonlyEvaluationMessage('Bianchi Laura', 'save')).toContain('Salvataggio non consentito');
      expect(buildReadonlyEvaluationMessage('Bianchi Laura', 'save')).toContain('dal docente Bianchi Laura');
    });

    it('should fall back to generic author text when teacher name is empty or omitted', () => {
      expect(buildReadonlyEvaluationMessage('', 'generic')).toContain('da un altro docente');
      expect(buildReadonlyEvaluationMessage(null, 'edit')).toContain('da un altro docente');
      expect(buildReadonlyEvaluationMessage(undefined, 'delete')).toContain('da un altro docente');
      expect(buildReadonlyEvaluationMessage('   ', 'save')).toContain('da un altro docente');
    });
  });
});


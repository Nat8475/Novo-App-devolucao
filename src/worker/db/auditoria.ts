import type { Db } from './cliente';
import { auditoria } from './schema';

export type RegistroAuditoria = Omit<typeof auditoria.$inferInsert, 'id' | 'ocorridoEm'>;

/** Monta a gravação na auditoria; use sozinha (`await`) ou dentro de um `db.batch()`. */
export function registrarAuditoria(db: Db, registro: RegistroAuditoria) {
  return db.insert(auditoria).values(registro);
}

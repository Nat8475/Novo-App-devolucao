import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resolverConfiguracao } from '@/shared/configuracoes';
import { criarDb } from '../db/cliente';
import { criarAmbienteTeste } from '../testes/ambiente';
import { criarSessao, validarSessao } from './sessoes';

const config = resolverConfiguracao('sessao', { inatividadeMinutos: 60, manterConectadoDias: 2 });
const HORA = 3_600_000;

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;
let db: ReturnType<typeof criarDb>;

beforeAll(async () => {
  amb = await criarAmbienteTeste();
  db = criarDb(amb.db);
  await amb.db
    .prepare("insert into usuarios (email, nome, cargo_id) values ('ana@exemplo.com', 'Ana', 1)")
    .run();
});

afterAll(() => amb.encerrar());

describe('validade da sessão', () => {
  it('sem "manter conectado", expira após a inatividade e o uso empurra a expiração', async () => {
    const t0 = Date.UTC(2026, 9, 1, 8);
    const { token } = await criarSessao(db, { usuarioId: 1, manterConectado: false }, config, t0);

    expect(await validarSessao(db, token, config, t0 + 50 * 60_000)).not.toBeNull();
    // 50 min depois do último uso ainda vale (o uso anterior empurrou a expiração).
    expect(await validarSessao(db, token, config, t0 + 100 * 60_000)).not.toBeNull();
    // Mais de 1 hora parada: expirou.
    expect(await validarSessao(db, token, config, t0 + 100 * 60_000 + HORA + 1)).toBeNull();
  });

  it('com "manter conectado", vale pelos dias configurados', async () => {
    const t0 = Date.UTC(2026, 9, 1, 8);
    const { token } = await criarSessao(db, { usuarioId: 1, manterConectado: true }, config, t0);
    expect(await validarSessao(db, token, config, t0 + 40 * HORA)).not.toBeNull();
    expect(await validarSessao(db, token, config, t0 + 49 * HORA)).toBeNull();
  });

  it('token desconhecido não abre sessão', async () => {
    expect(await validarSessao(db, 'inventado', config)).toBeNull();
  });
});

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarDb } from '../db/cliente';
import { executarAlertas } from '../services/alertas';
import {
  apagarNotificacoesVencidas,
  enviarNotificacoesPorEmail,
  gravarNotificacoes,
  notificarEmailsComFalha,
  notificarPrazos,
} from '../services/notificacoes';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const DIA = 86_400_000;

type Lista = {
  notificacoes: { id: number; tipo: string; texto: string; link: string | null; lida: boolean }[];
  naoLidas: number;
  temMais: boolean;
};

async function enviar(caminho: string, json: object = {}, method = 'POST') {
  const r = await amb.requisitar(caminho, { method, json });
  return { status: r.status, corpo: (await r.json()) as Record<string, unknown> };
}

async function get<T>(caminho: string) {
  return (await (await amb.requisitar(caminho)).json()) as T;
}

let adminId: number;
let carlaId: number;

beforeEach(async () => {
  // Ambiente de testes: os e-mails ficam simulados (sem conta do Gmail).
  amb = await criarAmbienteTeste({ AMBIENTE: 'testes' });
  await enviar('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
  adminId = (await amb.db.prepare('select id from usuarios').first<{ id: number }>())!.id;
  carlaId = (await amb.db
    .prepare(
      "insert into usuarios (email, nome, cargo_id) values ('carla@exemplo.com.br', 'Carla Martins', 1) returning id",
    )
    .first<{ id: number }>())!.id;
});

afterEach(() => amb.encerrar());

/** Entra como Carla (outra sessão). */
async function entrarComoCarla() {
  amb.cookies.clear();
  await enviar('/api/auth/simulado', { email: 'carla@exemplo.com.br', nome: 'Carla Martins' });
}

describe('central de notificações', { timeout: 60_000 }, () => {
  it('NFD nova e menção chegam ao sininho; marca lidas', async () => {
    await enviar('/api/leitura/chave', { chave: CHAVE_FALTA });
    expect((await enviar('/api/lancamentos', { notas: [{ chave: CHAVE_FALTA }] })).status).toBe(
      201,
    );
    const notaId = (await amb.db.prepare('select id from notas').first<{ id: number }>())!.id;
    const comentario = await enviar('/api/comentarios', {
      entidade: 'nota',
      id: notaId,
      texto: '@Carla Martins as caixas estão na doca 4?',
      mencoes: [carlaId],
    });
    expect(comentario.status).toBe(201);

    // Quem lançou e quem mencionou não recebem o próprio aviso.
    expect((await get<Lista>('/api/notificacoes')).notificacoes).toEqual([]);

    await entrarComoCarla();
    const lista = await get<Lista>('/api/notificacoes');
    expect(lista.naoLidas).toBe(2);
    expect(lista.notificacoes.map((n) => [n.tipo, n.texto, n.link])).toEqual([
      [
        'mencao',
        expect.stringMatching(/^Ana Souza mencionou você em NFD .+: “@Carla Martins as caixas/),
        `/notas/${notaId}`,
      ],
      ['nfd-nova', '1 NFD lançada por Ana Souza.', '/notas'],
    ]);
    const mencoes = await get<Lista>('/api/notificacoes?filtro=mencoes');
    expect(mencoes.notificacoes).toHaveLength(1);

    await enviar('/api/notificacoes/lidas', { ids: [mencoes.notificacoes[0].id] });
    expect(await get('/api/notificacoes/contagem')).toEqual({ naoLidas: 1 });
    await enviar('/api/notificacoes/lidas', {});
    expect(await get('/api/notificacoes/contagem')).toEqual({ naoLidas: 0 });
  });

  it('respeita as preferências: só por e-mail fica fora do sininho e sai no resumo', async () => {
    await amb.db
      .prepare('update usuarios set preferencias = ? where id = ?')
      .bind(
        JSON.stringify({
          notificacoes: { 'nfd-nova': { sistema: false, email: 'resumo' } },
          resumoHorario: '18:00',
        }),
        carlaId,
      )
      .run();
    await enviar('/api/leitura/chave', { chave: CHAVE_FALTA });
    await enviar('/api/lancamentos', { notas: [{ chave: CHAVE_FALTA }] });
    await entrarComoCarla();
    expect(await get('/api/notificacoes/contagem')).toEqual({ naoLidas: 0 });

    const db = criarDb(amb.db);
    // Antes do horário do resumo, nada sai.
    const hoje18 = Date.parse(
      `${new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10)}T18:00:00-03:00`,
    );
    const amanha = hoje18 + DIA + 60_000;
    expect(await enviarNotificacoesPorEmail(db, amb.env, Date.now() - DIA)).toBe(0);
    expect(await enviarNotificacoesPorEmail(db, amb.env, amanha)).toBe(1);
    expect(await enviarNotificacoesPorEmail(db, amb.env, amanha)).toBe(0);
    const email = await amb.db
      .prepare("select tipo, situacao, assunto from emails where tipo = 'notificacao'")
      .first<{ tipo: string; situacao: string; assunto: string }>();
    expect(email).toMatchObject({ situacao: 'enviado' });
    expect(email!.assunto).toMatch(/^\[TESTE\] Resumo diário das notificações · 1 aviso/);

    // E-mail com falha avisa quem enviou, uma vez.
    await amb.db
      .prepare(
        "update emails set situacao = 'falhou', erro = 'anexo acima de 25 MB.', tipo = 'nfd'",
      )
      .run();
    expect(await notificarEmailsComFalha(db, Date.now())).toBe(1);
    expect(await notificarEmailsComFalha(db, Date.now())).toBe(0);

    // Retenção: 90 dias.
    expect(await apagarNotificacoesVencidas(db, Date.now() + 91 * DIA)).toEqual({ apagadas: 2 });
  });
});

describe('bugs do sininho', { timeout: 60_000 }, () => {
  it('grava para todos os destinatários, mesmo acima de 90', async () => {
    const valores = Array.from(
      { length: 95 },
      (_, i) => `('pessoa${i}@exemplo.com.br', 'Pessoa ${i}', 1)`,
    ).join(', ');
    await amb.db.prepare(`insert into usuarios (email, nome, cargo_id) values ${valores}`).run();
    const ids = (await amb.db.prepare('select id from usuarios').all<{ id: number }>()).results;
    const db = criarDb(amb.db);
    const gravadas = await gravarNotificacoes(
      db,
      ids.map((u) => u.id),
      { tipo: 'nfd-nova', texto: 'teste', autorId: adminId },
    );
    expect(gravadas).toBe(ids.length - 1);
  });

  it('prazo vencendo sai uma vez por dia, mesmo se o horário mudar depois', async () => {
    await enviar('/api/leitura/chave', { chave: CHAVE_FALTA });
    await enviar('/api/lancamentos', { notas: [{ chave: CHAVE_FALTA }] });
    const db = criarDb(amb.db);
    // Nota de 29 dias atrás (prazo padrão 30, aviso 3 dias antes); hoje às 08:00 de Brasília.
    await amb.db
      .prepare('update notas set criado_em = ?')
      .bind(Date.now() - 29 * DIA)
      .run();
    const dia = new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
    const oito = Date.parse(`${dia}T08:00:00-03:00`);
    // Um aviso para cada pessoa que consulta (Ana e Carla).
    expect(await notificarPrazos(db, oito)).toBe(2);
    await enviar('/api/configuracoes/alertas', { notificacoes: { horario: '10:00' } }, 'PUT');
    expect(await notificarPrazos(db, oito + 2 * 3_600_000)).toBe(0);
    // No dia seguinte, sai de novo.
    expect(await notificarPrazos(db, oito + DIA + 2 * 3_600_000)).toBe(2);
  });
});

describe('quem recebe cada aviso', { timeout: 60_000 }, () => {
  async function lancar() {
    await enviar('/api/leitura/chave', { chave: CHAVE_FALTA });
    await enviar('/api/lancamentos', { notas: [{ chave: CHAVE_FALTA }] });
  }
  const recebidas = async (tipo: string) =>
    (
      await amb.db
        .prepare('select usuario_id from notificacoes where tipo = ? order by usuario_id')
        .bind(tipo)
        .all<{ usuario_id: number }>()
    ).results.map((r) => r.usuario_id);

  it('padrão: NFD nova vai para quem consulta, menos quem lançou', async () => {
    expect((await get<{ valor: object }>('/api/configuracoes/avisosSininho')).valor).toEqual({});
    await lancar();
    expect(await recebidas('nfd-nova')).toEqual([carlaId]);
  });

  it('o Admin troca por usuários e cargos; a menção segue para o mencionado', async () => {
    const cargoId = (await amb.db
      .prepare("insert into cargos (nome, permissoes) values ('Doca', '[]') returning id")
      .first<{ id: number }>())!.id;
    const doca = (await amb.db
      .prepare(
        "insert into usuarios (email, nome, cargo_id) values ('dani@exemplo.com.br', 'Dani', ?) returning id",
      )
      .bind(cargoId)
      .first<{ id: number }>())!.id;
    expect(
      (
        await enviar(
          '/api/configuracoes/avisosSininho',
          { 'nfd-nova': [{ tipo: 'cargo', id: cargoId }], mencao: [{ tipo: 'cargo', id: 1 }] },
          'PUT',
        )
      ).status,
    ).toBe(400);
    expect(
      (await enviar('/api/configuracoes/avisosSininho', { 'nfd-nova': [] }, 'PUT')).status,
    ).toBe(400);
    expect(
      (
        await enviar(
          '/api/configuracoes/avisosSininho',
          {
            'nfd-nova': [
              { tipo: 'cargo', id: cargoId },
              { tipo: 'usuario', id: adminId },
            ],
          },
          'PUT',
        )
      ).status,
    ).toBe(200);
    await lancar();
    // Carla (consulta) sai; Dani entra pelo cargo; quem lançou continua sem o próprio aviso.
    expect(await recebidas('nfd-nova')).toEqual([doca]);

    const notaId = (await amb.db.prepare('select id from notas').first<{ id: number }>())!.id;
    await enviar('/api/comentarios', {
      entidade: 'nota',
      id: notaId,
      texto: '@Carla Martins veja',
      mencoes: [carlaId],
    });
    expect(await recebidas('mencao')).toEqual([carlaId]);

    // Voltar ao padrão: sem o tipo na configuração.
    await enviar('/api/configuracoes/avisosSininho', {}, 'PUT');
    await amb.db.prepare('delete from notificacoes').run();
    await gravarNotificacoes(criarDb(amb.db), [carlaId], { tipo: 'nfd-nova', texto: 'x' });
    expect(await recebidas('nfd-nova')).toEqual([carlaId]);
  });

  it('e-mail com falha: a lista do Admin recebe junto com quem enviou', async () => {
    await enviar(
      '/api/configuracoes/avisosSininho',
      { 'email-falha': [{ tipo: 'usuario', id: adminId }] },
      'PUT',
    );
    await gravarNotificacoes(criarDb(amb.db), [carlaId], { tipo: 'email-falha', texto: 'x' });
    expect(await recebidas('email-falha')).toEqual([adminId, carlaId].sort((a, b) => a - b));
  });
});

describe('alertas por tipo', { timeout: 60_000 }, () => {
  it('nota parada sai uma vez por período e falhas do sistema avisam cada falha', async () => {
    await enviar('/api/leitura/chave', { chave: CHAVE_FALTA });
    await enviar('/api/lancamentos', { notas: [{ chave: CHAVE_FALTA }] });
    const config = await enviar(
      '/api/configuracoes/alertas',
      {
        'nota-parada': { destinatarios: [{ tipo: 'usuario', id: adminId }] },
        'falhas-sistema': { destinatarios: [{ tipo: 'avulso', email: 'TI@Exemplo.com.br' }] },
      },
      'PUT',
    );
    expect(config.status).toBe(200);

    const db = criarDb(amb.db);
    // 40 dias depois (prazo padrão 30), às 09:00 de Brasília.
    const dia = new Date(Date.now() + 40 * DIA - 3 * 3_600_000).toISOString().slice(0, 10);
    const momento = Date.parse(`${dia}T09:00:00-03:00`);
    const primeiro = await executarAlertas(db, amb.env, momento);
    expect(primeiro).toEqual(['Alerta Nota parada: enviado (1 itens).']);
    expect(await executarAlertas(db, amb.env, momento + 300_000)).toEqual([]);

    const envio = await amb.db
      .prepare(
        "select situacao, quantidade, detalhes, periodo from alertas_envios where tipo = 'nota-parada'",
      )
      .first<{ situacao: string; quantidade: number; detalhes: string; periodo: string }>();
    expect(envio).toMatchObject({ situacao: 'enviado', quantidade: 1, periodo: dia });

    // Falha de e-mail vira alerta de falhas do sistema, uma vez.
    await amb.db
      .prepare(
        "update emails set situacao = 'falhou', erro = 'Recusado.', atualizado_em = ? where tipo = 'alerta'",
      )
      .bind(momento)
      .run();
    await amb.db.prepare("update emails set tipo = 'nfd' where tipo = 'alerta'").run();
    expect(await executarAlertas(db, amb.env, momento + 600_000)).toEqual([
      'Alerta Falhas do sistema: enviado (1 falhas).',
    ]);
    expect(await executarAlertas(db, amb.env, momento + 900_000)).toEqual([]);

    const tela = await get<{ envios: { tipo: string; situacao: string }[] }>('/api/alertas');
    expect(tela.envios.map((e) => [e.tipo, e.situacao]).sort()).toEqual([
      ['falhas-sistema', 'enviado'],
      ['nota-parada', 'enviado'],
    ]);
  });
});

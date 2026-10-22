import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { paraBase64, parteDeAnexo } from '@/shared/emails/mime';
import { calcularDigitoChave } from '@/shared/nfe/chave-acesso';
import { cifrar } from '../cripto';
import { criarDb } from '../db/cliente';
import { criarEmailNfd, processarFilaDeEmails, receberAnexos } from '../services/emails-nfd';
import { ESCOPO_GMAIL } from '../services/gmail';
import { criarEmailNfdSchema } from '@/shared/emails/envio';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const CHAVE_AVARIA = '42260979379491002399550010030000021100000020';

type Corpo = Record<string, unknown> & { erro?: string };

async function requisitar(caminho: string, init: RequestInit & { json?: unknown } = {}) {
  const r = await amb.requisitar(
    caminho,
    init.json !== undefined ? { method: 'POST', ...init } : init,
  );
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

/** Lê e lança as duas notas de exemplo (fornecedores diferentes). */
async function lancarExemplos() {
  await requisitar('/api/leitura/chave', { json: { chave: CHAVE_FALTA } });
  await requisitar('/api/leitura/chave', { json: { chave: CHAVE_AVARIA } });
  const { corpo } = await requisitar('/api/lancamentos', {
    json: { notas: [{ chave: CHAVE_FALTA }, { chave: CHAVE_AVARIA, pallets: 2 }] },
  });
  return corpo as {
    lancamentoId: number;
    notas: { id: number; tipo: string; fornecedor: { id: number } }[];
  };
}

function anexoXml(separador: string, nome = 'NFD-3000001.xml') {
  return parteDeAnexo(separador, {
    nome,
    tipo: 'application/xml',
    base64: paraBase64(new TextEncoder().encode('<nfeProc/>')),
  });
}

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } });

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await requisitar('/api/auth/simulado', {
    json: { email: 'admin@exemplo.com.br', nome: 'Ana Souza' },
  });
});

afterEach(() => amb.encerrar());

describe('e-mail de NFD (computador local: simulado)', () => {
  it('cria, recebe os anexos, "envia" e arquiva a NFD de falta', async () => {
    const lancamento = await lancarExemplos();
    const falta = lancamento.notas.find((n) => n.tipo === 'falta')!;

    const anexos = await requisitar(`/api/emails/nfd/anexos?lancamento=${lancamento.lancamentoId}`);
    expect(anexos.status).toBe(200);
    expect(anexos.corpo.fornecedores).toHaveLength(2);
    expect(anexos.corpo.fornecedores).toContainEqual(
      expect.objectContaining({
        fornecedorId: falta.fornecedor.id,
        notas: [expect.objectContaining({ notaId: falta.id, xml: true, danfe: false })],
      }),
    );

    const criado = await requisitar('/api/emails/nfd', {
      json: {
        lancamentoId: lancamento.lancamentoId,
        fornecedorId: falta.fornecedor.id,
        partes: [{ anexos: [{ notaId: falta.id, tipo: 'xml' }] }],
      },
    });
    expect(criado.status).toBe(201);
    const [email] = criado.corpo.emails as { id: number; separador: string }[];
    expect(criado.corpo.modo).toBe('simulado');

    const corpo = anexoXml(email.separador);
    const r = await amb.requisitar(`/api/emails/${email.id}/anexos`, {
      method: 'PUT',
      headers: { 'content-type': 'application/octet-stream' },
      body: corpo,
    });
    const envio = (await r.json()) as Corpo;
    expect(r.status).toBe(200);
    expect(envio).toMatchObject({ situacao: 'enviado', modo: 'simulado', faltasArquivadas: 1 });

    const nota = await amb.db
      .prepare('select status from notas where id = ?')
      .bind(falta.id)
      .first<{ status: string }>();
    expect(nota?.status).toBe('arquivada');

    const daNota = await requisitar(`/api/emails/nota/${falta.id}`);
    expect(daNota.corpo.emails).toEqual([
      expect.objectContaining({
        id: email.id,
        situacao: 'enviado',
        anexos: expect.objectContaining({ xmls: 1 }),
      }),
    ]);
    const detalhe = await requisitar(`/api/emails/${email.id}`);
    expect(detalhe.corpo.html).toContain('AMBIENTE DE TESTES');
    expect(detalhe.corpo.assunto).toMatch(/^\[TESTE\] NFD Falta · /);

    // A mensagem montada sai do R2 depois do envio; o HTML fica.
    expect(await amb.env.ARQUIVOS.get(`emails/${email.id}/mensagem.eml`)).toBeNull();

    const repetido = await requisitar('/api/emails/nfd', {
      json: {
        lancamentoId: lancamento.lancamentoId,
        fornecedorId: falta.fornecedor.id,
        partes: [{ anexos: [] }],
      },
    });
    expect(repetido.status).toBe(409);
  });

  it('recusa anexo que a nota não tem', async () => {
    const lancamento = await lancarExemplos();
    const falta = lancamento.notas.find((n) => n.tipo === 'falta')!;
    const { status } = await requisitar('/api/emails/nfd', {
      json: {
        lancamentoId: lancamento.lancamentoId,
        fornecedorId: falta.fornecedor.id,
        partes: [{ anexos: [{ notaId: falta.id, tipo: 'foto' }] }],
      },
    });
    expect(status).toBe(422);
  });

  it('guarda o agendado e envia na hora pela fila', async () => {
    const lancamento = await lancarExemplos();
    const avaria = lancamento.notas.find((n) => n.tipo === 'avaria')!;
    const daqui2h = Date.now() + 2 * 3_600_000;
    const criado = await requisitar('/api/emails/nfd', {
      json: {
        lancamentoId: lancamento.lancamentoId,
        fornecedorId: avaria.fornecedor.id,
        agendadoPara: daqui2h,
        partes: [{ anexos: [] }],
      },
    });
    const [email] = criado.corpo.emails as { id: number }[];
    const r = await amb.requisitar(`/api/emails/${email.id}/anexos`, { method: 'PUT', body: '' });
    expect(await r.json()).toMatchObject({ situacao: 'agendado', agendadoPara: daqui2h });

    const db = criarDb(amb.db);
    expect(await processarFilaDeEmails(db, amb.env)).toMatchObject({ enviados: 0, falhas: 0 });
    expect(await processarFilaDeEmails(db, amb.env, daqui2h + 1000)).toMatchObject({
      enviados: 1,
      falhas: 0,
    });
  });

  it('cancela o agendado: só quem agendou ou o administrador', async () => {
    await requisitar('/api/cargos', { json: { nome: 'Lança', permissoes: ['lancarNfd'] } });
    for (const email of ['bia@exemplo.com', 'caio@exemplo.com']) {
      await requisitar('/api/usuarios', { json: { email, cargoId: 2 } });
    }
    const entrar = async (email: string) => {
      amb.cookies.clear();
      await requisitar('/api/auth/simulado', { json: { email, nome: email.split('@')[0] } });
    };
    await entrar('bia@exemplo.com');
    const lancamento = await lancarExemplos();
    const avaria = lancamento.notas.find((n) => n.tipo === 'avaria')!;
    const criado = await requisitar('/api/emails/nfd', {
      json: {
        lancamentoId: lancamento.lancamentoId,
        fornecedorId: avaria.fornecedor.id,
        agendadoPara: Date.now() + 3_600_000,
        partes: [{ anexos: [] }],
      },
    });
    const [email] = criado.corpo.emails as { id: number }[];
    await amb.requisitar(`/api/emails/${email.id}/anexos`, { method: 'PUT', body: '' });

    await entrar('caio@exemplo.com');
    expect((await requisitar(`/api/emails/${email.id}`, { method: 'DELETE' })).status).toBe(403);

    await entrar('bia@exemplo.com');
    expect((await requisitar(`/api/emails/${email.id}`, { method: 'DELETE' })).status).toBe(200);
    expect((await requisitar(`/api/emails/nota/${avaria.id}`)).corpo.emails).toEqual([]);
    expect(await amb.env.ARQUIVOS.get(`emails/${email.id}/corpo.html`)).toBeNull();
    expect((await requisitar(`/api/emails/${email.id}`, { method: 'DELETE' })).status).toBe(404);
    expect(
      await processarFilaDeEmails(criarDb(amb.db), amb.env, Date.now() + 7_200_000),
    ).toMatchObject({ enviados: 0 });
  });

  it('encerra o envio que ficou pela metade', async () => {
    const lancamento = await lancarExemplos();
    const avaria = lancamento.notas.find((n) => n.tipo === 'avaria')!;
    await requisitar('/api/emails/nfd', {
      json: {
        lancamentoId: lancamento.lancamentoId,
        fornecedorId: avaria.fornecedor.id,
        partes: [{ anexos: [] }],
      },
    });
    await processarFilaDeEmails(criarDb(amb.db), amb.env, Date.now() + 2 * 3_600_000);
    const linha = await amb.db.prepare('select situacao, erro from emails').first<Corpo>();
    expect(linha).toMatchObject({
      situacao: 'falhou',
      erro: expect.stringContaining('interrompido'),
    });
  });

  it('apaga a mensagem guardada da falha antiga, uma vez só', async () => {
    const lancamento = await lancarExemplos();
    const avaria = lancamento.notas.find((n) => n.tipo === 'avaria')!;
    const criado = await requisitar('/api/emails/nfd', {
      json: {
        lancamentoId: lancamento.lancamentoId,
        fornecedorId: avaria.fornecedor.id,
        partes: [{ anexos: [] }],
      },
    });
    const [{ id }] = criado.corpo.emails as { id: number }[];
    const db = criarDb(amb.db);
    const hora = 3_600_000;
    // Interrompido (tela fechada): fica a mensagem começada no R2.
    await processarFilaDeEmails(db, amb.env, Date.now() + 2 * hora);
    expect(await amb.env.ARQUIVOS.head(`emails/${id}/inicio.eml`)).not.toBeNull();

    // Antes do prazo (30 dias, padrão), nada é apagado.
    expect(await processarFilaDeEmails(db, amb.env, Date.now() + 29 * 24 * hora)).toMatchObject({
      apagadas: 0,
    });
    expect(await processarFilaDeEmails(db, amb.env, Date.now() + 31 * 24 * hora)).toMatchObject({
      apagadas: 1,
    });
    expect(await amb.env.ARQUIVOS.head(`emails/${id}/inicio.eml`)).toBeNull();
    expect(await amb.env.ARQUIVOS.head(`emails/${id}/corpo.html`)).not.toBeNull();
    expect(await processarFilaDeEmails(db, amb.env, Date.now() + 32 * 24 * hora)).toMatchObject({
      apagadas: 0,
    });

    const lista = await requisitar(`/api/emails/nota/${avaria.id}`);
    expect(lista.corpo.emails).toMatchObject([{ situacao: 'falhou', podeTentarDeNovo: false }]);
    const tentar = await requisitar(`/api/emails/${id}/enviar`, { method: 'POST' });
    expect(tentar.status).toBe(409);
    expect(tentar.corpo.erro).toMatch(/já foi apagada/);
  });
});

describe('e-mail de NFD depois do lançamento', () => {
  /** Outra NFD de falta do mesmo fornecedor, lançada à parte (outro lançamento). */
  async function lancarOutraFalta() {
    const pasta = new URL('../../../test/fixtures/nfe/', import.meta.url);
    const base = `${CHAVE_FALTA.slice(0, 25)}003100001${CHAVE_FALTA.slice(34, 43)}`;
    const chave = `${base}${calcularDigitoChave(base)}`;
    const xml = readFileSync(new URL('nfd-falta.xml', pasta), 'utf8')
      .replaceAll(CHAVE_FALTA, chave)
      .replaceAll('<nNF>3000001</nNF>', '<nNF>3100001</nNF>');
    await requisitar('/api/leitura/xml', { json: { xml } });
    const { corpo } = await requisitar('/api/lancamentos', { json: { notas: [{ chave }] } });
    return (corpo as { notas: { id: number }[] }).notas[0].id;
  }

  async function enviar(fornecedorId: number, notaIds: number[], extra: object = {}) {
    const criado = await requisitar('/api/emails/nfd', {
      json: { notaIds, fornecedorId, partes: [{ anexos: [] }], ...extra },
    });
    if (criado.status !== 201) return criado;
    const [email] = criado.corpo.emails as { id: number }[];
    const r = await amb.requisitar(`/api/emails/${email.id}/anexos`, { method: 'PUT', body: '' });
    return { status: r.status, corpo: { ...((await r.json()) as Corpo), id: email.id } };
  }

  it('envia notas de lançamentos diferentes num e-mail só, com a data no lugar do código', async () => {
    const lancamento = await lancarExemplos();
    const falta = lancamento.notas.find((n) => n.tipo === 'falta')!;
    const outra = await lancarOutraFalta();

    const selecao = await requisitar('/api/emails/nfd/selecao', {
      json: { notaIds: [falta.id, outra] },
    });
    expect(selecao.status).toBe(200);
    const [grupo] = selecao.corpo.fornecedores as {
      fornecedorId: number;
      notas: { notaId: number; jaEnviado: unknown; dados: { numero: number } }[];
    }[];
    expect(grupo.fornecedorId).toBe(falta.fornecedor.id);
    expect(grupo.notas.map((n) => n.dados.numero)).toEqual([3000001, 3100001]);
    expect(grupo.notas.every((n) => n.jaEnviado === null)).toBe(true);

    const envio = await enviar(falta.fornecedor.id, [falta.id, outra], {
      mensagem: 'Reenviando conforme pedido por telefone.',
    });
    expect(envio.corpo).toMatchObject({ situacao: 'enviado', faltasArquivadas: 2 });
    const { corpo } = await requisitar(`/api/emails/${envio.corpo.id}`);
    expect(corpo.html).not.toContain('LAN-');
    expect(corpo.html).toContain('Enviado por');
    expect(corpo.html).toContain('Reenviando conforme pedido por telefone.');
    expect(corpo.html).toContain('Seguem as 2 notas de devolução de');
  });

  it('nota que já teve e-mail só vai de novo com confirmação', async () => {
    const lancamento = await lancarExemplos();
    const avaria = lancamento.notas.find((n) => n.tipo === 'avaria')!;
    expect((await enviar(avaria.fornecedor.id, [avaria.id])).corpo.situacao).toBe('enviado');

    const selecao = await requisitar('/api/emails/nfd/selecao', { json: { notaIds: [avaria.id] } });
    const [grupo] = selecao.corpo.fornecedores as { notas: { jaEnviado: unknown }[] }[];
    expect(grupo.notas[0].jaEnviado).toMatchObject({ por: 'Ana Souza', vezes: 1 });

    const recusado = await enviar(avaria.fornecedor.id, [avaria.id]);
    expect(recusado.status).toBe(409);
    expect(recusado.corpo.erro).toMatch(/já teve e-mail/);

    const confirmado = await enviar(avaria.fornecedor.id, [avaria.id], { reenviar: true });
    expect(confirmado.corpo.situacao).toBe('enviado');
    // Todas do mesmo lançamento: o código continua no e-mail.
    const { corpo } = await requisitar(`/api/emails/${confirmado.corpo.id}`);
    expect(corpo.html).toContain('LAN-000001');
  });

  it('responde na mesma conversa, com o mesmo assunto e os mesmos destinatários', async () => {
    const lancamento = await lancarExemplos();
    const avaria = lancamento.notas.find((n) => n.tipo === 'avaria')!;
    const primeiro = await enviar(avaria.fornecedor.id, [avaria.id]);
    expect(primeiro.corpo.situacao).toBe('enviado');

    const selecao = await requisitar('/api/emails/nfd/selecao', { json: { notaIds: [avaria.id] } });
    const [grupo] = selecao.corpo.fornecedores as {
      conversas: { emailId: number; assunto: string }[];
    }[];
    expect(grupo.conversas).toEqual([
      expect.objectContaining({
        emailId: primeiro.corpo.id,
        assunto: expect.stringMatching(/^Re: \[TESTE\] NFD Avaria · /),
      }),
    ]);

    const resposta = await enviar(avaria.fornecedor.id, [avaria.id], {
      reenviar: true,
      responderA: primeiro.corpo.id,
    });
    expect(resposta.corpo.situacao).toBe('enviado');
    const linhas = await amb.db
      .prepare('select id, assunto, para, principal_id, gmail_thread_id from emails order by id')
      .all<Corpo>();
    const [a, b] = linhas.results;
    expect(b.principal_id).toBe(a.id);
    expect(b.assunto).toBe(`Re: ${String(a.assunto)}`);
    expect(b.para).toBe(a.para);
    expect(b.gmail_thread_id).toBe(a.gmail_thread_id);

    // A resposta da resposta não acumula "Re: Re:".
    const outra = await enviar(avaria.fornecedor.id, [avaria.id], {
      reenviar: true,
      responderA: resposta.corpo.id,
    });
    const { results } = await amb.db
      .prepare('select assunto from emails where id = ?')
      .bind(outra.corpo.id)
      .all<Corpo>();
    expect(results[0].assunto).toBe(`Re: ${String(a.assunto)}`);
  });

  it('a leitura da nota já lançada diz se ela já teve e-mail', async () => {
    const lancamento = await lancarExemplos();
    const avaria = lancamento.notas.find((n) => n.tipo === 'avaria')!;
    const antes = await requisitar('/api/leitura/chave', { json: { chave: CHAVE_AVARIA } });
    expect(antes.corpo.jaLancada).toMatchObject({ id: avaria.id, email: null });
    await enviar(avaria.fornecedor.id, [avaria.id]);
    const depois = await requisitar('/api/leitura/chave', { json: { chave: CHAVE_AVARIA } });
    expect(depois.corpo.jaLancada).toMatchObject({
      email: { situacao: 'enviado', por: 'Ana Souza' },
    });
  });

  it('não responde numa conversa que não é das notas', async () => {
    const lancamento = await lancarExemplos();
    const [a, b] = lancamento.notas;
    const deA = await enviar(a.fornecedor.id, [a.id]);
    const { status, corpo } = await enviar(b.fornecedor.id, [b.id], { responderA: deA.corpo.id });
    expect(status).toBe(422);
    expect(corpo.erro).toMatch(/não é destas notas/);
  });

  it('recusa notas de fornecedores diferentes no mesmo e-mail', async () => {
    const lancamento = await lancarExemplos();
    const [a, b] = lancamento.notas;
    const { status } = await enviar(a.fornecedor.id, [a.id, b.id]);
    expect(status).toBe(422);
  });
});

describe('histórico de e-mails', () => {
  it('lista os e-mails com as abas e os contadores', async () => {
    const lancamento = await lancarExemplos();
    const [a, b] = lancamento.notas;
    // Um sai; o outro fica pela metade e a fila marca como falha.
    const criadoA = await requisitar('/api/emails/nfd', {
      json: { notaIds: [a.id], fornecedorId: a.fornecedor.id, partes: [{ anexos: [] }] },
    });
    const [emailA] = criadoA.corpo.emails as { id: number }[];
    await amb.requisitar(`/api/emails/${emailA.id}/anexos`, { method: 'PUT', body: '' });
    await requisitar('/api/emails/nfd', {
      json: { notaIds: [b.id], fornecedorId: b.fornecedor.id, partes: [{ anexos: [] }] },
    });
    await processarFilaDeEmails(criarDb(amb.db), amb.env, Date.now() + 2 * 3_600_000);

    const todos = await requisitar('/api/emails');
    expect(todos.status).toBe(200);
    expect(todos.corpo).toMatchObject({
      contadores: { todos: 2, falharam: 1, agendados: 0 },
      limiteDiario: 500,
      ultimaFalha: { erro: expect.stringContaining('interrompido') },
    });
    expect(todos.corpo.emails).toHaveLength(2);

    const falharam = await requisitar('/api/emails?aba=falharam');
    expect(falharam.corpo.emails).toEqual([
      expect.objectContaining({ situacao: 'falhou', por: 'Ana Souza' }),
    ]);
    // Aba inválida volta para "todos".
    expect((await requisitar('/api/emails?aba=xyz')).corpo.emails).toHaveLength(2);
  });
});

describe('e-mail de NFD (produção)', () => {
  const usuario = { id: 1, email: 'admin@exemplo.com.br', nome: 'Ana Souza' };

  async function autorizarGmail() {
    const valorCifrado = await cifrar(
      JSON.stringify({ refreshToken: 'rt', email: 'devolucao@transben.com.br' }),
      amb.env.CHAVE_CRIPTOGRAFIA,
    );
    await amb.db
      .prepare(
        "insert into integracoes (servico, valor_cifrado, ultimos4) values ('gmail', ?, 'xx')",
      )
      .bind(valorCifrado)
      .run();
  }

  it('sem conta do Gmail autorizada, o e-mail não sai', async () => {
    const lancamento = await lancarExemplos();
    const avaria = lancamento.notas.find((n) => n.tipo === 'avaria')!;
    const resultado = await criarEmailNfd(
      criarDb(amb.db),
      amb.env,
      criarEmailNfdSchema.parse({
        lancamentoId: lancamento.lancamentoId,
        fornecedorId: avaria.fornecedor.id,
        partes: [{ anexos: [] }],
      }),
      usuario,
      false,
    );
    expect(resultado).toMatchObject({ ok: false, status: 503 });
    const linha = await amb.db.prepare('select situacao from emails').first<Corpo>();
    expect(linha?.situacao).toBe('falhou');
  });

  it('envia pelo Gmail em duas partes, na mesma conversa', async () => {
    await autorizarGmail();
    await requisitar('/api/emails-fixos', {
      json: { email: 'devolucao@transben.com.br', descricao: 'Devolução', tipos: ['nfd'] },
    });
    const lancamento = await lancarExemplos();
    const avaria = lancamento.notas.find((n) => n.tipo === 'avaria')!;
    const env = { ...amb.env, GOOGLE_CLIENT_ID: 'cliente', GOOGLE_CLIENT_SECRET: 'segredo' };
    const enviados: string[] = [];
    const fetcher = (async (url: string, init: RequestInit) => {
      if (url.includes('/token')) return json({ access_token: 'at', scope: ESCOPO_GMAIL });
      enviados.push(await new Response(init.body).text());
      return json({ id: `m${enviados.length}`, threadId: 'conversa-1' });
    }) as unknown as typeof fetch;
    const db = criarDb(amb.db);

    const criado = await criarEmailNfd(
      db,
      env,
      criarEmailNfdSchema.parse({
        lancamentoId: lancamento.lancamentoId,
        fornecedorId: avaria.fornecedor.id,
        partes: [{ anexos: [{ notaId: avaria.id, tipo: 'xml' }] }, { anexos: [] }],
      }),
      usuario,
      false,
      fetcher,
    );
    if (!criado.ok) throw new Error(criado.erro);
    expect(criado.modo).toBe('real');

    for (const parte of criado.emails) {
      const corpo = new TextEncoder().encode(parte.parte === 1 ? anexoXml(parte.separador) : '');
      const fluxo = new Response(corpo).body!;
      const resultado = await receberAnexos(
        db,
        env,
        parte.id,
        fluxo,
        corpo.length,
        usuario,
        fetcher,
      );
      if (!resultado.ok) throw new Error(resultado.erro);
      expect(resultado.envio).toMatchObject({ situacao: 'enviado', modo: 'real' });
    }

    expect(enviados).toHaveLength(2);
    expect(enviados[0]).toContain('To: devolucao@transben.com.br');
    expect(enviados[0]).toContain('Content-Disposition: attachment; filename="NFD-3000001.xml"');
    expect(enviados[0]).toContain('Content-ID: <logo>');
    expect(enviados[1]).toContain('{"threadId":"conversa-1"}');
    expect(enviados[1]).toMatch(/In-Reply-To: <rms\.[^>]+@transben\.com\.br>/);
    for (const mensagem of enviados) {
      expect(mensagem.trimEnd().endsWith('--')).toBe(true);
    }
  });
});

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { base64EmLinhas, paraBase64 } from '@/shared/emails/mime';
import { hojeEmBrasilia } from '@/shared/transferencias';
import { criarDb } from '../db/cliente';
import { confirmarPelaFilial } from '../services/links-filial';
import { lembrarFiliais, linksParaLembrar } from '../services/tarefas-lembrete-filial';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const DIA = 86_400_000;

type Corpo = Record<string, unknown> & { erro?: string };

async function enviar(caminho: string, json: object = {}, method = 'POST') {
  const r = await amb.requisitar(caminho, { method, json });
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

async function get<T = Corpo>(caminho: string) {
  const r = await amb.requisitar(caminho);
  return { status: r.status, corpo: (await r.json()) as T };
}

/** Lança uma nota, cria a transferência e o link; devolve o id e o token. */
async function prepararLink(): Promise<{ id: number; token: string }> {
  await enviar('/api/leitura/chave', { chave: CHAVE_FALTA });
  await enviar('/api/lancamentos', { notas: [{ chave: CHAVE_FALTA }] });
  const nota = (await amb.db.prepare('select id from notas').first<{ id: number }>())!;
  const criada = await enviar('/api/transferencias', {
    notas: [nota.id],
    tipoFrete: 'Tabela',
    agendadaPara: hojeEmBrasilia(),
    motorista: 'Carlos Eduardo',
    frota: ['2856', '1365'],
    pallets: 2,
  });
  const id = criada.corpo.id as number;
  const link = await enviar(`/api/links-filial/transferencia/${id}`);
  expect(link.status).toBe(201);
  const url = link.corpo.url as string;
  expect(url).toMatch(/^http:\/\/localhost\/f\//);
  return { id, token: url.split('/f/')[1] };
}

function foto(nome = 'canhoto.jpg') {
  return new File([new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3])], nome, { type: 'image/jpeg' });
}

/** Envia o formulário como o navegador: corpo pronto e com Content-Length. */
async function postarForm(caminho: string, form: FormData) {
  const pronto = new Response(form);
  const corpo = await pronto.arrayBuffer();
  return amb.requisitar(caminho, {
    method: 'POST',
    body: corpo,
    headers: {
      'content-type': pronto.headers.get('content-type')!,
      'content-length': String(corpo.byteLength),
    },
  });
}

async function confirmar(token: string, extra: Record<string, string | File> = {}) {
  const form = new FormData();
  form.set('entregueEm', hojeEmBrasilia());
  form.set('recebedor', 'Juliana Pires');
  form.append('canhoto', foto());
  for (const [k, v] of Object.entries(extra)) form.set(k, v);
  // A filial não tem sessão.
  amb.cookies.clear();
  const r = await postarForm(`/api/filial/${token}/confirmar`, form);
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

async function entrarComoAdmin() {
  await enviar('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
}

async function acoes(id: number) {
  const { results } = await amb.db
    .prepare(
      "select acao from auditoria where entidade = 'transferencia' and entidade_id = ? order by id",
    )
    .bind(String(id))
    .all<{ acao: string }>();
  return results.map((r) => r.acao);
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await entrarComoAdmin();
});

afterEach(() => amb.encerrar());

describe('link da filial', () => {
  it('abre sem login só com os dados necessários e registra a abertura', async () => {
    const { id, token } = await prepararLink();
    const hash = await amb.db.prepare('select token_hash from links_filial').first<{
      token_hash: string;
    }>();
    expect(hash!.token_hash).not.toBe(token);

    amb.cookies.clear();
    const pagina = await get<{
      estado: string;
      transferencia: Record<string, unknown>;
    }>(`/api/filial/${token}`);
    expect(pagina.status).toBe(200);
    expect(pagina.corpo.estado).toBe('ativo');
    expect(pagina.corpo.transferencia).toMatchObject({
      codigo: expect.stringMatching(/^TR-/),
      motorista: 'Carlos Eduardo',
      frota: ['2856', '1365'],
    });
    // Nada de chave de acesso, valores ou CNPJ.
    expect(JSON.stringify(pagina.corpo)).not.toMatch(/chave|cnpj|valor/i);
    // Abrir de novo logo depois não repete na linha do tempo.
    await get(`/api/filial/${token}`);
    expect((await acoes(id)).filter((a) => a === 'link-filial.aberto')).toHaveLength(1);

    expect((await get('/api/filial/token-que-nao-existe-aaaaaaaaaaaaaaaaaaaaaaa')).status).toBe(
      404,
    );
    expect((await get('/api/filial/curto')).status).toBe(404);
  });

  it('a Matriz cria, troca e revoga; só um link ativo', async () => {
    const { id, token } = await prepararLink();
    const novo = await enviar(`/api/links-filial/transferencia/${id}`);
    const tokenNovo = (novo.corpo.url as string).split('/f/')[1];
    amb.cookies.clear();
    expect((await get<{ estado: string }>(`/api/filial/${token}`)).corpo.estado).toBe('revogado');
    expect((await get<{ estado: string }>(`/api/filial/${tokenNovo}`)).corpo.estado).toBe('ativo');

    await entrarComoAdmin();
    const cartao = await get<{ link: { diasParaExpirar: number } | null }>(
      `/api/links-filial/transferencia/${id}`,
    );
    expect(cartao.corpo.link?.diasParaExpirar).toBe(7);
    expect((await enviar(`/api/links-filial/transferencia/${id}/revogar`)).status).toBe(200);
    expect((await enviar(`/api/links-filial/transferencia/${id}/revogar`)).status).toBe(404);
    expect(await acoes(id)).toEqual(
      expect.arrayContaining(['link-filial.criado', 'link-filial.revogado']),
    );
    amb.cookies.clear();
    expect((await confirmar(tokenNovo)).status).toBe(409);
  });

  it('a API do link da Matriz exige login', async () => {
    amb.cookies.clear();
    expect((await enviar('/api/links-filial/transferencia/1')).status).toBe(401);
  });

  it('expira pelo prazo do Admin', async () => {
    const { token } = await prepararLink();
    await amb.db
      .prepare('update links_filial set expira_em = ?')
      .bind(Date.now() - 1000)
      .run();
    amb.cookies.clear();
    const pagina = await get<{ estado: string; transferencia: unknown }>(`/api/filial/${token}`);
    expect(pagina.corpo).toMatchObject({ estado: 'expirado', transferencia: null });
    expect((await confirmar(token)).status).toBe(409);
  });

  it('confirma com fotos, fica aguardando e a Matriz valida', async () => {
    const { id, token } = await prepararLink();

    // Sem foto, com o mínimo de 1.
    const form = new FormData();
    form.set('entregueEm', hojeEmBrasilia());
    form.set('recebedor', 'Juliana Pires');
    amb.cookies.clear();
    const semFoto = await postarForm(`/api/filial/${token}/confirmar`, form);
    expect(semFoto.status).toBe(422);

    // Tipo de arquivo não aceito.
    const errado = await confirmar(token, {
      comunicado: new File(['oi'], 'x.txt', { type: 'text/plain' }),
    });
    expect(errado.status).toBe(422);

    const ok = await confirmar(token, { comunicado: foto('comunicado.jpg') });
    expect(ok).toMatchObject({ status: 200, corpo: { situacao: 'aguardando', comprovantes: 2 } });
    // Não confirma duas vezes.
    expect((await confirmar(token)).status).toBe(409);
    const pagina = await get<{ estado: string; confirmacao: { recebedor: string } }>(
      `/api/filial/${token}`,
    );
    expect(pagina.corpo).toMatchObject({
      estado: 'confirmado',
      confirmacao: { recebedor: 'Juliana Pires' },
    });

    await entrarComoAdmin();
    const cartao = await get<{
      podeValidar: boolean;
      aguardando: { id: number; comprovantes: unknown[] } | null;
    }>(`/api/links-filial/transferencia/${id}`);
    expect(cartao.corpo.podeValidar).toBe(true);
    expect(cartao.corpo.aguardando?.comprovantes).toHaveLength(2);
    const status = await amb.db
      .prepare('select status from transferencias where id = ?')
      .bind(id)
      .first<{ status: string }>();
    expect(status!.status).toBe('em-transferencia');

    const validada = await enviar(
      `/api/links-filial/confirmacoes/${cartao.corpo.aguardando!.id}/validar`,
      { recebedor: 'Juliana P. Pires' },
    );
    expect(validada.status).toBe(200);
    const tr = await amb.db
      .prepare('select status, recebedor from transferencias where id = ?')
      .bind(id)
      .first<{ status: string; recebedor: string }>();
    expect(tr).toEqual({ status: 'concluida', recebedor: 'Juliana P. Pires' });
    const nota = await amb.db.prepare('select status from notas').first<{ status: string }>();
    expect(nota!.status).toBe('devolvido');
    expect(await acoes(id)).toEqual(
      expect.arrayContaining([
        'filial.confirmou',
        'transferencia.entregue',
        'filial.confirmacao-validada',
      ]),
    );
    // Os comprovantes da filial aparecem no detalhe.
    const detalhe = await get<{ comprovantes: { pelaFilial: boolean }[] }>(
      `/api/transferencias/${id}`,
    );
    expect(detalhe.corpo.comprovantes).toHaveLength(2);
    expect(detalhe.corpo.comprovantes.every((c) => c.pelaFilial)).toBe(true);
  });

  it('recusada: apaga os comprovantes e o link aceita de novo', async () => {
    const { id, token } = await prepararLink();
    await confirmar(token);
    await entrarComoAdmin();
    const cartao = await get<{ aguardando: { id: number } }>(
      `/api/links-filial/transferencia/${id}`,
    );
    const confirmacaoId = cartao.corpo.aguardando.id;
    expect(
      (await enviar(`/api/links-filial/confirmacoes/${confirmacaoId}/recusar`, { motivo: '' }))
        .status,
    ).toBe(400);
    const recusada = await enviar(`/api/links-filial/confirmacoes/${confirmacaoId}/recusar`, {
      motivo: 'Foto ilegível',
    });
    expect(recusada.status).toBe(200);
    const n = await amb.db.prepare('select count(*) as n from comprovantes').first<{ n: number }>();
    expect(n!.n).toBe(0);
    expect(await acoes(id)).toContain('filial.confirmacao-recusada');
    expect((await confirmar(token)).corpo).toMatchObject({ situacao: 'aguardando' });
  });

  it('sem validação, registra a entrega direto', async () => {
    const config = await get<Record<string, unknown>>('/api/configuracoes/confirmacaoFilial');
    const salvo = await enviar(
      '/api/configuracoes/confirmacaoFilial',
      { ...(config.corpo.valor as object), exigeValidacao: false },
      'PUT',
    );
    expect(salvo.status).toBe(200);
    const { id, token } = await prepararLink();
    expect((await confirmar(token)).corpo).toMatchObject({ situacao: 'validada' });
    const tr = await amb.db
      .prepare('select status from transferencias where id = ?')
      .bind(id)
      .first<{ status: string }>();
    expect(tr!.status).toBe('concluida');
  });

  it('sem validação, o e-mail da entrega sai na conversa com os comprovantes da filial', async () => {
    const config = await get<Record<string, unknown>>('/api/configuracoes/confirmacaoFilial');
    await enviar(
      '/api/configuracoes/confirmacaoFilial',
      { ...(config.corpo.valor as object), exigeValidacao: false },
      'PUT',
    );
    const { id, token } = await prepararLink();
    // O e-mail da transferência abre a conversa.
    const original = await enviar('/api/emails/transferencia', {
      transferenciaId: id,
      evento: 'transferencia',
      para: ['logistica@transben.com.br'],
      copia: [],
      partes: [{ anexos: [] }],
    });
    const [primeiro] = original.corpo.emails as { id: number }[];
    await amb.requisitar(`/api/emails/${primeiro.id}/anexos`, {
      method: 'PUT',
      headers: { 'content-length': '0' },
    });

    const canhoto = foto('canhoto.jpg');
    const r = await confirmar(token, { canhoto });
    expect(r.corpo.situacao).toBe('validada');
    const email = r.corpo.email as { partes: { id: number; anexos: number[] }[] };
    // A página recebe só a posição de cada arquivo: o separador da mensagem fica no Worker.
    expect(email.partes).toEqual([{ id: expect.any(Number), anexos: [0] }]);
    const [parte] = email.partes;

    const base64 = (bytes: Uint8Array) => base64EmLinhas(paraBase64(bytes));
    const mandar = (corpo: string, tk = token, emailId = parte.id) =>
      amb.requisitar(`/api/filial/${tk}/emails/${emailId}/anexos`, {
        method: 'PUT',
        body: corpo,
        headers: { 'content-length': String(new TextEncoder().encode(corpo).length) },
      });
    const certo = base64(new Uint8Array(await canhoto.arrayBuffer()));
    // Outro tamanho não passa.
    expect((await mandar(base64(new Uint8Array(50)))).status).toBe(422);
    // Link desconhecido e e-mail que não é desta confirmação (o da transferência) não recebem.
    expect((await mandar(certo, 'A'.repeat(43))).status).toBe(404);
    expect((await mandar(certo, token, primeiro.id)).status).toBe(404);

    const enviado = await mandar(certo);
    expect(enviado.status).toBe(200);
    expect(await enviado.json()).toEqual({ situacao: 'enviado' });

    const linha = await amb.db
      .prepare('select tipo, principal_id, assunto, situacao from emails where id = ?')
      .bind(parte.id)
      .first<{ tipo: string; principal_id: number; assunto: string; situacao: string }>();
    expect(linha).toMatchObject({
      tipo: 'entrega',
      principal_id: primeiro.id,
      situacao: 'enviado',
    });
    expect(linha!.assunto).toMatch(/Re: Transferência TR-/);
    // Não manda de novo.
    expect((await mandar(certo)).status).toBe(404);
  });

  it('e-mail da entrega pela filial: link revogado não manda os anexos', async () => {
    const config = await get<Record<string, unknown>>('/api/configuracoes/confirmacaoFilial');
    await enviar(
      '/api/configuracoes/confirmacaoFilial',
      { ...(config.corpo.valor as object), exigeValidacao: false },
      'PUT',
    );
    const { id, token } = await prepararLink();
    const original = await enviar('/api/emails/transferencia', {
      transferenciaId: id,
      evento: 'transferencia',
      para: ['logistica@transben.com.br'],
      copia: [],
      partes: [{ anexos: [] }],
    });
    const [primeiro] = original.corpo.emails as { id: number }[];
    await amb.requisitar(`/api/emails/${primeiro.id}/anexos`, {
      method: 'PUT',
      headers: { 'content-length': '0' },
    });
    const canhoto = foto('canhoto.jpg');
    const r = await confirmar(token, { canhoto });
    const [parte] = (r.corpo.email as { partes: { id: number }[] }).partes;
    await amb.db.prepare('update links_filial set revogado_em = ?').bind(Date.now()).run();
    const corpo = base64EmLinhas(paraBase64(new Uint8Array(await canhoto.arrayBuffer())));
    const enviado = await amb.requisitar(`/api/filial/${token}/emails/${parte.id}/anexos`, {
      method: 'PUT',
      body: corpo,
      headers: { 'content-length': String(corpo.length) },
    });
    expect(enviado.status).toBe(404);
  });

  it('cargos que validam: outro cargo não valida', async () => {
    const config = await get<Record<string, unknown>>('/api/configuracoes/confirmacaoFilial');
    await enviar(
      '/api/configuracoes/confirmacaoFilial',
      { ...(config.corpo.valor as object), cargosValidam: [999] },
      'PUT',
    );
    const { id, token } = await prepararLink();
    await confirmar(token);
    await entrarComoAdmin();
    const cartao = await get<{ podeValidar: boolean; aguardando: { id: number } }>(
      `/api/links-filial/transferencia/${id}`,
    );
    expect(cartao.corpo.podeValidar).toBe(false);
    expect(
      (await enviar(`/api/links-filial/confirmacoes/${cartao.corpo.aguardando.id}/validar`)).status,
    ).toBe(403);
  });

  it('lembrete: marca o link depois dos dias da data agendada', async () => {
    const { id } = await prepararLink();
    const db = criarDb(amb.db);
    expect(await linksParaLembrar(db, Date.now())).toEqual([]);
    const depois = Date.now() + 3 * DIA;
    expect((await linksParaLembrar(db, depois)).map((l) => l.transferenciaId)).toEqual([id]);
    expect(await lembrarFiliais(db, depois)).toEqual({ lembrados: 1 });
    expect(await linksParaLembrar(db, depois)).toEqual([]);
  });
  it('recusa envio sem tamanho ou grande demais antes de ler o corpo', async () => {
    const { token } = await prepararLink();
    amb.cookies.clear();
    const sem = await amb.requisitar(`/api/filial/${token}/confirmar`, {
      method: 'POST',
      headers: { 'content-type': 'multipart/form-data; boundary=x' },
    });
    expect(sem.status).toBe(411);
    const grande = await amb.requisitar(`/api/filial/${token}/confirmar`, {
      method: 'POST',
      headers: { 'content-length': String(26 * 1024 * 1024) },
      body: 'x',
    });
    expect(grande.status).toBe(413);
    // Token mal formado: nem confere o tamanho.
    expect((await amb.requisitar('/api/filial/curto/confirmar', { method: 'POST' })).status).toBe(
      404,
    );
  });

  it('reconfere o link na gravação: revogado no meio do envio não grava', async () => {
    const { id } = await prepararLink();
    const link = (await amb.db.prepare('select id from links_filial').first<{ id: number }>())!;
    await amb.db.prepare('update links_filial set revogado_em = ?').bind(Date.now()).run();
    const resultado = await confirmarPelaFilial(criarDb(amb.db), {
      entregueEm: hojeEmBrasilia(),
      recebedor: 'Juliana Pires',
      observacao: '',
      linkId: link.id,
      transferenciaId: id,
      comprovantes: [],
      ip: null,
    });
    expect(resultado).toMatchObject({ ok: false, status: 409 });
    const n = await amb.db
      .prepare('select count(*) as n from confirmacoes_filial')
      .first<{ n: number }>();
    expect(n!.n).toBe(0);
  });
  it('lista de notas: marca a nota em transferência agendada para hoje', async () => {
    await prepararLink();
    const lista = await get<{ notas: { agendadaHoje: boolean }[] }>(
      '/api/notas?aba=em-transferencia',
    );
    expect(lista.corpo.notas.map((n) => n.agendadaHoje)).toEqual([true]);
  });
});

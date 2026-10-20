import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hojeEmBrasilia } from '@/shared/transferencias';
import { criarDb } from '../db/cliente';
import { enviarLembreteFilial } from '../services/emails-transferencia';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const CHAVE_AVARIA = '42260979379491002399550010030000021100000020';

type Corpo = Record<string, unknown> & { erro?: string };

async function req(caminho: string, json?: unknown) {
  const r = await amb.requisitar(caminho, json !== undefined ? { method: 'POST', json } : {});
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

async function enviarAnexos(id: number) {
  const r = await amb.requisitar(`/api/emails/${id}/anexos`, {
    method: 'PUT',
    headers: { 'content-length': '0' },
  });
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

/** Cabeçalhos da mensagem montada (antes do envio, que apaga o começo dela do R2). */
async function cabecalhos(id: number) {
  const objeto = await amb.env.ARQUIVOS.get(`emails/${id}/inicio.eml`);
  return (await objeto!.text()).split('\r\n\r\n')[0] + '\r\n';
}

/** Lança as duas notas de exemplo no mesmo fornecedor; devolve [falta, avaria]. */
async function lancarNotas(): Promise<[number, number]> {
  await req('/api/leitura/chave', { chave: CHAVE_FALTA });
  await req('/api/leitura/chave', { chave: CHAVE_AVARIA });
  await req('/api/lancamentos', {
    notas: [{ chave: CHAVE_FALTA }, { chave: CHAVE_AVARIA, pallets: 2 }],
  });
  const { results } = await amb.db
    .prepare('select id from notas order by numero')
    .all<{ id: number }>();
  await amb.db
    .prepare(
      'update notas set fornecedor_id = (select fornecedor_id from notas where id = ?) where id = ?',
    )
    .bind(results[0].id, results[1].id)
    .run();
  return [results[0].id, results[1].id];
}

async function prepararCadastros() {
  await amb.db
    .prepare(
      `insert into emails_fixos (email, tipos) values ('logistica@transben.com.br', '["transferencia","venda","reabertura"]')`,
    )
    .run();
  await amb.db
    .prepare(
      `insert into filiais (codigo, nome, cnpj, cidade, uf, emails) values ('F2', 'Filial 2', '11222333000181', 'Itajaí', 'SC', '["filial2@transben.com.br"]')`,
    )
    .run();
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await req('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
});

afterEach(() => amb.encerrar());

describe('e-mails da transferência (simulado)', () => {
  it('envia o e-mail da transferência e responde na mesma conversa', async () => {
    await prepararCadastros();
    const [falta, avaria] = await lancarNotas();
    const filial = await amb.db.prepare('select id from filiais').first<{ id: number }>();
    const criada = await req('/api/transferencias', {
      notas: [falta, avaria],
      tipoFrete: 'Tabela',
      agendadaPara: hojeEmBrasilia(),
      motorista: 'Carlos Eduardo',
      frota: ['2856', '1365'],
      filialId: filial!.id,
    });
    const id = criada.corpo.id as number;

    const previa = await req(`/api/emails/transferencia/${id}/previa?evento=transferencia`);
    expect(previa.status).toBe(200);
    expect(previa.corpo).toMatchObject({
      fixos: ['logistica@transben.com.br'],
      para: ['logistica@transben.com.br'],
      copia: ['filial2@transben.com.br'],
      link: { disponivel: true },
      conversa: null,
    });
    expect(previa.corpo.assuntoPadrao).toMatch(/^Transferência TR-\d{6} · .+ · 2 NFDs · /);

    // Fixo não sai.
    const semFixo = await req('/api/emails/transferencia', {
      transferenciaId: id,
      evento: 'transferencia',
      para: ['outro@exemplo.com.br'],
      copia: [],
      partes: [{ anexos: [] }],
    });
    expect(semFixo.status).toBe(422);

    const email = await req('/api/emails/transferencia', {
      transferenciaId: id,
      evento: 'transferencia',
      para: ['logistica@transben.com.br'],
      copia: ['filial2@transben.com.br', 'extra@exemplo.com.br'],
      mensagem: 'Carga sai cedo.',
      linkFilial: true,
      partes: [{ anexos: [{ notaId: falta, tipo: 'xml' }] }],
    });
    expect(email.status).toBe(201);
    const [parte] = email.corpo.emails as { id: number }[];
    const { message_id: idOriginal } = (await amb.db
      .prepare('select message_id from emails where id = ?')
      .bind(parte.id)
      .first<{ message_id: string }>())!;
    const ancora = idOriginal.replace('<', '<conversa.');
    expect(await cabecalhos(parte.id)).toContain(`References: ${ancora}\r\n`);
    const envio = await enviarAnexos(parte.id);
    expect(envio.corpo).toMatchObject({ situacao: 'enviado', modo: 'simulado' });

    const linha = await amb.db
      .prepare(
        'select assunto, tipo, transferencia_id, destinatarios_reais from emails where id = ?',
      )
      .bind(parte.id)
      .first<{
        assunto: string;
        tipo: string;
        transferencia_id: number;
        destinatarios_reais: string;
      }>();
    expect(linha!.tipo).toBe('transferencia');
    expect(linha!.transferencia_id).toBe(id);
    expect(linha!.assunto).toMatch(/^\[TESTE\] Transferência TR-/);
    expect(JSON.parse(linha!.destinatarios_reais)).toContain('extra@exemplo.com.br');

    // Não repete o e-mail da transferência.
    const repetido = await req('/api/emails/transferencia', {
      transferenciaId: id,
      evento: 'transferencia',
      para: ['logistica@transben.com.br'],
      copia: [],
      partes: [{ anexos: [] }],
    });
    expect(repetido.status).toBe(409);

    // Reagendamento: resposta na mesma conversa.
    await req(`/api/transferencias/${id}/reagendar`, {
      agendadaPara: hojeEmBrasilia(),
      motivo: 'Troca de veículo',
      motorista: 'João',
      frota: ['3012'],
    });
    const previaRe = await req(`/api/emails/transferencia/${id}/previa?evento=reagendamento`);
    expect(previaRe.corpo.conversa).toMatchObject({ emailId: parte.id });
    const resposta = await req('/api/emails/transferencia', {
      transferenciaId: id,
      evento: 'reagendamento',
      para: ['logistica@transben.com.br'],
      copia: [],
      partes: [{ anexos: [] }],
    });
    expect(resposta.status).toBe(201);
    const [parteRe] = resposta.corpo.emails as { id: number }[];
    // Mesmo que o Gmail troque o Message-ID do original, a âncora junta a conversa.
    expect(await cabecalhos(parteRe.id)).toContain(
      `In-Reply-To: ${idOriginal}\r\nReferences: ${ancora} ${idOriginal}\r\n`,
    );
    expect((await enviarAnexos(parteRe.id)).corpo).toMatchObject({ situacao: 'enviado' });
    const re = await amb.db
      .prepare('select assunto, principal_id from emails where id = ?')
      .bind(parteRe.id)
      .first<{ assunto: string; principal_id: number }>();
    expect(re!.principal_id).toBe(parte.id);
    expect(re!.assunto).toMatch(/^\[TESTE\] Re: Transferência TR-/);

    // Cancelamento sem cancelar: recusado (ninguém fez a ação).
    const naoCancelada = await req('/api/emails/transferencia', {
      transferenciaId: id,
      evento: 'cancelamento',
      para: ['logistica@transben.com.br'],
      copia: [],
      partes: [{ anexos: [] }],
    });
    expect(naoCancelada.status).toBe(403);

    // Linha do tempo: os dois e-mails.
    const detalhe = await req(`/api/transferencias/${id}`);
    const eventos = (detalhe.corpo.linhaDoTempo as { acao: string; detalhe: string }[]).filter(
      (e) => e.acao === 'email.enviado',
    );
    expect(eventos).toHaveLength(2);
    expect(eventos.map((e) => e.detalhe).join(' | ')).toMatch(/reagendamento/);

    const lista = await req(`/api/emails/transferencia/${id}`);
    expect(lista.corpo.emails).toHaveLength(2);

    // Lembrete à filial: também na conversa.
    const lembrete = await enviarLembreteFilial(criarDb(amb.env.DB), amb.env, id, {
      url: 'http://localhost/f/abc',
      expiraEm: Date.now() + 86_400_000,
    });
    expect(lembrete).toMatchObject({ ok: true, envio: { situacao: 'enviado' } });

    // As notas não contam como "já tiveram e-mail de NFD".
    const selecao = await req('/api/emails/nfd/selecao', { notaIds: [avaria] });
    const notasSelecao = (selecao.corpo.fornecedores as { notas: { jaEnviado: unknown }[] }[])[0]
      .notas;
    expect(notasSelecao[0].jaEnviado).toBeNull();
  }, 20_000); // Muitas etapas seguidas (transferência, resposta, lembrete): passa de 5 s.

  it('entrega: anexa os comprovantes', async () => {
    const [falta] = await lancarNotas();
    const criada = await req('/api/transferencias', {
      notas: [falta],
      tipoFrete: 'Tabela',
      agendadaPara: hojeEmBrasilia(),
    });
    const id = criada.corpo.id as number;
    const form = new FormData();
    form.set('entregueEm', hojeEmBrasilia());
    form.set('recebedor', 'Juliana Pires');
    form.append(
      'canhoto',
      new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], 'c.pdf', {
        type: 'application/pdf',
      }),
    );
    const entrega = await amb.requisitar(`/api/transferencias/${id}/entrega`, {
      method: 'POST',
      body: form,
    });
    expect(entrega.status).toBe(200);
    const previa = await req(`/api/emails/transferencia/${id}/previa?evento=entrega`);
    const comprovantes = previa.corpo.comprovantes as { id: number }[];
    expect(comprovantes).toHaveLength(1);
    const email = await req('/api/emails/transferencia', {
      transferenciaId: id,
      evento: 'entrega',
      para: ['a@exemplo.com.br'],
      copia: [],
      partes: [{ anexos: [{ comprovanteId: comprovantes[0].id }] }],
    });
    expect(email.status).toBe(201);
    const [parte] = email.corpo.emails as { id: number }[];
    expect((await enviarAnexos(parte.id)).corpo).toMatchObject({ situacao: 'enviado' });
  });
});

describe('permissões do e-mail da transferência', () => {
  it('recusa sem a permissão do evento e de quem não fez a ação', async () => {
    const [falta] = await lancarNotas();
    const criada = await req('/api/transferencias', {
      notas: [falta],
      tipoFrete: 'Tabela',
      agendadaPara: hojeEmBrasilia(),
    });
    const id = criada.corpo.id as number;
    const pedido = {
      transferenciaId: id,
      evento: 'transferencia',
      para: ['a@exemplo.com.br'],
      copia: [],
      partes: [{ anexos: [] }],
    };
    await req('/api/cargos', { nome: 'Entrega', permissoes: ['registrarEntrega'] });
    await req('/api/cargos', { nome: 'Transf', permissoes: ['gerenciarTransferencias'] });
    await req('/api/usuarios', { email: 'entrega@exemplo.com', cargoId: 2 });
    await req('/api/usuarios', { email: 'outro@exemplo.com', cargoId: 3 });

    amb.cookies.clear();
    await req('/api/auth/simulado', { email: 'entrega@exemplo.com' });
    expect((await req('/api/emails/transferencia', pedido)).status).toBe(403);

    amb.cookies.clear();
    await req('/api/auth/simulado', { email: 'outro@exemplo.com' });
    const r = await req('/api/emails/transferencia', pedido);
    expect(r.status).toBe(403);
    expect(r.corpo.erro).toMatch(/Só quem fez/);
  });
});

describe('e-mails de venda e reabertura (simulado)', () => {
  it('envia o e-mail da venda e o da reabertura', async () => {
    await prepararCadastros();
    const [, avaria] = await lancarNotas();
    const venda = await req('/api/movimentacoes/venda', {
      notas: [avaria],
      motivo: 'Autorizada pelo fornecedor',
      valorCentavos: 1450000,
      data: hojeEmBrasilia(),
      numeroDocumento: 'NF 58.112',
    });
    expect(venda.status).toBe(200);
    const email = await req('/api/emails/venda', { vendaId: venda.corpo.venda });
    expect(email.corpo).toMatchObject({ situacao: 'enviado', modo: 'simulado' });
    const assunto = await amb.db
      .prepare(`select assunto, destinatarios_reais from emails where tipo = 'venda'`)
      .first<{ assunto: string; destinatarios_reais: string }>();
    expect(assunto!.assunto).toMatch(/Venda · .+ · 1 nota · R\$/);
    expect(JSON.parse(assunto!.destinatarios_reais)).toEqual(['logistica@transben.com.br']);
    expect((await req('/api/emails/venda', { vendaId: venda.corpo.venda })).status).toBe(409);

    const reaberta = await req('/api/movimentacoes/reabertura', {
      notas: [avaria],
      motivo: 'Nota baixada por engano',
    });
    expect(reaberta.status).toBe(200);
    const emailRe = await req('/api/emails/reabertura', { notas: [avaria] });
    expect(emailRe.corpo).toMatchObject({ situacao: 'enviado' });
    expect((await req('/api/emails/reabertura', { notas: [avaria] })).status).toBe(409);
  });

  it('não envia reabertura de nota que não foi reaberta', async () => {
    const [falta] = await lancarNotas();
    expect((await req('/api/emails/reabertura', { notas: [falta] })).status).toBe(409);
  });
});

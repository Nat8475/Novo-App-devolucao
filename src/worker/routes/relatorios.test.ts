import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarDb } from '../db/cliente';
import { alertasEnvios, emails, fornecedores, relatorios } from '../db/schema';
import { apagarPdfsVencidos, enviarRelatoriosAgendados } from '../services/relatorios';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const CHAVE_AVARIA = '42260979379491002399550010030000021100000020';

type Corpo = Record<string, unknown> & { erro?: string };

async function req<T = Corpo>(metodo: string, caminho: string, json?: object) {
  const r = await amb.requisitar(caminho, { method: metodo, json });
  const tipo = r.headers.get('content-type') ?? '';
  const corpo = (tipo.includes('json') ? await r.json() : null) as T;
  return { status: r.status, corpo, resposta: r };
}

async function entrar(email: string) {
  amb.cookies.clear();
  await req('POST', '/api/auth/simulado', { email, nome: email.split('@')[0] });
}

async function lancarExemplos() {
  await req('POST', '/api/leitura/chave', { chave: CHAVE_FALTA });
  await req('POST', '/api/leitura/chave', { chave: CHAVE_AVARIA });
  await req('POST', '/api/lancamentos', {
    notas: [{ chave: CHAVE_FALTA }, { chave: CHAVE_AVARIA, pallets: 2 }],
  });
}

const hoje = () => new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);

type Gerado = { relatorio: { id: number; situacao: string }; reaproveitado: boolean };

beforeEach(async () => {
  // Sem Browser Rendering: o ambiente de testes gera o PDF de simulação.
  amb = await criarAmbienteTeste({ AMBIENTE: 'testes', BROWSER: undefined });
  await entrar('admin@exemplo.com.br');
});

afterEach(() => amb.encerrar());

describe('relatórios em PDF', () => {
  it('gera, reaproveita o pronto, baixa e lista', async () => {
    await lancarExemplos();
    const pedido = { tipo: 'diario', inicio: hoje(), fim: hoje() };
    expect((await req('POST', '/api/relatorios/existente', pedido)).corpo.relatorio).toBe(null);

    const g = await req<Gerado>('POST', '/api/relatorios', pedido);
    expect(g.status).toBe(200);
    expect(g.corpo).toMatchObject({ relatorio: { situacao: 'pronto' }, reaproveitado: false });

    const outra = await req<Gerado>('POST', '/api/relatorios', pedido);
    expect(outra.corpo).toMatchObject({
      reaproveitado: true,
      relatorio: { id: g.corpo.relatorio.id },
    });
    const forcado = await req<Gerado>('POST', '/api/relatorios', { ...pedido, forcar: true });
    expect(forcado.corpo.relatorio.id).not.toBe(g.corpo.relatorio.id);

    const pdf = await amb.requisitar(`/api/relatorios/${g.corpo.relatorio.id}/pdf`);
    expect(pdf.headers.get('content-type')).toBe('application/pdf');
    const texto = new TextDecoder('latin1').decode(await pdf.arrayBuffer());
    expect(texto.startsWith('%PDF-')).toBe(true);
    expect(texto).toContain('Lançadas: 2');

    const lista = await req<{ gerados: { titulo: string }[]; modo: string }>(
      'GET',
      '/api/relatorios',
    );
    expect(lista.corpo.modo).toBe('simulado');
    expect(lista.corpo.gerados).toHaveLength(2);
    expect(lista.corpo.gerados[0].titulo).toMatch(/^Diário · /);
  });

  it('todos os tipos geram e o Excel sai em planilha', async () => {
    await lancarExemplos();
    const periodo = { inicio: hoje(), fim: hoje() };
    for (const tipo of ['semanal', 'mensal', 'fornecedor', 'tipo-nota', 'tipo-frete', 'faltas']) {
      const r = await req<Gerado>('POST', '/api/relatorios', { tipo, ...periodo });
      expect(r.status, tipo).toBe(200);
    }
    expect((await req('POST', '/api/relatorios', { tipo: 'pendentes' })).status).toBe(200);
    const excel = await amb.requisitar('/api/relatorios/excel', {
      method: 'POST',
      json: { tipo: 'mensal', ...periodo },
    });
    expect(excel.headers.get('content-type')).toContain('spreadsheetml');
  });

  it('pedido sem período é recusado', async () => {
    const r = await req('POST', '/api/relatorios', { tipo: 'mensal' });
    expect(r.status).toBe(400);
    expect(r.corpo.erro).toBe('Escolha o período do relatório.');
  });

  it('a limpeza apaga o PDF vencido e a linha fica', async () => {
    await lancarExemplos();
    const g = await req<Gerado>('POST', '/api/relatorios', { tipo: 'pendentes' });
    const db = criarDb(amb.env.DB);
    const { apagados } = await apagarPdfsVencidos(db, amb.env, Date.now() + 91 * 86_400_000);
    expect(apagados).toBe(1);
    const linha = await db
      .select()
      .from(relatorios)
      .where(eq(relatorios.id, g.corpo.relatorio.id))
      .get();
    expect(linha?.arquivoApagadoEm).not.toBe(null);
    expect((await req('GET', `/api/relatorios/${g.corpo.relatorio.id}/pdf`)).status).toBe(410);
  });
});

describe('agendados', () => {
  it('saem uma vez por período, com o PDF por e-mail', async () => {
    const config = (
      await req<{ valor: Record<string, unknown> }>('GET', '/api/configuracoes/relatorios')
    ).corpo.valor;
    const salvo = await req('PUT', '/api/configuracoes/relatorios', {
      ...config,
      agendamentos: {
        diario: { ligado: true, horario: '00:00', destinatarios: ['gestao@exemplo.com'] },
      },
    });
    expect(salvo.status).toBe(200);
    const db = criarDb(amb.env.DB);
    // Meio-dia: os 5 minutos seguintes não passam para outro dia.
    const agora = Date.parse(`${hoje()}T12:00:00-03:00`);
    expect(await enviarRelatoriosAgendados(db, amb.env, agora)).toEqual({ enviados: 1, falhas: 0 });
    expect(await enviarRelatoriosAgendados(db, amb.env, agora + 300_000)).toEqual({
      enviados: 0,
      falhas: 0,
    });
    const envio = await db.select().from(alertasEnvios).get();
    expect(envio).toMatchObject({ tipo: 'relatorio-diario', situacao: 'enviado' });
    const email = await db.select().from(emails).where(eq(emails.id, envio!.emailId!)).get();
    expect(email).toMatchObject({ tipo: 'relatorio', modo: 'simulado' });
    const r = await db
      .select()
      .from(relatorios)
      .where(eq(relatorios.id, envio!.relatorioId!))
      .get();
    expect(r).toMatchObject({ origem: 'agendado', criadoPor: null, situacao: 'pronto' });
  });

  it('qualquer tipo agenda, com cargo nos destinatários e o modelo do e-mail', async () => {
    const salvo = await req('PUT', '/api/configuracoes/relatorios', {
      agendamentos: {
        faltas: {
          ligado: true,
          frequencia: 'diario',
          horario: '00:00',
          destinatarios: [{ tipo: 'cargo', id: 1 }],
          modelo: { assunto: 'Faltas: {relatorio}', abertura: 'Faltas de {data}.' },
        },
      },
    });
    expect(salvo.status).toBe(200);
    const db = criarDb(amb.env.DB);
    expect(await enviarRelatoriosAgendados(db, amb.env, Date.now())).toEqual({
      enviados: 1,
      falhas: 0,
    });
    const envio = await db.select().from(alertasEnvios).get();
    expect(envio).toMatchObject({ tipo: 'relatorio-faltas', situacao: 'enviado' });
    const email = await db.select().from(emails).where(eq(emails.id, envio!.emailId!)).get();
    // Ambiente de testes: o assunto leva [TESTE], como nos alertas.
    expect(email?.assunto).toMatch(/^\[TESTE\] Faltas: Faltas · /);
    expect(email?.destinatariosReais).toEqual(['admin@exemplo.com.br']);
  });

  it('"não enviar quando vazio": registra "Nada a avisar" sem gerar nem enviar', async () => {
    const salvo = await req('PUT', '/api/configuracoes/relatorios', {
      agendamentos: {
        pendentes: {
          ligado: true,
          frequencia: 'diario',
          horario: '00:00',
          enviarVazio: false,
          destinatarios: ['gestao@exemplo.com'],
        },
      },
    });
    expect(salvo.status).toBe(200);
    const db = criarDb(amb.env.DB);
    expect(await enviarRelatoriosAgendados(db, amb.env, Date.now())).toEqual({
      enviados: 0,
      falhas: 0,
    });
    expect(await db.select().from(alertasEnvios).get()).toMatchObject({
      tipo: 'relatorio-pendentes',
      situacao: 'vazio',
      quantidade: 0,
      relatorioId: null,
      emailId: null,
    });
    expect(await db.select().from(relatorios).all()).toEqual([]);
    expect(await db.select().from(emails).all()).toEqual([]);
  });

  it('aplica o filtro de fornecedor e filial da configuração', async () => {
    await lancarExemplos();
    const db = criarDb(amb.env.DB);
    const filtrar = (filtro: object) =>
      req('PUT', '/api/configuracoes/relatorios', {
        agendamentos: {
          pendentes: {
            ligado: true,
            frequencia: 'diario',
            horario: '00:00',
            enviarVazio: false,
            destinatarios: ['gestao@exemplo.com'],
            ...filtro,
          },
        },
      });
    // Filtro por um fornecedor sem notas: vazio.
    expect((await filtrar({ fornecedorId: 999 })).status).toBe(200);
    await enviarRelatoriosAgendados(db, amb.env, Date.now());
    expect(await db.select().from(alertasEnvios).get()).toMatchObject({ situacao: 'vazio' });

    // Pela raiz do CNPJ do fornecedor das notas: sai, e o PDF guarda o filtro.
    await db.delete(alertasEnvios);
    const { raizCnpj } = (await db.select().from(fornecedores).get())!;
    expect((await filtrar({ raizCnpj })).status).toBe(200);
    expect(await enviarRelatoriosAgendados(db, amb.env, Date.now())).toEqual({
      enviados: 1,
      falhas: 0,
    });
    const envio = await db.select().from(alertasEnvios).get();
    const r = await db
      .select()
      .from(relatorios)
      .where(eq(relatorios.id, envio!.relatorioId!))
      .get();
    expect(r?.filtros).toMatchObject({ raizCnpj, fornecedorId: null });
  });
});

describe('enviar por e-mail', () => {
  const pedido = { tipo: 'pendentes' };
  const destinatarios = [{ tipo: 'avulso', email: 'diretoria@exemplo.com' }];

  it('envia agora, com o PDF e na auditoria', async () => {
    const r = await req<{ emailId: number }>('POST', '/api/relatorios/enviar', {
      pedido,
      destinatarios,
    });
    expect(r.status).toBe(200);
    const db = criarDb(amb.env.DB);
    const email = await db.select().from(emails).where(eq(emails.id, r.corpo.emailId)).get();
    expect(email).toMatchObject({ tipo: 'relatorio', situacao: 'enviado' });
    expect(email?.destinatariosReais).toEqual(['diretoria@exemplo.com']);
    const auditoria = await req<{ registros: { acao: string }[] }>('GET', '/api/auditoria');
    expect(auditoria.corpo.registros.some((x) => x.acao === 'relatorio.enviado')).toBe(true);
  });

  it('agendar não gera o PDF; o cron gera na hora marcada, com o retrato daquele momento', async () => {
    const quando = Date.now() + 3_600_000;
    const r = await req<{ emailId: null; agendadoPara: number }>('POST', '/api/relatorios/enviar', {
      pedido,
      destinatarios,
      agendadoPara: quando,
    });
    expect(r.status).toBe(200);
    expect(r.corpo).toMatchObject({ emailId: null, agendadoPara: quando });
    const db = criarDb(amb.env.DB);
    expect(await db.select().from(relatorios).all()).toEqual([]);
    expect(await db.select().from(emails).all()).toEqual([]);
    // Aparece na aba "Agendados" do histórico de e-mails até sair.
    const historico = await req<{
      contadores: { agendados: number };
      relatoriosAgendados: { agendadoPara: number; relatorio: string; destinatarios: number }[];
    }>('GET', '/api/emails?aba=agendados');
    expect(historico.corpo.contadores.agendados).toBe(1);
    expect(historico.corpo.relatoriosAgendados).toEqual([
      expect.objectContaining({ agendadoPara: quando, destinatarios: 1 }),
    ]);
    expect(await db.select().from(alertasEnvios).get()).toMatchObject({
      tipo: 'relatorio-pendentes',
      situacao: 'agendado',
    });
    // A tela não mostra o agendado como "último envio".
    const tela = await req<{ envios: unknown[] }>('GET', '/api/alertas');
    expect(tela.corpo.envios).toEqual([]);

    // Antes da hora, nada; nota lançada depois de agendar entra no retrato.
    expect(await enviarRelatoriosAgendados(db, amb.env, quando - 60_000)).toEqual({
      enviados: 0,
      falhas: 0,
    });
    await lancarExemplos();
    expect(await enviarRelatoriosAgendados(db, amb.env, quando + 1)).toEqual({
      enviados: 1,
      falhas: 0,
    });
    expect(await enviarRelatoriosAgendados(db, amb.env, quando + 300_000)).toEqual({
      enviados: 0,
      falhas: 0,
    });
    const envio = await db.select().from(alertasEnvios).get();
    expect(envio).toMatchObject({ situacao: 'enviado', erro: null });
    const r2 = await db
      .select()
      .from(relatorios)
      .where(eq(relatorios.id, envio!.relatorioId!))
      .get();
    expect(r2).toMatchObject({ situacao: 'pronto', criadoPor: 1 });
    expect(r2!.criadoEm.getTime()).toBe(quando + 1);
    const email = await db.select().from(emails).where(eq(emails.id, envio!.emailId!)).get();
    expect(email).toMatchObject({ tipo: 'relatorio', situacao: 'enviado' });
    expect(email?.destinatariosReais).toEqual(['diretoria@exemplo.com']);
    // E-mail no desenho dos alertas, com os números do momento do envio (2 notas pendentes).
    const html = await (await amb.env.ARQUIVOS.get(`emails/${email!.id}/corpo.html`))!.text();
    expect(html).toContain('Relatório pendentes');
    expect(html).toMatch(/>2<\/div><div[^>]*>Pendentes</);
  });

  it('cancela o relatório agendado: só quem agendou ou o administrador', async () => {
    await req('POST', '/api/relatorios/enviar', {
      pedido,
      destinatarios,
      agendadoPara: Date.now() + 3_600_000,
    });
    const db = criarDb(amb.env.DB);
    const { id } = (await db.select().from(alertasEnvios).get())!;
    await req('POST', '/api/cargos', { nome: 'Leitura', permissoes: ['consultar'] });
    await req('POST', '/api/usuarios', { email: 'ana@exemplo.com', cargoId: 2 });
    await entrar('ana@exemplo.com');
    expect((await req('DELETE', `/api/emails/relatorios/${id}`)).status).toBe(403);

    await entrar('admin@exemplo.com.br');
    expect((await req('DELETE', `/api/emails/relatorios/${id}`)).status).toBe(200);
    expect(await db.select().from(alertasEnvios).all()).toEqual([]);
    expect((await req('DELETE', `/api/emails/relatorios/${id}`)).status).toBe(409);
    const auditoria = await req<{ registros: { acao: string }[] }>('GET', '/api/auditoria');
    expect(
      auditoria.corpo.registros.some((x) => x.acao === 'relatorio.agendamento-cancelado'),
    ).toBe(true);
  });

  it('recusa data passada e destinatário de fornecedor', async () => {
    const passada = await req('POST', '/api/relatorios/enviar', {
      pedido,
      destinatarios,
      agendadoPara: Date.now() - 3_600_000,
    });
    expect(passada.status).toBe(422);
    expect(passada.corpo.erro).toBe('Escolha uma data e hora futuras para o envio.');
    const filial = await req('POST', '/api/relatorios/enviar', {
      pedido,
      destinatarios: [{ tipo: 'filial' }],
    });
    expect(filial.status).toBe(400);
  });

  it('"Consultar" só vê e baixa: gerar e enviar exigem "Gerar e enviar relatórios"', async () => {
    await req('POST', '/api/cargos', { nome: 'Leitura', permissoes: ['consultar'] });
    await req('POST', '/api/usuarios', { email: 'ana@exemplo.com', cargoId: 2 });
    await entrar('ana@exemplo.com');
    const tela = await req<{ podeGerar: boolean; destinatarios: { usuarios: unknown[] } }>(
      'GET',
      '/api/relatorios',
    );
    expect(tela.status).toBe(200);
    expect(tela.corpo.podeGerar).toBe(false);
    expect(tela.corpo.destinatarios.usuarios).toEqual([]);
    expect((await req('POST', '/api/relatorios', pedido)).status).toBe(403);
    expect((await req('POST', '/api/relatorios/enviar', { pedido, destinatarios })).status).toBe(
      403,
    );
  });
});

describe('integração PDFShift', () => {
  it('guarda a chave cifrada e mostra só os 4 últimos', async () => {
    const put = await req('PUT', '/api/relatorios/integracao/pdfshift', {
      apiKey: 'sk_123456789abcd',
    });
    expect(put.corpo).toEqual({ ultimos4: 'abcd' });
    const estado = await req<{ reserva: { chave: { ultimos4: string } } }>(
      'GET',
      '/api/relatorios/integracao',
    );
    expect(estado.corpo.reserva.chave.ultimos4).toBe('abcd');
    expect(JSON.stringify(estado.corpo)).not.toContain('sk_123');
    const teste = await req('POST', '/api/relatorios/integracao/testar');
    expect(teste.corpo.ok).toBe(true);
    expect((await req('DELETE', '/api/relatorios/integracao/pdfshift')).status).toBe(200);
  });
});

describe('exportação', () => {
  it('CSV, Excel e PDF com os campos escolhidos, registrada na auditoria', async () => {
    await lancarExemplos();
    const pedido = {
      filtros: { tipo: 'avaria' },
      campos: ['nfd', 'razaoSocial', 'valor', 'pallets'],
      linhaPor: 'nota',
    };
    const csv = await amb.requisitar('/api/relatorios/exportar', {
      method: 'POST',
      json: { ...pedido, formato: 'csv' },
    });
    expect(csv.headers.get('content-disposition')).toContain('.csv');
    const texto = await csv.text();
    expect(texto.split('\r\n')[0]).toBe('NFD;Razão social;Valor;Pallets');
    expect(texto.split('\r\n')).toHaveLength(3);

    const xlsx = await amb.requisitar('/api/relatorios/exportar', {
      method: 'POST',
      json: { ...pedido, formato: 'xlsx' },
    });
    expect(new Uint8Array(await xlsx.arrayBuffer()).slice(0, 2)).toEqual(new Uint8Array([80, 75]));

    const pdf = await req<{ colunas: unknown[]; linhas: unknown[][] }>(
      'POST',
      '/api/relatorios/exportar',
      {
        ...pedido,
        formato: 'pdf',
      },
    );
    expect(pdf.corpo.linhas).toHaveLength(1);

    const auditoria = await req<{ registros: { acao: string }[] }>(
      'GET',
      '/api/auditoria?tipo=exportacoes',
    );
    expect(auditoria.corpo.registros?.filter((r) => r.acao === 'dados.exportou')).toHaveLength(3);
  });

  it('campos de item só na linha por item', async () => {
    const r = await req('POST', '/api/relatorios/exportar', {
      campos: ['nfd', 'itemDescricao'],
      linhaPor: 'nota',
      formato: 'csv',
    });
    expect(r.status).toBe(400);
  });

  it('seleções salvas: publicar exige "Publicar visões"', async () => {
    await req('POST', '/api/cargos', { nome: 'Fretes', permissoes: ['consultar', 'exportar'] });
    await req('POST', '/api/usuarios', { email: 'rui@exemplo.com', cargoId: 2 });
    const publica = await req<{ id: number }>('POST', '/api/relatorios/selecoes', {
      nome: 'Fretes – setor de fretes',
      campos: ['nfd', 'frete', 'valorFrete'],
      alcance: 'todos',
    });
    expect(publica.status).toBe(201);

    await entrar('rui@exemplo.com');
    const negada = await req('POST', '/api/relatorios/selecoes', {
      nome: 'Minha',
      campos: ['nfd'],
      alcance: 'todos',
    });
    expect(negada.status).toBe(403);
    const minha = await req('POST', '/api/relatorios/selecoes', { nome: 'Minha', campos: ['nfd'] });
    expect(minha.status).toBe(201);
    const lista = await req<{ selecoes: { nome: string; minha: boolean }[] }>(
      'GET',
      '/api/relatorios/exportacao',
    );
    expect(lista.corpo.selecoes.map((s) => [s.nome, s.minha])).toEqual([
      ['Fretes – setor de fretes', false],
      ['Minha', true],
    ]);
    expect((await req('DELETE', `/api/relatorios/selecoes/${publica.corpo.id}`)).status).toBe(404);
  });
});

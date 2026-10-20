import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarDb } from '../db/cliente';
import { limparMemoriaDeErros } from '../erros';
import { criarAmbienteTeste } from '../testes/ambiente';
import { clienteMeuDanfeSimulado, type ClienteMeuDanfe } from './meu-danfe';
import { executarTarefasAgendadas, tarefasDoMomento } from './tarefas-agendadas';
import { apagarArquivosNaoLancados } from './tarefas-arquivos-nao-lancados';
import { apagarAcessosVencidos } from './tarefas-retencao-acessos';
import { apagarFotosVencidas } from './tarefas-retencao-fotos';
import {
  apagarXmlsNaoLancados,
  apagarXmlsVencidos,
  MENSAGEM_XML_APAGADO,
} from './tarefas-retencao-xmls';
import { buscarXmlsNotasManuais } from './tarefas-xml-notas-manuais';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const CHAVE_AVARIA = '42260979379491002399550010030000021100000020';
const DIA = 86_400_000;
const semEspera = () => Promise.resolve();

type Corpo = Record<string, unknown> & { erro?: string };

async function post(caminho: string, json: object) {
  const r = await amb.requisitar(caminho, { method: 'POST', json });
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

async function enviarFoto() {
  const form = new FormData();
  form.set('categoria', 'foto');
  form.set('arquivo', new File([new Uint8Array(1000).fill(7)], 'foto.jpg', { type: 'image/jpeg' }));
  const r = await amb.requisitar('/api/arquivos', { method: 'POST', body: form });
  return ((await r.json()) as { id: number }).id;
}

async function chaveR2(id: number) {
  return (await amb.db
    .prepare('select chave_r2 from arquivos where id = ?')
    .bind(id)
    .first<string>('chave_r2'))!;
}

async function auditoria(acao: string) {
  const { results } = await amb.db
    .prepare('select usuario_nome, depois from auditoria where acao = ?')
    .bind(acao)
    .all<{ usuario_nome: string; depois: string }>();
  return results.map((r) => ({ ...r, depois: JSON.parse(r.depois) as Record<string, unknown> }));
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await post('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
});

afterEach(() => amb.encerrar());

describe('retenção das fotos', () => {
  it('apaga as fotos das notas que saíram há mais que o prazo', async () => {
    const [foto1, foto2, foto3] = [await enviarFoto(), await enviarFoto(), await enviarFoto()];
    await post('/api/leitura/chave', { chave: CHAVE_FALTA });
    await post('/api/leitura/chave', { chave: CHAVE_AVARIA });
    const { corpo } = await post('/api/lancamentos', {
      notas: [
        { chave: CHAVE_FALTA, fotos: [foto1] },
        { chave: CHAVE_AVARIA, fotos: [foto2, foto3] },
      ],
    });
    const [falta, avaria] = corpo.notas as { id: number }[];
    const caminho = await chaveR2(foto2);

    // A avaria foi devolvida há 13 meses; a falta continua no depósito (pendente, também antiga).
    const antigo = Date.now() - 400 * DIA;
    await amb.db
      .prepare("update notas set status = 'devolvido', atualizado_em = ? where id = ?")
      .bind(antigo, avaria.id)
      .run();
    await amb.db
      .prepare("update notas set status = 'pendente', atualizado_em = ? where id = ?")
      .bind(antigo, falta.id)
      .run();

    const previa = await amb.requisitar('/api/retencao/previa');
    expect(await previa.json()).toMatchObject({ fotos: 2, bytes: 2000 });

    const db = criarDb(amb.db);
    expect(await apagarFotosVencidas(db, amb.env)).toEqual({ apagadas: 2, bytes: 2000 });
    expect(await amb.env.ARQUIVOS.get(caminho)).toBeNull();
    const { results } = await amb.db.prepare('select id from arquivos order by id').all();
    expect(results).toEqual([{ id: foto1 }]);
    expect(await auditoria('retencao.fotos-apagadas')).toEqual([
      {
        usuario_nome: 'Tarefa agendada',
        depois: expect.objectContaining({ fotos: 2, notas: { [avaria.id]: 2 } }),
      },
    ]);
    expect(await apagarFotosVencidas(db, amb.env)).toEqual({ apagadas: 0, bytes: 0 });
  });

  it('respeita o prazo configurado', async () => {
    const foto = await enviarFoto();
    await post('/api/leitura/chave', { chave: CHAVE_AVARIA });
    const { corpo } = await post('/api/lancamentos', {
      notas: [{ chave: CHAVE_AVARIA, fotos: [foto] }],
    });
    const [nota] = corpo.notas as { id: number }[];
    await amb.db
      .prepare("update notas set status = 'venda', atualizado_em = ? where id = ?")
      .bind(Date.now() - 40 * DIA, nota.id)
      .run();

    const db = criarDb(amb.db);
    expect((await apagarFotosVencidas(db, amb.env)).apagadas).toBe(0);

    const salvar = await amb.requisitar('/api/configuracoes/retencao', {
      method: 'PUT',
      json: { fotos: { quantidade: 30, unidade: 'dias' } },
    });
    expect(salvar.status).toBe(200);
    expect((await apagarFotosVencidas(db, amb.env)).apagadas).toBe(1);
  });

  it('não salva prazo abaixo do mínimo legal', async () => {
    const r = await amb.requisitar('/api/configuracoes/retencao', {
      method: 'PUT',
      json: { xmls: { quantidade: 2, unidade: 'anos' } },
    });
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ erro: 'XMLs das notas: o mínimo legal é 5 anos.' });
  });
});

describe('retenção dos XMLs', () => {
  async function xmlsGuardados() {
    const { results } = await amb.db.prepare('select chave from xmls_notas order by chave').all();
    return results.map((r) => r.chave);
  }

  it('apaga o XML das notas que saíram há mais que o prazo, nunca das que ficaram', async () => {
    await post('/api/leitura/chave', { chave: CHAVE_FALTA });
    await post('/api/leitura/chave', { chave: CHAVE_AVARIA });
    const { corpo } = await post('/api/lancamentos', {
      notas: [{ chave: CHAVE_FALTA }, { chave: CHAVE_AVARIA }],
    });
    const [falta, avaria] = corpo.notas as { id: number }[];
    expect(await xmlsGuardados()).toEqual([CHAVE_FALTA, CHAVE_AVARIA]);

    // Seis anos: a avaria foi devolvida; a falta está arquivada (não saiu) e o XML fica.
    const antigo = Date.now() - 6 * 366 * DIA;
    await amb.db
      .prepare("update notas set status = 'devolvido', atualizado_em = ? where id = ?")
      .bind(antigo, avaria.id)
      .run();
    await amb.db
      .prepare("update notas set status = 'arquivada', atualizado_em = ? where id = ?")
      .bind(antigo, falta.id)
      .run();

    const previa = await amb.requisitar('/api/retencao/previa');
    expect(await previa.json()).toMatchObject({ xmls: { quantidade: 1 } });

    const db = criarDb(amb.db);
    expect(await apagarXmlsVencidos(db)).toEqual({ apagados: 1 });
    expect(await xmlsGuardados()).toEqual([CHAVE_FALTA]);
    expect(await auditoria('retencao.xmls-apagados')).toEqual([
      {
        usuario_nome: 'Tarefa agendada',
        depois: expect.objectContaining({ xmls: 1, notas: [avaria.id] }),
      },
    ]);
    expect(await apagarXmlsVencidos(db)).toEqual({ apagados: 0 });

    // A nota continua; o XML some da tela e quem tenta baixar entende o porquê.
    const detalhe = await amb.requisitar(`/api/notas/${avaria.id}`);
    expect(await detalhe.json()).toMatchObject({ temXml: false });
    const baixar = await amb.requisitar(`/api/notas/${avaria.id}/xml`);
    expect(baixar.status).toBe(404);
    expect(await baixar.json()).toEqual({ erro: MENSAGEM_XML_APAGADO });
  });

  it('respeita o prazo configurado (mínimo fiscal de 5 anos)', async () => {
    await post('/api/leitura/chave', { chave: CHAVE_AVARIA });
    const { corpo } = await post('/api/lancamentos', { notas: [{ chave: CHAVE_AVARIA }] });
    const [nota] = corpo.notas as { id: number }[];
    await amb.db
      .prepare("update notas set status = 'venda', atualizado_em = ? where id = ?")
      .bind(Date.now() - 4 * 366 * DIA, nota.id)
      .run();
    const db = criarDb(amb.db);
    expect(await apagarXmlsVencidos(db)).toEqual({ apagados: 0 });
    expect(await apagarXmlsVencidos(db, Date.now() + 2 * 366 * DIA)).toEqual({ apagados: 1 });
  });

  it('nota manual com o XML vencido não busca o XML de novo', async () => {
    const fornecedorId = (
      await post('/api/fornecedores', { cnpj: '11.222.333/0001-81', razaoSocial: 'Fornecedor' })
    ).corpo.id;
    const { corpo } = await post('/api/lancamentos/manual', {
      chave: CHAVE_FALTA,
      numero: 3000001,
      serie: 1,
      emissao: '2026-09-16',
      tipo: 'falta',
      fornecedorId,
      nfOrigem: 1001,
      valorTotal: 3000,
      pesoBruto: 165.6,
      volumes: 10,
    });
    const id = (corpo.notas as { id: number }[])[0].id;
    await amb.db
      .prepare("update notas set status = 'devolvido', atualizado_em = ? where id = ?")
      .bind(Date.now() - 6 * 366 * DIA, id)
      .run();

    const r = await amb.requisitar(`/api/notas/${id}/xml-encontrado`);
    expect(await r.json()).toEqual({ situacao: 'nao-se-aplica', mensagem: MENSAGEM_XML_APAGADO });
    expect(await xmlsGuardados()).toEqual([]);
    const completar = await post(`/api/notas/${id}/completar`, { campos: ['valor'] });
    expect(completar).toEqual({ status: 409, corpo: { erro: MENSAGEM_XML_APAGADO } });
  });
});

describe('retenção dos registros de acesso', () => {
  const MES = 30.5 * DIA;

  async function usuarioId() {
    return (await amb.db.prepare('select id from usuarios limit 1').first<number>('id'))!;
  }

  async function auditar(acao: string, quando: number) {
    await amb.db
      .prepare('insert into auditoria (ocorrido_em, usuario_email, acao) values (?, ?, ?)')
      .bind(quando, 'admin@exemplo.com.br', acao)
      .run();
  }

  async function sessao(token: string, ultimoUso: number, expira: number) {
    await amb.db
      .prepare(
        'insert into sessoes (token_hash, usuario_id, criada_em, ultimo_uso_em, expira_em) values (?, ?, ?, ?, ?)',
      )
      .bind(token, await usuarioId(), ultimoUso, ultimoUso, expira)
      .run();
  }

  async function acoes() {
    const { results } = await amb.db
      .prepare('select acao, ocorrido_em from auditoria order by id')
      .all<{ acao: string; ocorrido_em: number }>();
    return results;
  }

  it('apaga só entradas, saídas, acessos negados e sessões vencidas além do prazo', async () => {
    const antigo = Date.now() - 13 * MES;
    await auditar('acesso.entrada', antigo);
    await auditar('acesso.negado', antigo);
    await auditar('acesso.saida', Date.now() - 5 * MES);
    // Auditoria de negócio nunca sai, por mais antiga que seja.
    await auditar('lancamento.criado', antigo);
    await auditar('configuracao.alterada', antigo);
    await sessao('vencida-antiga', antigo, antigo + DIA);
    await sessao('vencida-recente', Date.now() - 2 * MES, Date.now() - 2 * MES + DIA);
    await sessao('valida', antigo, Date.now() + DIA);

    const previa = await amb.requisitar('/api/retencao/previa');
    expect(await previa.json()).toMatchObject({ acessos: { registros: 2, sessoes: 1 } });

    const db = criarDb(amb.db);
    expect(await apagarAcessosVencidos(db)).toEqual({ registros: 2, sessoes: 1 });
    const restantes = (await acoes()).map((a) => a.acao);
    expect(restantes).not.toContain('acesso.negado');
    expect(restantes.filter((a) => a === 'acesso.entrada')).toHaveLength(1); // o login de agora
    expect(restantes).toEqual(
      expect.arrayContaining([
        'acesso.saida',
        'lancamento.criado',
        'configuracao.alterada',
        'retencao.acessos-apagados',
      ]),
    );
    const { results: tokens } = await amb.db
      .prepare(
        "select token_hash from sessoes where token_hash in ('vencida-antiga', 'vencida-recente', 'valida') order by token_hash",
      )
      .all();
    expect(tokens.map((t) => t.token_hash)).toEqual(['valida', 'vencida-recente']);
    expect(await auditoria('retencao.acessos-apagados')).toEqual([
      {
        usuario_nome: 'Tarefa agendada',
        depois: expect.objectContaining({ registros: 2, sessoes: 1 }),
      },
    ]);
    expect(await apagarAcessosVencidos(db)).toEqual({ registros: 0, sessoes: 0 });
    expect(await auditoria('retencao.acessos-apagados')).toHaveLength(1);
  });

  it('não aceita prazo abaixo de 6 meses', async () => {
    const r = await amb.requisitar('/api/configuracoes/retencao', {
      method: 'PUT',
      json: { acessos: { quantidade: 5, unidade: 'meses' } },
    });
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ erro: 'Registros de acesso: o mínimo legal é 6 meses.' });
  });
});

describe('arquivos não lançados', () => {
  it('apaga os que ficaram sem nota depois do prazo', async () => {
    const foto = await enviarFoto();
    const caminho = await chaveR2(foto);
    const db = criarDb(amb.db);

    expect(await apagarArquivosNaoLancados(db, amb.env, Date.now() + 1 * DIA)).toMatchObject({
      apagados: 0,
    });
    expect(await apagarArquivosNaoLancados(db, amb.env, Date.now() + 3 * DIA)).toEqual({
      apagados: 1,
      bytes: 1000,
    });
    expect(await amb.env.ARQUIVOS.get(caminho)).toBeNull();
    expect((await amb.requisitar(`/api/arquivos/${foto}`)).status).toBe(404);
    expect(await auditoria('retencao.arquivos-nao-lancados-apagados')).toHaveLength(1);
  });

  it('não mexe nos arquivos já lançados', async () => {
    const foto = await enviarFoto();
    await post('/api/leitura/chave', { chave: CHAVE_AVARIA });
    await post('/api/lancamentos', { notas: [{ chave: CHAVE_AVARIA, fotos: [foto] }] });
    const db = criarDb(amb.db);
    expect((await apagarArquivosNaoLancados(db, amb.env, Date.now() + 10 * DIA)).apagados).toBe(0);
  });
});

describe('XML das notas manuais', () => {
  async function lancarManual(chave: string, numero: number) {
    const fornecedorId = (
      await post('/api/fornecedores', { cnpj: '11.222.333/0001-81', razaoSocial: 'Fornecedor' })
    ).corpo.id;
    const r = await post('/api/lancamentos/manual', {
      chave,
      numero,
      serie: 1,
      emissao: '2026-09-16',
      tipo: 'falta',
      fornecedorId,
      nfOrigem: 1001,
      valorTotal: 3000,
      pesoBruto: 165.6,
      volumes: 10,
    });
    expect(r.status).toBe(201);
    return (r.corpo.notas as { id: number }[])[0].id;
  }

  it('busca e guarda o XML, sem mudar os dados digitados', async () => {
    const id = await lancarManual(CHAVE_FALTA, 3000001);
    const db = criarDb(amb.db);
    const cliente = clienteMeuDanfeSimulado();

    expect(await buscarXmlsNotasManuais(db, amb.env, { cliente, esperar: semEspera })).toEqual({
      consultadas: 1,
      encontradas: 1,
    });
    expect(
      await amb.db
        .prepare('select origem from xmls_notas where chave = ?')
        .bind(CHAVE_FALTA)
        .first(),
    ).toEqual({ origem: 'meu-danfe' });
    const nota = await amb.db
      .prepare('select valor_centavos, xml_conferido_em from notas where id = ?')
      .bind(id)
      .first();
    expect(nota).toEqual({ valor_centavos: 300000, xml_conferido_em: null });
    // Quem abre a nota vê as diferenças com o XML já guardado.
    const r = await amb.requisitar(`/api/notas/${id}/xml-encontrado`);
    expect(await r.json()).toMatchObject({ situacao: 'encontrado' });

    // Com o XML guardado, a nota não é consultada de novo.
    expect(
      await buscarXmlsNotasManuais(db, amb.env, {
        cliente,
        esperar: semEspera,
        agora: Date.now() + 2 * DIA,
      }),
    ).toEqual({ consultadas: 0, encontradas: 0 });
  });

  it('tenta uma vez por dia e para quando o Meu DANFE está sem saldo', async () => {
    await lancarManual(CHAVE_FALTA, 3000001);
    const db = criarDb(amb.db);
    const semSaldo: ClienteMeuDanfe = {
      obterXml: vi.fn(async () => ({ tipo: 'falha' as const, falha: 'sem-saldo' as const })),
      buscarNaSefaz: vi.fn(async () => ({ tipo: 'falha' as const, falha: 'sem-saldo' as const })),
    };
    const opcoes = { cliente: semSaldo, esperar: semEspera };
    expect(await buscarXmlsNotasManuais(db, amb.env, opcoes)).toEqual({
      consultadas: 1,
      encontradas: 0,
    });
    // Na mesma madrugada, a chave já consultada fica para o dia seguinte.
    expect(
      await buscarXmlsNotasManuais(db, amb.env, { ...opcoes, agora: Date.now() + 3_600_000 }),
    ).toEqual({ consultadas: 0, encontradas: 0 });
    expect(
      await buscarXmlsNotasManuais(db, amb.env, { ...opcoes, agora: Date.now() + DIA }),
    ).toEqual({ consultadas: 1, encontradas: 0 });
    expect(
      await buscarXmlsNotasManuais(db, amb.env, { ...opcoes, agora: Date.now() + 9 * DIA }),
    ).toEqual({ consultadas: 1, encontradas: 0 });
    // Depois de 10 dias do lançamento (padrão), desiste; o usuário ainda pode completar pela nota.
    expect(
      await buscarXmlsNotasManuais(db, amb.env, { ...opcoes, agora: Date.now() + 11 * DIA }),
    ).toEqual({ consultadas: 0, encontradas: 0 });
  });

  it('não roda sem o Meu DANFE configurado', async () => {
    await lancarManual(CHAVE_FALTA, 3000001);
    expect(await buscarXmlsNotasManuais(criarDb(amb.db), amb.env)).toEqual({
      consultadas: 0,
      encontradas: 0,
    });
  });
});

describe('XMLs de notas não lançadas', () => {
  it('apagam depois de 2 dias; os das notas lançadas ficam', async () => {
    await post('/api/leitura/chave', { chave: CHAVE_FALTA });
    await post('/api/leitura/chave', { chave: CHAVE_AVARIA });
    await post('/api/lancamentos', { notas: [{ chave: CHAVE_AVARIA }] });
    const db = criarDb(amb.db);

    expect(await apagarXmlsNaoLancados(db, Date.now() + 1 * DIA)).toEqual({ apagados: 0 });
    const previa = await amb.requisitar('/api/retencao/previa');
    expect(await previa.json()).toMatchObject({ xmlsNaoLancados: { quantidade: 0 } });

    expect(await apagarXmlsNaoLancados(db, Date.now() + 3 * DIA)).toEqual({ apagados: 1 });
    const { results } = await amb.db.prepare('select chave from xmls_notas').all();
    expect(results.map((r) => r.chave)).toEqual([CHAVE_AVARIA]);
    expect(await auditoria('retencao.xmls-nao-lancados-apagados')).toEqual([
      { usuario_nome: 'Tarefa agendada', depois: { xmls: 1, dias: 2 } },
    ]);
  });

  it('respeita os dias configurados', async () => {
    await amb.requisitar('/api/configuracoes/retencao', {
      method: 'PUT',
      json: { xmlsNaoLancadosDias: 10 },
    });
    await post('/api/leitura/chave', { chave: CHAVE_FALTA });
    const db = criarDb(amb.db);
    expect(await apagarXmlsNaoLancados(db, Date.now() + 3 * DIA)).toEqual({ apagados: 0 });
    expect(await apagarXmlsNaoLancados(db, Date.now() + 11 * DIA)).toEqual({ apagados: 1 });
  });
});

describe('tarefas agendadas', () => {
  it('limpezas só às 3h de Brasília', () => {
    const nomes = (momento: number) => tarefasDoMomento(amb.env, momento).map((t) => t.nome);
    expect(nomes(Date.UTC(2026, 9, 13, 14, 5))).toEqual([
      'fila de e-mails',
      'fila de webhooks',
      'relatórios agendados',
      'alertas por tipo',
      'notificações',
    ]);
    expect(nomes(Date.UTC(2026, 9, 13, 6, 5))).toEqual([
      'fila de e-mails',
      'fila de webhooks',
      'relatórios agendados',
      'alertas por tipo',
      'notificações',
      'retenção das notificações',
      'retenção dos envios de alertas',
      'retenção dos webhooks',
      'lembrete à filial',
      'retenção das fotos',
      'retenção dos XMLs',
      'retenção dos registros de acesso',
      'arquivos não lançados',
      'XMLs não lançados',
      'retenção dos comprovantes',
      'retenção dos PDFs de relatório',
      'lixeira',
      'papel timbrado sem uso',
      'imagens da identidade sem uso',
      'XML das notas manuais',
    ]);
  });

  it('a falha de uma tarefa não impede as outras e vai para o registro de erros', async () => {
    limparMemoriaDeErros();
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    const executada = vi.fn(async () => null);
    const resultado = await executarTarefasAgendadas(amb.env, Date.now(), [
      { nome: 'quebra', executar: () => Promise.reject(new Error('R2 fora do ar')) },
      { nome: 'segue', executar: executada },
    ]);
    expect(resultado).toEqual({ quebra: 'falhou', segue: 'ok' });
    expect(executada).toHaveBeenCalled();
    expect(erro).toHaveBeenCalledWith(
      expect.stringContaining('"onde":"quebra"'),
      expect.anything(),
    );
    erro.mockRestore();
  });

  it('roda as tarefas da hora da limpeza sem erro', async () => {
    const momento = Date.UTC(2026, 9, 13, 6, 0);
    const resultado = await executarTarefasAgendadas(amb.env, momento);
    expect(Object.values(resultado).every((r) => r === 'ok')).toBe(true);
    expect(Object.keys(resultado)).toHaveLength(tarefasDoMomento(amb.env, momento).length);
  });
});

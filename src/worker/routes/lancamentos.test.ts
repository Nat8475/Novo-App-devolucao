import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { calcularDigitoChave } from '@/shared/nfe/chave-acesso';
import { inicioDoDia } from '../services/lancamento';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const CHAVE_AVARIA = '42260979379491002399550010030000021100000020';
const CHAVE_REJEICAO = '42260911222333000181550020000010011200000010';

const pastaFixtures = new URL('../../../test/fixtures/nfe/', import.meta.url);
const xmlFalta = readFileSync(new URL('nfd-falta.xml', pastaFixtures), 'utf8');

/** NF de venda do fornecedor da nota de falta, rejeitada pela Havan. */
const xmlRejeicao = `<?xml version="1.0"?><nfeProc xmlns="http://www.portalfiscal.inf.br/nfe">
  <NFe><infNFe Id="NFe${CHAVE_REJEICAO}"><ide><finNFe>1</finNFe><nNF>1001</nNF><serie>2</serie>
  <dhEmi>2026-09-10T10:00:00-03:00</dhEmi><natOp>VENDA</natOp></ide>
  <emit><CNPJ>11222333000181</CNPJ><xNome>FORNECEDOR TESTE FALTA LTDA</xNome><IE>999999991</IE>
  <enderEmit><xLgr>RUA DE TESTE</xLgr><nro>100</nro><xMun>BRUSQUE</xMun><UF>SC</UF></enderEmit></emit>
  <dest><CNPJ>79379491002399</CNPJ><xNome>HAVAN S.A.</xNome></dest>
  <det><prod><cProd>900001-2</cProd><xProd>PRODUTO TESTE A</xProd><qCom>1080</qCom>
  <uCom>PC</uCom><vProd>26244.00</vProd></prod></det>
  <total><ICMSTot><vNF>26244.00</vNF></ICMSTot></total>
  <transp><modFrete>0</modFrete><vol><qVol>36</qVol><esp>PACKS</esp></vol></transp>
  </infNFe></NFe></nfeProc>`;

type Corpo = Record<string, unknown> & { erro?: string };

async function requisitar(caminho: string, json?: object) {
  const r = await amb.requisitar(caminho, json ? { method: 'POST', json } : {});
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

const ler = (chave: string) => requisitar('/api/leitura/chave', { chave });
const enviarXml = (xml: string) => requisitar('/api/leitura/xml', { xml });
const lancar = (notas: object[]) => requisitar('/api/lancamentos', { notas });

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await requisitar('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
});

afterEach(() => amb.encerrar());

describe('lançamento', () => {
  it('lança as notas lidas, cria os fornecedores novos e grava a auditoria', async () => {
    await ler(CHAVE_FALTA);
    await ler(CHAVE_AVARIA);

    const { status, corpo } = await lancar([
      { chave: CHAVE_FALTA },
      { chave: CHAVE_AVARIA, pallets: 2, observacoes: 'Caixas com lacre rompido.' },
    ]);
    expect(status).toBe(201);
    expect(corpo).toMatchObject({
      codigo: 'LAN-000001',
      notas: [
        {
          numero: 3000001,
          tipo: 'falta',
          status: 'pendente',
          fornecedor: { razaoSocial: 'FORNECEDOR TESTE FALTA LTDA', incompleto: true, novo: true },
        },
        { numero: 3000002, tipo: 'avaria', status: 'pendente', fornecedor: { novo: true } },
      ],
    });

    const nota = await amb.db
      .prepare('select * from notas where chave = ?')
      .bind(CHAVE_AVARIA)
      .first<Record<string, unknown>>();
    expect(nota).toMatchObject({
      documento: 'nfd',
      pallets: 2,
      observacoes: 'Caixas com lacre rompido.',
      cnpj_emitente: '79379491002399',
      manual: 0,
    });
    expect(Number.isInteger(nota!.valor_centavos)).toBe(true);

    const fornecedor = await amb.db
      .prepare(
        "select origem, criado_por_nfd, dados_do_xml from fornecedores where cnpj = '11222333000181'",
      )
      .first();
    expect(fornecedor).toEqual({ origem: 'nfd', criado_por_nfd: '3000001', dados_do_xml: 1 });

    const { results } = await amb.db
      .prepare(
        "select acao from auditoria where entidade in ('fornecedor', 'lancamento') order by id",
      )
      .all<{ acao: string }>();
    expect(results.map((r) => r.acao)).toEqual([
      'fornecedor.criado',
      'fornecedor.criado',
      'lancamento.criado',
    ]);
  });

  it('lança muitas notas de uma vez (o D1 aceita no máximo 100 parâmetros por consulta)', async () => {
    const chaves: string[] = [];
    for (let i = 0; i < 8; i++) {
      const numero = String(3100000 + i).padStart(9, '0');
      const base = `${CHAVE_FALTA.slice(0, 25)}${numero}${CHAVE_FALTA.slice(34, 43)}`;
      const chave = `${base}${calcularDigitoChave(base)}`;
      const xml = xmlFalta
        .replaceAll(CHAVE_FALTA, chave)
        .replaceAll('<nNF>3000001</nNF>', `<nNF>${Number(numero)}</nNF>`);
      expect((await enviarXml(xml)).status).toBe(200);
      chaves.push(chave);
    }

    const { status, corpo } = await lancar(chaves.map((chave) => ({ chave })));
    expect(corpo.erro).toBeUndefined();
    expect(status).toBe(201);
    expect(corpo.notas).toHaveLength(8);
  });

  it('bloqueia a NFD já lançada, na leitura e no lançamento', async () => {
    await ler(CHAVE_FALTA);
    expect((await lancar([{ chave: CHAVE_FALTA }])).status).toBe(201);

    const leitura = await ler(CHAVE_FALTA);
    expect(leitura.corpo.jaLancada).toMatchObject({ por: 'Ana Souza' });

    const { status, corpo } = await lancar([{ chave: CHAVE_FALTA }]);
    expect(status).toBe(409);
    expect(corpo.erro).toMatch(/já foi lançada/);
    expect(corpo.duplicadas).toMatchObject([{ chave: CHAVE_FALTA, numero: 3000001 }]);
  });

  it('não lança nota que não foi lida', async () => {
    const { status, corpo } = await lancar([{ chave: CHAVE_FALTA }]);
    expect(status).toBe(422);
    expect(corpo).toMatchObject({
      chave: CHAVE_FALTA,
      erro: expect.stringMatching(/não foi lida/),
    });
  });

  it('rejeição exige o motivo digitado do papel; o motivo vira sugestão', async () => {
    await enviarXml(xmlRejeicao);
    const sem = await lancar([{ chave: CHAVE_REJEICAO }]);
    expect(sem.status).toBe(422);
    expect(sem.corpo.erro).toMatch(/motivo da rejeição/);

    const com = await lancar([
      { chave: CHAVE_REJEICAO, motivo: 'MERCADORIA EM DESACORDO COM O PEDIDO' },
    ]);
    expect(com.status).toBe(201);
    expect(com.corpo.notas).toMatchObject([{ tipo: 'rejeicao', fornecedor: { novo: true } }]);

    const { corpo } = await requisitar('/api/lancamentos/motivos-rejeicao');
    expect(corpo.motivos).toEqual([{ motivo: 'MERCADORIA EM DESACORDO COM O PEDIDO', notas: 1 }]);
  });

  it('NFD sem o texto de falta ou avaria: o usuário escolhe o tipo', async () => {
    await enviarXml(xmlFalta.replace(/acerto de faltas/gi, 'acerto'));
    const sem = await lancar([{ chave: CHAVE_FALTA }]);
    expect(sem.status).toBe(422);
    expect(sem.corpo.erro).toMatch(/Escolha o tipo/);
    // Rejeição não vale para NFD.
    expect((await lancar([{ chave: CHAVE_FALTA, tipo: 'rejeicao' }])).status).toBe(422);

    const com = await lancar([{ chave: CHAVE_FALTA, tipo: 'avaria' }]);
    expect(com.corpo.notas).toMatchObject([{ tipo: 'avaria' }]);
  });

  it('o cadastro manual recebe os dados do XML na primeira nota', async () => {
    const criado = await requisitar('/api/fornecedores', {
      cnpj: '11.222.333/0001-81',
      razaoSocial: 'Vale Azul (digitado)',
    });
    await ler(CHAVE_FALTA);
    const { corpo } = await lancar([{ chave: CHAVE_FALTA }]);
    expect(corpo.notas).toMatchObject([
      {
        fornecedor: {
          id: criado.corpo.id,
          razaoSocial: 'FORNECEDOR TESTE FALTA LTDA',
          novo: false,
        },
      },
    ]);
    const fornecedor = await amb.db
      .prepare('select razao_social, codigo_havan, dados_do_xml, origem from fornecedores')
      .first();
    expect(fornecedor).toEqual({
      razao_social: 'FORNECEDOR TESTE FALTA LTDA',
      codigo_havan: '90000001',
      dados_do_xml: 1,
      origem: 'manual',
    });
  });

  it('confere chaves e repetições antes de tudo', async () => {
    const errada = CHAVE_FALTA.slice(0, 43) + '9';
    expect((await lancar([{ chave: errada }])).status).toBe(400);
    expect((await lancar([{ chave: CHAVE_FALTA }, { chave: CHAVE_FALTA }])).status).toBe(400);
    expect((await lancar([])).status).toBe(400);
  });

  it('lista as notas lançadas hoje', async () => {
    await ler(CHAVE_FALTA);
    await lancar([{ chave: CHAVE_FALTA }]);
    const { corpo } = await requisitar('/api/lancamentos/hoje');
    expect(corpo.notas).toMatchObject([
      {
        numero: 3000001,
        tipo: 'falta',
        status: 'pendente',
        fornecedor: 'FORNECEDOR TESTE FALTA LTDA',
        por: 'Ana Souza',
      },
    ]);
  });

  it('lançar exige "Lançar NFDs"', async () => {
    await requisitar('/api/cargos', { nome: 'Manual', permissoes: ['lancamentoManual'] });
    await requisitar('/api/usuarios', { email: 'manual@exemplo.com', cargoId: 2 });
    amb.cookies.clear();
    await requisitar('/api/auth/simulado', { email: 'manual@exemplo.com' });
    expect((await requisitar('/api/lancamentos/hoje')).status).toBe(200);
    expect((await lancar([{ chave: CHAVE_FALTA }])).status).toBe(403);
  });
});

describe('início do dia em Brasília', () => {
  it('meia-noite de Brasília = 03:00 UTC', () => {
    expect(inicioDoDia(Date.parse('2026-10-12T02:59:00Z'))).toBe(
      Date.parse('2026-10-11T03:00:00Z'),
    );
    expect(inicioDoDia(Date.parse('2026-10-12T03:00:00Z'))).toBe(
      Date.parse('2026-10-12T03:00:00Z'),
    );
    expect(inicioDoDia(Date.parse('2026-10-12T23:30:00Z'))).toBe(
      Date.parse('2026-10-12T03:00:00Z'),
    );
  });
});

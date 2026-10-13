import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { calcularDigitoChave } from '@/shared/nfe/chave-acesso';
import { criarDb } from '../db/cliente';
import { lerNotaPorChave } from '../services/leitura-notas';
import type { ClienteMeuDanfe, RespostaMeuDanfe } from '../services/meu-danfe';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const pastaFixtures = new URL('../../../test/fixtures/nfe/', import.meta.url);
const xmlAvaria = readFileSync(new URL('nfd-avaria.xml', pastaFixtures), 'utf8');

/** Chave válida que não está entre as notas de exemplo. */
const base43 = '4226097937949100239955001003000009911000000';
const CHAVE_DESCONHECIDA = base43 + calcularDigitoChave(base43);

type Resultado = {
  situacao: string;
  origem?: string;
  mensagem?: string;
  erro?: string;
  nota?: { chave: string; tipo: string; fornecedor: { cnpj: string } };
  fornecedor?: { id: number; razaoSocial: string; incompleto: boolean } | null;
};

async function post(caminho: string, json: object) {
  const r = await amb.requisitar(caminho, { method: 'POST', json });
  return { status: r.status, corpo: (await r.json()) as Resultado };
}

async function consultas() {
  const { results } = await amb.db
    .prepare('select chave, operacao, resultado, cobrada from consultas_meu_danfe order by id')
    .all<{ chave: string; operacao: string; resultado: string; cobrada: number }>();
  return results;
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await post('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Admin' });
});

afterEach(() => amb.encerrar());

describe('leitura pela chave', () => {
  it('pede o XML ao Meu DANFE uma vez; depois usa o que está guardado', async () => {
    const primeira = await post('/api/leitura/chave', { chave: CHAVE_FALTA });
    expect(primeira.status).toBe(200);
    expect(primeira.corpo).toMatchObject({
      situacao: 'lida',
      origem: 'meu-danfe',
      nota: { chave: CHAVE_FALTA, tipo: 'falta' },
      fornecedor: null,
    });

    // A chave com espaços (como vem de alguns leitores) é a mesma nota.
    const espacada = CHAVE_FALTA.replace(/(\d{4})/g, '$1 ');
    const segunda = await post('/api/leitura/chave', { chave: espacada });
    expect(segunda.corpo).toMatchObject({ situacao: 'lida', origem: 'banco' });
    expect(await consultas()).toEqual([
      { chave: CHAVE_FALTA, operacao: 'obter-xml', resultado: 'xml', cobrada: 0 },
    ]);
  });

  it('recusa chave com dígito verificador errado, sem consultar', async () => {
    const errada = CHAVE_FALTA.slice(0, 43) + ((Number(CHAVE_FALTA[43]) + 1) % 10);
    const { status, corpo } = await post('/api/leitura/chave', { chave: errada });
    expect(status).toBe(400);
    expect(corpo.erro).toMatch(/dígito/i);
    expect(await consultas()).toEqual([]);
  });

  it('chave que não está na conta nem na SEFAZ: não encontrada', async () => {
    const { status, corpo } = await post('/api/leitura/chave', { chave: CHAVE_DESCONHECIDA });
    expect(status).toBe(200);
    expect(corpo.situacao).toBe('nao-encontrada');
    // No modo simulado, a tela diz que só as notas de exemplo existem.
    expect(corpo.mensagem).toMatch(/modo simulado/);
    expect((await consultas()).map((c) => [c.operacao, c.resultado, c.cobrada])).toEqual([
      ['obter-xml', 'nao-esta-na-conta', 0],
      // No modo simulado a busca não custa nada (no real, é cobrada mesmo sem achar a nota).
      ['buscar-sefaz', 'NOT_FOUND', 0],
    ]);
  });

  it('acha o fornecedor já cadastrado pelo CNPJ', async () => {
    const criado = await post('/api/fornecedores', {
      cnpj: '11.222.333/0001-81',
      razaoSocial: 'Fornecedor Teste Falta Ltda',
    });
    const { corpo } = await post('/api/leitura/chave', { chave: CHAVE_FALTA });
    expect(corpo.fornecedor).toEqual({
      id: (criado.corpo as unknown as { id: number }).id,
      razaoSocial: 'Fornecedor Teste Falta Ltda',
      incompleto: true,
      filial: null,
    });
  });

  it('na produção publicada, sem chave cadastrada, orienta a configurar e a enviar o XML', async () => {
    // Fora do computador local e do ambiente de testes não há modo simulado.
    // Em HTTPS o cookie da sessão tem o prefixo __Host- (o login do teste foi em HTTP).
    amb.cookies.set('__Host-rms_sessao', amb.cookies.get('rms_sessao')!);
    const r = await amb.requisitar('https://rms.exemplo.com.br/api/leitura/chave', {
      method: 'POST',
      json: { chave: CHAVE_DESCONHECIDA },
    });
    const corpo = (await r.json()) as { erro: string };
    expect(r.status).toBe(503);
    expect(corpo.erro).toMatch(/Painel Admin › Integrações/);
    expect(corpo.erro).toMatch(/envie o XML/i);
  });
});

describe('leitura pelo XML enviado', () => {
  it('lê e guarda o XML; a leitura pela chave passa a usar o guardado', async () => {
    const { status, corpo } = await post('/api/leitura/xml', { xml: xmlAvaria });
    expect(status).toBe(200);
    expect(corpo).toMatchObject({ situacao: 'lida', origem: 'upload', nota: { tipo: 'avaria' } });

    const pelaChave = await post('/api/leitura/chave', { chave: corpo.nota!.chave });
    expect(pelaChave.corpo.origem).toBe('banco');
    expect(await consultas()).toEqual([]);
  });

  it('recusa arquivo que não é XML de NF-e', async () => {
    const { status, corpo } = await post('/api/leitura/xml', { xml: '<html>oi</html>' });
    expect(status).toBe(422);
    expect(corpo.erro).toBeTruthy();
  });
});

it('exige permissão de lançamento', async () => {
  await amb.requisitar('/api/cargos', {
    method: 'POST',
    json: { nome: 'Consulta', permissoes: ['consultar'] },
  });
  await amb.requisitar('/api/usuarios', {
    method: 'POST',
    json: { email: 'leitor@exemplo.com', cargoId: 2 },
  });
  amb.cookies.clear();
  await post('/api/auth/simulado', { email: 'leitor@exemplo.com' });
  expect((await post('/api/leitura/chave', { chave: CHAVE_FALTA })).status).toBe(403);
});

describe('busca na SEFAZ (cliente de mentira)', () => {
  /** Cliente que responde na ordem dada e registra as chamadas. */
  function clienteRoteirizado(roteiro: RespostaMeuDanfe[]) {
    const chamadas: string[] = [];
    const cliente: ClienteMeuDanfe = {
      async obterXml() {
        chamadas.push('obter');
        return roteiro.shift()!;
      },
      async buscarNaSefaz() {
        chamadas.push('buscar');
        return roteiro.shift()!;
      },
    };
    return { cliente, chamadas };
  }

  const xmlFalta = readFileSync(new URL('nfd-falta.xml', pastaFixtures), 'utf8');

  it('busca, espera o processamento e só cobra a primeira busca da chave', async () => {
    const db = criarDb(amb.db);
    const t0 = 1_000_000;

    const a = clienteRoteirizado([
      { tipo: 'nao-esta-na-conta' },
      { tipo: 'andamento', andamento: 'WAITING' },
    ]);
    expect((await lerNotaPorChave(db, a.cliente, CHAVE_FALTA, 1, t0)).situacao).toBe('processando');

    // Antes de 2 s, nem chama o Meu DANFE.
    const b = clienteRoteirizado([]);
    expect((await lerNotaPorChave(db, b.cliente, CHAVE_FALTA, 1, t0 + 1_000)).situacao).toBe(
      'processando',
    );
    expect(b.chamadas).toEqual([]);

    const c = clienteRoteirizado([
      { tipo: 'nao-esta-na-conta' },
      { tipo: 'andamento', andamento: 'OK' },
      { tipo: 'xml', xml: xmlFalta },
    ]);
    const lida = await lerNotaPorChave(db, c.cliente, CHAVE_FALTA, 1, t0 + 3_000);
    expect(lida).toMatchObject({ situacao: 'lida', origem: 'meu-danfe' });
    expect(c.chamadas).toEqual(['obter', 'buscar', 'obter']);

    const cobradas = (await consultas()).filter((x) => x.cobrada);
    expect(cobradas).toEqual([
      { chave: CHAVE_FALTA, operacao: 'buscar-sefaz', resultado: 'WAITING', cobrada: 1 },
    ]);
  });

  it.each([
    ['sem-saldo', 402],
    ['chave-api', 503],
    ['limite', 429],
    ['indisponivel', 502],
  ] as const)('falha "%s" vira erro %i com orientação', async (falha, status) => {
    const { cliente } = clienteRoteirizado([{ tipo: 'falha', falha }]);
    const resultado = await lerNotaPorChave(criarDb(amb.db), cliente, CHAVE_FALTA, 1);
    expect(resultado).toMatchObject({ situacao: 'erro', status });
  });
});

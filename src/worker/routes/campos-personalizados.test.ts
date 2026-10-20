import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hojeEmBrasilia } from '@/shared/transferencias';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';

type Corpo = Record<string, unknown> & { erro?: string };

async function req(method: string, caminho: string, json?: object) {
  const r = await amb.requisitar(caminho, { method, json });
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

async function criarCampo(dados: object) {
  const r = await req('POST', '/api/campos-personalizados', dados);
  expect(r.status).toBe(201);
  return r.corpo.id as number;
}

async function listar(entidade: string) {
  return (await req('GET', `/api/campos-personalizados?entidade=${entidade}`)).corpo
    .campos as Record<string, unknown>[];
}

async function lancarNota() {
  await req('POST', '/api/leitura/chave', { chave: CHAVE_FALTA });
  await req('POST', '/api/lancamentos', { notas: [{ chave: CHAVE_FALTA }] });
  return (await amb.db.prepare('select id from notas').first<{ id: number }>())!.id;
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await req('POST', '/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Admin' });
});

afterEach(() => amb.encerrar());

describe('definições', () => {
  it('cria, lista na ordem, edita, reordena e desativa; nome único sem maiúsculas', async () => {
    const lote = await criarCampo({ entidade: 'nota', nome: 'Lote do produto', tipo: 'texto' });
    const doca = await criarCampo({
      entidade: 'nota',
      nome: 'Doca',
      tipo: 'lista',
      opcoes: ['Doca 1', 'Doca 2'],
      obrigatorio: true,
    });
    expect(
      (
        await req('POST', '/api/campos-personalizados', {
          entidade: 'nota',
          nome: 'DOCA',
          tipo: 'texto',
        })
      ).status,
    ).toBe(409);
    // Mesmo nome em outra entidade pode.
    await criarCampo({ entidade: 'fornecedor', nome: 'Doca', tipo: 'texto' });
    expect(
      (
        await req('POST', '/api/campos-personalizados', {
          entidade: 'nota',
          nome: 'X',
          tipo: 'lista',
        })
      ).corpo.erro,
    ).toBe('Informe ao menos uma opção da lista.');

    expect((await listar('nota')).map((c) => c.id)).toEqual([lote, doca]);

    expect(
      (
        await req('PUT', '/api/campos-personalizados/ordem', {
          entidade: 'nota',
          ids: [doca, lote],
        })
      ).status,
    ).toBe(200);
    expect((await listar('nota')).map((c) => c.id)).toEqual([doca, lote]);
    expect(
      (await req('PUT', '/api/campos-personalizados/ordem', { entidade: 'nota', ids: [doca] }))
        .status,
    ).toBe(409);

    expect(
      (await req('PATCH', `/api/campos-personalizados/${lote}`, { nome: 'doca', ativo: true }))
        .status,
    ).toBe(409);
    expect(
      (
        await req('PATCH', `/api/campos-personalizados/${lote}`, {
          nome: 'Lote',
          ajuda: 'Do rótulo da caixa',
          ativo: false,
        })
      ).status,
    ).toBe(200);
    expect((await listar('nota')).find((c) => c.id === lote)).toMatchObject({
      nome: 'Lote',
      tipo: 'texto',
      ajuda: 'Do rótulo da caixa',
      ativo: false,
    });

    const acoes = await amb.db
      .prepare("select acao from auditoria where entidade = 'campo-personalizado' order by id")
      .all<{ acao: string }>();
    expect(acoes.results.map((a) => a.acao)).toEqual([
      'campo-personalizado.criado',
      'campo-personalizado.criado',
      'campo-personalizado.criado',
      'campo-personalizado.reordenado',
      'campo-personalizado.desativado',
    ]);
  });

  it('só o Admin altera as definições', async () => {
    const nota = await lancarNota();
    await req('POST', '/api/cargos', { nome: 'Consulta', permissoes: ['consultar'] });
    await req('POST', '/api/usuarios', { email: 'ana@exemplo.com', cargoId: 2 });
    amb.cookies.clear();
    await req('POST', '/api/auth/simulado', { email: 'ana@exemplo.com', nome: 'Ana' });
    expect(
      (
        await req('POST', '/api/campos-personalizados', {
          entidade: 'nota',
          nome: 'A',
          tipo: 'texto',
        })
      ).status,
    ).toBe(403);
    expect((await req('GET', '/api/campos-personalizados?entidade=nota')).status).toBe(200);
    expect(
      (await req('PUT', `/api/campos-personalizados/valores/nota/${nota}`, { valores: {} })).status,
    ).toBe(403);
  });
});

describe('valores', () => {
  it('grava na nota validando contra as definições e filtra a lista', async () => {
    const nota = await lancarNota();
    const lote = await criarCampo({ entidade: 'nota', nome: 'Lote', tipo: 'texto' });
    const qtd = await criarCampo({
      entidade: 'nota',
      nome: 'Qtd',
      tipo: 'numero',
      obrigatorio: true,
    });

    const caminho = `/api/campos-personalizados/valores/nota/${nota}`;
    expect((await req('PUT', caminho, { valores: { [lote]: 'L-77' } })).corpo.erro).toBe(
      'Preencha o campo "Qtd".',
    );
    expect((await req('PUT', caminho, { valores: { [qtd]: 'dez' } })).corpo.erro).toBe(
      'Informe um número em "Qtd".',
    );
    const ok = await req('PUT', caminho, { valores: { [lote]: 'L-77', [qtd]: 10 } });
    expect(ok.corpo.valores).toEqual({ [lote]: 'L-77', [qtd]: 10 });
    expect((await req('GET', `/api/notas/${nota}`)).corpo.camposPersonalizados).toEqual({
      [lote]: 'L-77',
      [qtd]: 10,
    });

    const total = async (q: string) =>
      ((await req('GET', `/api/notas?aba=todas&${q}`)).corpo.notas as unknown[]).length;
    expect(await total(`campo=${lote}&valorCampo=l-7`)).toBe(1);
    expect(await total(`campo=${lote}&valorCampo=xyz`)).toBe(0);
    expect(await total(`campo=${qtd}&valorCampo=10`)).toBe(1);
    expect(await total(`campo=${qtd}&valorCampo=1`)).toBe(0);

    expect(
      (await req('PUT', '/api/campos-personalizados/valores/nota/999', { valores: {} })).status,
    ).toBe(404);
  });

  it('valida na ficha do fornecedor e na criação da transferência', async () => {
    const nota = await lancarNota();
    const fornecedorId = (await amb.db
      .prepare('select fornecedor_id as id from notas')
      .first<{ id: number }>())!.id;
    const contrato = await criarCampo({ entidade: 'fornecedor', nome: 'Contrato', tipo: 'texto' });
    const doca = await criarCampo({
      entidade: 'transferencia',
      nome: 'Doca',
      tipo: 'lista',
      opcoes: ['Doca 1'],
      obrigatorio: true,
    });

    const ficha = (await req('GET', `/api/fornecedores/${fornecedorId}`)).corpo
      .fornecedor as Record<string, unknown>;
    const base = {
      filialId: ficha.filialId,
      comercialIds: [],
      emails: ficha.emails,
      copiaContatos: ficha.copiaContatos,
      freetimeDias: ficha.freetimeDias,
      alerta: ficha.alerta,
      ativo: true,
    };
    expect(
      (
        await req('PATCH', `/api/fornecedores/${fornecedorId}`, {
          ...base,
          camposPersonalizados: { [contrato]: 'HV-2026-0412' },
        })
      ).status,
    ).toBe(200);
    // Sem o campo, mantém o que estava gravado.
    expect((await req('PATCH', `/api/fornecedores/${fornecedorId}`, base)).status).toBe(200);
    expect(
      ((await req('GET', `/api/fornecedores/${fornecedorId}`)).corpo.fornecedor as Corpo)
        .camposPersonalizados,
    ).toEqual({ [contrato]: 'HV-2026-0412' });

    const transferencia = {
      notas: [nota],
      tipoFrete: 'Tabela',
      agendadaPara: hojeEmBrasilia(),
      motorista: 'Carlos',
      frota: ['2856'],
    };
    expect((await req('POST', '/api/transferencias', transferencia)).corpo.erro).toBe(
      'Preencha o campo "Doca".',
    );
    const criada = await req('POST', '/api/transferencias', {
      ...transferencia,
      camposPersonalizados: { [doca]: 'Doca 1' },
    });
    expect(criada.status).toBe(201);
    expect(
      (await req('GET', `/api/transferencias/${criada.corpo.id}`)).corpo.camposPersonalizados,
    ).toEqual({ [doca]: 'Doca 1' });
  });
});

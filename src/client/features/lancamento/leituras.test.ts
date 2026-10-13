import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { resolverConfiguracao } from '@/shared/configuracoes';
import { lerXmlNota } from '@/shared/nfe/ler-xml';
import {
  agruparPorFornecedor,
  aplicarResposta,
  novaLeitura,
  paraLancamento,
  pendencia,
  resumir,
  rotuloDaNota,
  semFotos,
  textoJaLancada,
  type ArquivoDaNota,
  type NotaLidaApi,
} from './leituras';

function arquivo(extra: Partial<ArquivoDaNota> = {}): ArquivoDaNota {
  return {
    idLocal: Math.random().toString(36),
    categoria: 'foto',
    nome: 'foto.jpg',
    tamanho: 1000,
    previa: null,
    estado: 'enviado',
    id: 1,
    mensagem: '',
    ...extra,
  };
}

const regras = resolverConfiguracao('classificacaoNotas', undefined);
const fixture = (nome: string) =>
  readFileSync(new URL(`../../../../test/fixtures/nfe/${nome}`, import.meta.url), 'utf8');

function lida(xml: string, extra: Partial<NotaLidaApi> = {}): NotaLidaApi {
  return {
    situacao: 'lida',
    origem: 'meu-danfe',
    nota: lerXmlNota(xml, regras),
    fornecedor: null,
    jaLancada: null,
    ...extra,
  };
}

const falta = lida(fixture('nfd-falta.xml'));
const avaria = lida(fixture('nfd-avaria.xml'));

describe('leituras do lançamento', () => {
  it('consultando → lida, já lançada ou não encontrada', () => {
    const l = novaLeitura(falta.nota.chave);
    expect(l.estado).toBe('consultando');
    expect(aplicarResposta(l, { situacao: 'processando', mensagem: 'Buscando…' })).toMatchObject({
      estado: 'consultando',
      tentativas: 1,
    });
    expect(aplicarResposta(l, falta).estado).toBe('lida');
    expect(
      aplicarResposta(l, { ...falta, jaLancada: { id: 1, lancadaEm: Date.now(), por: 'Bruno' } }),
    ).toMatchObject({ estado: 'ja-lancada', mensagem: expect.stringMatching(/por Bruno$/) });
    expect(
      aplicarResposta(l, { situacao: 'nao-encontrada', mensagem: 'Nota não encontrada' }).estado,
    ).toBe('nao-encontrada');
  });

  it('pendências: tipo, motivo da rejeição e pallets', () => {
    const semTipo = aplicarResposta(novaLeitura('x'), {
      ...falta,
      nota: { ...falta.nota, tipo: null },
    });
    expect(pendencia(semTipo)).toBe('Falta o tipo');
    expect(pendencia({ ...semTipo, tipo: 'avaria' })).toBeNull();

    const rejeicao = aplicarResposta(novaLeitura('x'), {
      ...falta,
      nota: { ...falta.nota, tipo: 'rejeicao', documento: 'nf-venda' },
    });
    expect(pendencia(rejeicao)).toBe('Falta o motivo');
    expect(pendencia({ ...rejeicao, motivo: '  ' })).toBe('Falta o motivo');
    expect(pendencia({ ...rejeicao, motivo: 'MERCADORIA EM DESACORDO' })).toBeNull();
    expect(rotuloDaNota(rejeicao)).toBe('NF 3.000.001');

    const pronta = aplicarResposta(novaLeitura('x'), falta);
    expect(pendencia({ ...pronta, pallets: '2,5' })).toBe('Pallets inválidos');
    expect(pendencia({ ...pronta, pallets: '2' })).toBeNull();
  });

  it('agrupa por fornecedor e resume', () => {
    const leituras = [
      aplicarResposta(novaLeitura('a'), falta),
      novaLeitura('b'),
      aplicarResposta(novaLeitura('c'), avaria),
      aplicarResposta(novaLeitura('d'), { situacao: 'nao-encontrada', mensagem: '' }),
    ];
    const grupos = agruparPorFornecedor(leituras);
    expect(grupos.map((g) => [g.razaoSocial, g.leituras.length])).toEqual([
      ['FORNECEDOR TESTE FALTA LTDA', 1],
      ['FORNECEDOR TESTE AVARIA LTDA', 1],
    ]);
    expect(resumir(leituras)).toMatchObject({
      lidas: 2,
      prontas: 2,
      fornecedores: 2,
      consultando: 1,
      atencao: 1,
      valorCentavos: grupos[0].valorCentavos + grupos[1].valorCentavos,
    });
  });

  it('arquivos: enviando bloqueia; avaria sem foto é avisada', () => {
    const l = aplicarResposta(novaLeitura('a'), avaria);
    expect(semFotos(l)).toBe(true);
    expect(semFotos(aplicarResposta(novaLeitura('b'), falta))).toBe(false);
    expect(pendencia({ ...l, arquivos: [arquivo({ estado: 'enviando' })] })).toBe(
      'Enviando arquivos',
    );
    const comFoto = { ...l, arquivos: [arquivo({ id: 3 })] };
    expect(pendencia(comFoto)).toBeNull();
    expect(semFotos(comFoto)).toBe(false);
  });

  it('monta o corpo do lançamento só com as lidas', () => {
    const pronta = {
      ...aplicarResposta(novaLeitura('a'), falta),
      pallets: ' 3 ',
      observacoes: ' ok ',
      arquivos: [arquivo({ id: 7 }), arquivo({ id: null, estado: 'erro' })],
    };
    expect(paraLancamento([pronta, novaLeitura('b')])).toEqual([
      {
        chave: falta.nota.chave,
        tipo: null,
        motivo: '',
        pallets: 3,
        observacoes: 'ok',
        fotos: [7],
        comunicados: [],
      },
    ]);
  });
});

describe('nota já lançada', () => {
  it('avisa se a nota já teve e-mail (requisitos §7, passo 4)', () => {
    const lancadaEm = new Date(2026, 9, 2, 9, 14).getTime();
    const base = { id: 1, lancadaEm, por: 'Bruno Lima' };
    expect(textoJaLancada({ ...base, email: null })).toBe(
      'Já lançada em 02/10 às 09:14 por Bruno Lima · sem e-mail enviado',
    );
    expect(
      textoJaLancada({
        ...base,
        email: { situacao: 'enviado', quando: lancadaEm + 60_000, por: 'Ana Souza' },
      }),
    ).toBe(
      'Já lançada em 02/10 às 09:14 por Bruno Lima · e-mail enviado em 02/10 às 09:15 por Ana Souza',
    );
    expect(textoJaLancada(base)).toBe('Já lançada em 02/10 às 09:14 por Bruno Lima');
  });
});

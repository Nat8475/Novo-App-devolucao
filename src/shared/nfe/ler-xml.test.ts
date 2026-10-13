import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { resolverConfiguracao } from '../configuracoes';
import { ErroLeituraXml, extrairMotivo, lerXmlNota } from './ler-xml';

const regras = resolverConfiguracao('classificacaoNotas', undefined);
const fixture = (nome: string) =>
  readFileSync(new URL(`../../../test/fixtures/nfe/${nome}`, import.meta.url), 'utf8');

const xmlFalta = fixture('nfd-falta.xml');
const xmlAvaria = fixture('nfd-avaria.xml');

describe('leitura do XML: valores esperados (test/fixtures/nfe/README.md)', () => {
  it('NFD de falta', () => {
    const nota = lerXmlNota(xmlFalta, regras);
    expect(nota).toMatchObject({
      chave: '42260979379491002399550010030000011100000014',
      numero: 3000001,
      serie: 1,
      emissao: '2026-09-16T17:30:19-03:00',
      naturezaOperacao: 'DEVOL DE MERCAD PARA FORN/TRANSP(AVARIA)',
      documento: 'nfd',
      tipo: 'falta',
      emitente: { cnpj: '79379491002399', nome: 'HAVAN S.A.' },
      fornecedor: {
        cnpj: '11222333000181',
        razaoSocial: 'FORNECEDOR TESTE FALTA LTDA',
        inscricaoEstadual: '999999991',
        endereco: 'RUA DE TESTE, 100 · CENTRO',
        cidade: 'BRUSQUE',
        uf: 'SC',
        codigoHavan: '90000001',
      },
      nfOrigem: {
        chave: '42260911222333000181550020000010011200000010',
        numero: 1001,
        serie: 2,
        cnpjEmitente: '11222333000181',
      },
      fornecedorConfere: true,
      motivo: null,
      percentualDevolvido: 2.78,
      volumes: { quantidade: 10, especie: 'PACKS' },
      pesoBruto: 165.6,
      pesoLiquido: 145.2,
      modalidadeFrete: '1',
      valorTotal: 2916,
    });
    expect(nota.itens).toHaveLength(5);
    expect(nota.itens[0]).toEqual({
      codigo: '900001-2',
      descricao: 'PRODUTO TESTE A',
      variacao: 'COR TESTE P',
      quantidade: 30,
      unidade: 'PC',
      valor: 729,
    });
  });

  it('NFD de avaria: mesma natureza da operação, tipo pelo texto e motivo', () => {
    const nota = lerXmlNota(xmlAvaria, regras);
    expect(nota).toMatchObject({
      chave: '42260979379491002399550010030000021100000020',
      numero: 3000002,
      documento: 'nfd',
      tipo: 'avaria',
      naturezaOperacao: 'DEVOL DE MERCAD PARA FORN/TRANSP(AVARIA)',
      fornecedor: { cnpj: '22333444000181', codigoHavan: '90000002' },
      nfOrigem: { numero: 2002, serie: 1, cnpjEmitente: '22333444000181' },
      fornecedorConfere: true,
      motivo: 'DEVOLUCAO - PRODUTO TROCADO',
      percentualDevolvido: 100,
      volumes: { quantidade: 75, especie: 'caixas' },
      pesoBruto: 234,
      pesoLiquido: 232.875,
      valorTotal: 11283.75,
      emissao: '2026-09-18T19:55:50-03:00',
    });
    expect(nota.itens).toHaveLength(1);
  });
});

describe('classificação (requisitos §3.1)', () => {
  it('sem padrão reconhecido, o tipo fica para o usuário', () => {
    const nota = lerXmlNota(xmlFalta.replace('acerto de faltas', 'outro texto'), regras);
    expect(nota.documento).toBe('nfd');
    expect(nota.tipo).toBeNull();
  });

  it('usa os padrões configurados no Admin, sem diferenciar acentos e maiúsculas', () => {
    const outras = { ...regras, padroesFalta: ['FALTA NA ENTREGA'] };
    const nota = lerXmlNota(
      xmlFalta.replace('Ref. acerto de faltas', 'Ref. falta na entrega'),
      outras,
    );
    expect(nota.tipo).toBe('falta');
  });

  it('avisa quando o CNPJ da NF de origem não bate com o fornecedor', () => {
    const nota = lerXmlNota(
      xmlFalta.replace('<CNPJ>11222333000181</CNPJ>', '<CNPJ>22333444000181</CNPJ>'),
      regras,
    );
    expect(nota.fornecedorConfere).toBe(false);
  });

  it('NF de venda do fornecedor para a Havan = rejeição', () => {
    const chave = '42260911222333000181550020000010011200000010';
    const xml = `<?xml version="1.0"?><nfeProc xmlns="http://www.portalfiscal.inf.br/nfe">
      <NFe><infNFe Id="NFe${chave}"><ide><finNFe>1</finNFe><nNF>1001</nNF><serie>2</serie>
      <dhEmi>2026-09-10T10:00:00-03:00</dhEmi><natOp>VENDA</natOp></ide>
      <emit><CNPJ>11222333000181</CNPJ><xNome>FORNECEDOR TESTE FALTA LTDA</xNome><IE>999999991</IE>
      <enderEmit><xLgr>RUA DE TESTE</xLgr><nro>100</nro><xMun>BRUSQUE</xMun><UF>SC</UF></enderEmit></emit>
      <dest><CNPJ>79379491002399</CNPJ><xNome>HAVAN S.A.</xNome></dest>
      <det><prod><cProd>900001-2</cProd><xProd>PRODUTO TESTE A</xProd><qCom>1080</qCom>
      <uCom>PC</uCom><vProd>26244.00</vProd></prod></det>
      <total><ICMSTot><vNF>26244.00</vNF></ICMSTot></total>
      <transp><modFrete>0</modFrete><vol><qVol>36</qVol><esp>PACKS</esp></vol></transp>
      </infNFe></NFe></nfeProc>`;
    const nota = lerXmlNota(xml, regras);
    expect(nota).toMatchObject({
      documento: 'nf-venda',
      tipo: 'rejeicao',
      fornecedor: { cnpj: '11222333000181', cidade: 'BRUSQUE', codigoHavan: '' },
      nfOrigem: { chave, numero: 1001 },
      motivo: null,
      percentualDevolvido: null,
    });
  });

  it('nota de outra empresa: documento desconhecido', () => {
    const nota = lerXmlNota(
      xmlFalta.replace('<CNPJ>79379491002399</CNPJ>', '<CNPJ>11111111000191</CNPJ>'),
      regras,
    );
    expect(nota.documento).toBe('desconhecido');
    expect(nota.tipo).toBeNull();
  });
});

describe('erros e textos', () => {
  it('recusa arquivo que não é NF-e', () => {
    expect(() => lerXmlNota('<html><body>oi</body></html>', regras)).toThrow(ErroLeituraXml);
    expect(() => lerXmlNota('não é xml <<<', regras)).toThrow(ErroLeituraXml);
    const bomba = '<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "aaaa">]><nfeProc>&a;</nfeProc>';
    expect(() => lerXmlNota(bomba, regras)).toThrow(ErroLeituraXml);
  });

  it.each([
    ['-Motivo: DEVOLUCAO - PRODUTO TROCADO- TBN Ent: 90000002', 'DEVOLUCAO - PRODUTO TROCADO'],
    ['Motivo: EMBALAGEM DANIFICADA TRANSBEN - F1620-106', 'EMBALAGEM DANIFICADA'],
    ['Motivo: QUEBRA', 'QUEBRA'],
    ['Ref. acerto de faltas da NF: 1001', null],
  ])('motivo de "%s"', (texto, esperado) => {
    expect(extrairMotivo(texto)).toBe(esperado);
  });
});

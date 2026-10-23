import { describe, expect, it } from 'vitest';
import { resolverConfiguracao } from '../configuracoes';
import {
  aplicarVariaveis,
  montarEmailNfd,
  montarParteSeguinte,
  type DadosEmailNfd,
  type NotaDoEmail,
} from './modelo-nfd';

const modelo = resolverConfiguracao('emailNfd', undefined).modelo;

function nota(extra: Partial<NotaDoEmail> = {}): NotaDoEmail {
  return {
    numero: 3000002,
    documento: 'nfd',
    tipo: 'avaria',
    nfOrigem: 2002,
    percentualDevolvido: 100,
    emissao: Date.UTC(2026, 8, 18, 15),
    motivo: 'DEVOLUCAO - PRODUTO TROCADO',
    observacoes: 'Caixas com lacre rompido.',
    itens: [
      {
        descricao: 'PRODUTO TESTE B',
        variacao: 'COR TESTE',
        quantidade: 225,
        unidade: 'PC',
        valor: 11283.75,
      },
    ],
    volumes: 75,
    especie: 'CAIXA',
    pesoBruto: 234,
    pallets: 2,
    valorCentavos: 1128375,
    anexos: { fotos: 4, comunicados: 0, danfe: true, xml: true },
    ...extra,
  };
}

function dados(extra: Partial<DadosEmailNfd> = {}): DadosEmailNfd {
  return {
    codigo: 'LAN-000123',
    // 18/09/2026 14:32 em Brasília.
    momento: Date.UTC(2026, 8, 18, 17, 32),
    usuario: 'Ana Souza',
    fornecedor: {
      razaoSocial: 'FORNECEDOR TESTE AVARIA LTDA',
      cnpj: '22333444000181',
      filial: 'Filial 3 – Brusque',
      comerciais: ['João Lima'],
    },
    notas: [nota()],
    partes: [{ danfes: 1, xmls: 1, fotos: 4, comunicados: 0, notas: [3000002] }],
    ambienteTestes: null,
    imagens: { logo: 'cid:logo', assinatura: 'cid:assinatura' },
    modelo,
    ...extra,
  };
}

describe('e-mail de NFD', () => {
  it('monta o e-mail de 1 nota como o protótipo', () => {
    const email = montarEmailNfd(dados(), 5);
    expect(email.assunto).toBe('NFD Avaria · FORNECEDOR TESTE AVARIA LTDA · 1 nota · R$ 11.283,75');
    expect(email.previa).toBe(
      '1 NFD de avaria lançada por Ana Souza · 225 peças · 75 volumes · 2 pallets · R$ 11.283,75',
    );
    expect(email.html).toContain('LAN-000123 · 18/09/2026 · 14:32');
    expect(email.html).toContain('NFD de Avaria');
    expect(email.html).toContain('CNPJ 22.333.444/0001-81');
    expect(email.html).toContain('Comercial: João Lima');
    expect(email.html).toContain(
      'Segue a nota de devolução de <b>FORNECEDOR TESTE AVARIA LTDA</b> lançada hoje.',
    );
    expect(email.html).toContain(
      'NF de origem <b>2002</b> · 100% devolvido · emitida em 18/09/2026',
    );
    expect(email.html).toContain('225 PC · PRODUTO TESTE B');
    expect(email.html).toContain(
      '75 caixas · 234,0 kg · 2 pallets · anexos: 4 fotos · DANFE · XML',
    );
    expect(email.html).toContain('src="cid:assinatura"');
    expect(email.html).not.toContain('Sem fotos');
    expect(email.texto).toContain('NFD 3.000.002 · Avaria · R$ 11.283,75');
  });

  it('na rejeição usa "NF rejeitada" e o número da NF no assunto', () => {
    const email = montarEmailNfd(
      dados({
        notas: [nota({ numero: 7745, documento: 'nf-venda', tipo: 'rejeicao', nfOrigem: null })],
      }),
      5,
    );
    expect(email.assunto).toBe(
      'NF rejeitada · FORNECEDOR TESTE AVARIA LTDA · NF 7.745 · R$ 11.283,75',
    );
    expect(email.previa).toMatch(/^NF de venda 7\.745 rejeitada inteira pela Havan · /);
    expect(email.html).toContain('NF de venda rejeitada inteira · emitida em');
  });

  it('na falta acrescenta a observação de falta e não avisa a falta de fotos', () => {
    const email = montarEmailNfd(
      dados({
        notas: [
          nota({ tipo: 'falta', anexos: { fotos: 0, comunicados: 0, danfe: true, xml: true } }),
        ],
      }),
      5,
    );
    expect(email.assunto.startsWith('NFD Falta ·')).toBe(true);
    expect(email.html).toContain('A nota fica arquivada');
    expect(email.html).not.toContain('Sem fotos');
  });

  it('acima do limite usa a tabela, mostra o subtotal por tipo e avisa as notas sem fotos', () => {
    const notas = [
      ...Array.from({ length: 4 }, (_, i) => nota({ numero: 4100000 + i })),
      nota({
        numero: 4100010,
        tipo: 'falta',
        anexos: { fotos: 0, comunicados: 0, danfe: true, xml: true },
      }),
      nota({
        numero: 5203,
        documento: 'nf-venda',
        tipo: 'rejeicao',
        anexos: { fotos: 0, comunicados: 0, danfe: true, xml: true },
      }),
    ];
    const email = montarEmailNfd(
      dados({
        notas,
        partes: [
          { danfes: 3, xmls: 3, fotos: 8, comunicados: 0, notas: [] },
          { danfes: 3, xmls: 3, fotos: 8, comunicados: 0, notas: [] },
        ],
      }),
      5,
    );
    expect(email.assunto.startsWith('Devoluções · FORNECEDOR TESTE AVARIA LTDA · 6 notas ·')).toBe(
      true,
    );
    expect(email.previa).toMatch(
      /^Parte 1 de 2 · 6 notas \(4 avarias, 1 falta, 1 rejeição\) lançadas por Ana Souza · R\$/,
    );
    expect(email.html).toContain('>NFD / NF</th>');
    expect(email.html).toContain('>Tipo</th>');
    expect(email.html).toContain('<b>Sem fotos:</b> NF 5.203');
    expect(email.html).toContain('<b>Em anexo:</b> 6 DANFEs · 6 XMLs · 16 fotos');
    expect(email.html).toContain('esta é a <b>parte 1 de 2</b>');
  });

  it('no ambiente de testes avisa o redirecionamento e marca o assunto', () => {
    const email = montarEmailNfd(
      dados({
        ambienteTestes: {
          destinatariosReais: ['devolucao@transben.com.br'],
          redirecionadoPara: ['testes@transben.com.br'],
        },
      }),
      5,
    );
    expect(email.assunto.startsWith('[TESTE] NFD Avaria')).toBe(true);
    expect(email.html).toContain('AMBIENTE DE TESTES');
    expect(email.html).toContain('Seria para: devolucao@transben.com.br');
  });

  it('escapa o que vem das notas', () => {
    const email = montarEmailNfd(
      dados({ notas: [nota({ observacoes: '<script>x</script>', especie: '<img src=x>' })] }),
      5,
    );
    expect(email.html).not.toContain('<img src=x>');
    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&lt;script&gt;');
  });

  it('monta a parte 2 como resposta na mesma conversa', () => {
    const base = dados({
      partes: [
        { danfes: 1, xmls: 1, fotos: 2, comunicados: 0, notas: [3000002] },
        { danfes: 0, xmls: 0, fotos: 2, comunicados: 0, notas: [3000002] },
      ],
    });
    const parte2 = montarParteSeguinte(base, 2, base.momento);
    expect(parte2.assunto).toBe(`Re: ${montarEmailNfd(base, 5).assunto}`);
    expect(parte2.previa).toBe('Parte 2 de 2 · continuação dos anexos da nota de devolução');
    expect(parte2.html).toContain('parte 2 de 2');
    expect(parte2.html).toContain('<b>Nesta parte:</b> 2 fotos (nota 3.000.002)');
    expect(parte2.html).toContain('Na parte 1: 1 DANFE · 1 XML · 2 fotos');
  });

  it('enviado depois, sem código de lançamento: só a data, "Enviado por" e a mensagem', () => {
    const email = montarEmailNfd(
      dados({ codigo: null, posterior: true, mensagem: 'Reenviando <conforme> pedido.' }),
      5,
    );
    expect(email.html).toContain('>18/09/2026 · 14:32</span>');
    expect(email.html).not.toContain('LAN-');
    expect(email.html).toContain('Enviado por <b');
    expect(email.html).toContain(
      'Segue a nota de devolução de <b>FORNECEDOR TESTE AVARIA LTDA</b>. Os',
    );
    expect(email.html).toContain('Reenviando &lt;conforme&gt; pedido.');
    expect(email.previa).toMatch(/^1 NFD de avaria enviada por Ana Souza/);
  });

  describe('visual simples', () => {
    it('monta 1 nota sem os quadros, sem "Lançado por", com NFO e os anexos no fim', () => {
      const cartoes = montarEmailNfd(dados(), 5);
      const email = montarEmailNfd(dados({ visual: 'simples' }), 5);
      expect(email.assunto).toBe(cartoes.assunto);
      expect(email.previa).toBe(cartoes.previa);
      expect(email.texto).toBe(cartoes.texto);
      expect(email.html).toContain('>LAN-000123 · 18/09/2026 · 14:32</td>');
      expect(email.html).toContain('NFD de Avaria');
      expect(email.html).toContain('1 nota · 225 peças · 75 volumes · 2 pallets · 234,0 kg');
      expect(email.html).toContain(
        'CNPJ 22.333.444/0001-81 · Filial 3 – Brusque · Comercial: João Lima',
      );
      expect(email.html).toContain('NFO 2002 · emitida em 18/09/2026');
      expect(email.html).toContain('<b>Motivo:</b> DEVOLUCAO - PRODUTO TROCADO</div>');
      expect(email.html).toContain('<b>Obs.:</b> Caixas com lacre rompido.');
      expect(email.html).toContain('225 PC · PRODUTO TESTE B · COR TESTE');
      expect(email.html).toContain('📎 Em anexo: 1 DANFE · 1 XML · 4 fotos');
      expect(email.html).not.toContain('Lançado por');
      expect(email.html).not.toContain('devolvido');
      expect(email.html).not.toContain('NF de origem');
      expect(email.html).not.toContain('class="kpi"');
      expect(email.html).not.toContain('anexos:');
    });

    it('acima do limite usa a tabela com o total, o subtotal na faixa e avisa sem fotos', () => {
      const notas = [
        ...Array.from({ length: 4 }, (_, i) => nota({ numero: 4100000 + i })),
        nota({
          numero: 4100010,
          tipo: 'falta',
          observacoes: 'Conferido duas vezes.',
          anexos: { fotos: 0, comunicados: 0, danfe: true, xml: true },
        }),
        nota({
          numero: 5203,
          documento: 'nf-venda',
          tipo: 'rejeicao',
          nfOrigem: null,
          anexos: { fotos: 0, comunicados: 0, danfe: true, xml: true },
        }),
      ];
      const email = montarEmailNfd(
        dados({
          visual: 'simples',
          notas,
          partes: [
            { danfes: 3, xmls: 3, fotos: 8, comunicados: 0, notas: [] },
            { danfes: 3, xmls: 3, fotos: 8, comunicados: 0, notas: [] },
          ],
        }),
        5,
      );
      expect(email.html).toContain('Devoluções · 4 avarias, 1 falta e 1 rejeição');
      expect(email.html).toContain('Avaria R$');
      expect(email.html).toContain('>Total</td>');
      expect(email.html).toContain('NFO 2002 · PRODUTO TESTE B · DEVOLUCAO - PRODUTO TROCADO');
      expect(email.html).toContain('rejeitada · PRODUTO TESTE B');
      expect(email.html).toContain('⚠️ Sem fotos: NF 5.203');
      expect(email.html).toContain('📎 Em anexo: 6 DANFEs · 6 XMLs · 16 fotos');
      expect(email.html).toContain('esta é a <b>parte 1 de 2</b>');
      expect(email.html).toContain('A nota fica arquivada');
      expect(email.html).toContain('NFD 4.100.010: Conferido duas vezes.');
      expect(email.html).not.toContain('>Tipo</th>');
    });

    it('mostra o tipo em cada cartão só quando há tipos diferentes', () => {
      const umTipo = montarEmailNfd(dados({ visual: 'simples' }), 5);
      expect(umTipo.html).not.toContain('font-size:11px;font-weight:bold;color:#B45309">Avaria');
      const misto = montarEmailNfd(
        dados({ visual: 'simples', notas: [nota(), nota({ numero: 3000003, tipo: 'falta' })] }),
        5,
      );
      expect(misto.html).toContain('font-size:11px;font-weight:bold;color:#B45309">Avaria');
      expect(misto.html).toContain('font-size:11px;font-weight:bold;color:#1D4ED8">Falta');
    });

    it('escapa o que vem das notas', () => {
      const email = montarEmailNfd(
        dados({
          visual: 'simples',
          notas: [nota({ observacoes: '<script>x</script>', especie: '<img src=x>' })],
        }),
        5,
      );
      expect(email.html).not.toContain('<img src=x>');
      expect(email.html).not.toContain('<script>');
      expect(email.html).toContain('&lt;script&gt;');
    });

    it('a parte 2 sai com o mesmo topo, sem a pílula', () => {
      const base = dados({
        visual: 'simples',
        partes: [
          { danfes: 1, xmls: 1, fotos: 2, comunicados: 0, notas: [3000002] },
          { danfes: 0, xmls: 0, fotos: 2, comunicados: 0, notas: [3000002] },
        ],
      });
      const parte2 = montarParteSeguinte(base, 2, base.momento);
      expect(parte2.html).toContain('>LAN-000123 · 18/09/2026 · 14:32</td>');
      expect(parte2.html).toContain('<b>Nesta parte:</b> 2 fotos (nota 3.000.002)');
    });
  });

  it('troca só as variáveis conhecidas', () => {
    expect(aplicarVariaveis('{a} e {b}', { a: '1' })).toBe('1 e {b}');
  });
});

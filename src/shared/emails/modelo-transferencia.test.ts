import { describe, expect, it } from 'vitest';
import { resolverConfiguracao } from '../configuracoes';
import { montarEmailReabertura, montarEmailVenda } from './modelo-movimentacoes';
import {
  montarEmailTransferencia,
  montarRespostaTransferencia,
  type TransferenciaDoEmail,
} from './modelo-transferencia';

const config = resolverConfiguracao('emailTransferencia', undefined);

const t: TransferenciaDoEmail = {
  codigo: 'TR-000124',
  fornecedor: { razaoSocial: 'Fiação Itajaí S.A.', cnpj: '44555666000181', comerciais: ['Marina'] },
  filial: 'Filial 2 – Itajaí',
  agendadaPara: '2026-10-10',
  motorista: 'Carlos Eduardo',
  frota: ['2856', '1365'],
  tipoFrete: 'Cortesia',
  freteCentavos: null,
  transportadora: 'Transben',
  pedido: '',
  pallets: 2,
  observacoes: '',
  notas: [
    {
      numero: 3191402,
      documento: 'nfd',
      tipo: 'avaria',
      nfOrigem: 66810,
      volumes: 3,
      pallets: 1,
      valorCentavos: 198540,
    },
    {
      numero: 3202880,
      documento: 'nfd',
      tipo: 'rejeicao',
      nfOrigem: null,
      volumes: 18,
      pallets: 1,
      valorCentavos: 2265090,
    },
  ],
};

const comum = {
  momento: Date.UTC(2026, 9, 7, 19, 35),
  usuario: 'Bruno Lima',
  mensagem: '',
  ambienteTestes: null,
  imagens: { logo: 'cid:logo', assinatura: null },
  rodape: 'Enviado pelo RMS · Controle de Devoluções Transben.',
};

describe('e-mail de transferência', () => {
  it('monta assunto, prévia, link e anexos', () => {
    const e = montarEmailTransferencia({
      ...comum,
      transferencia: t,
      anexos: { danfes: 2, xmls: 2, fotos: 7, comunicados: 1 },
      link: { url: 'https://rms/f/abc', expiraEm: Date.UTC(2026, 9, 16, 15) },
      modelo: config.modelo,
    });
    expect(e.assunto).toBe('Transferência TR-000124 · Fiação Itajaí S.A. · 2 NFDs · 10/10');
    expect(e.previa).toBe(
      '2 NFDs saem em 10/10 pela Filial 2 – Itajaí · frota 2856/1365 · 21 volumes · 2 pallets',
    );
    expect(e.html).toContain('A <b>Filial 2 – Itajaí</b> fará a entrega');
    expect(e.html).toContain('https://rms/f/abc');
    expect(e.html).toContain('2 DANFEs');
    expect(e.texto).toContain('16/10/2026');
  });

  it('sem filial usa a abertura própria e não tem link; assunto editado vale', () => {
    const e = montarEmailTransferencia({
      ...comum,
      ambienteTestes: { destinatariosReais: ['a@b.com'], redirecionadoPara: [] },
      transferencia: { ...t, filial: null },
      assunto: 'Meu assunto',
      anexos: { danfes: 0, xmls: 0, fotos: 0, comunicados: 0 },
      link: null,
      modelo: config.modelo,
    });
    expect(e.assunto).toBe('[TESTE] Meu assunto');
    expect(e.html).toContain('sai direto da Matriz');
    expect(e.html).not.toContain('Confirmar entrega');
  });

  it('respostas na conversa: reagendamento, cancelamento e entrega', () => {
    const base = {
      ...comum,
      transferencia: t,
      assuntoConversa: 'Transferência TR-000124 · Fiação Itajaí S.A. · 2 NFDs · 10/10',
      original: { momento: comum.momento, usuario: 'Bruno Lima' },
    };
    const re = montarRespostaTransferencia({
      ...base,
      evento: {
        tipo: 'reagendamento',
        de: '2026-10-10',
        para: '2026-10-14',
        motivo: 'filial pediu',
        trocouVeiculo: false,
      },
      textoAbertura: config.reagendamento.abertura,
    });
    expect(re.assunto).toBe('Re: Transferência TR-000124 · Fiação Itajaí S.A. · 2 NFDs · 10/10');
    expect(re.previa).toBe('Reagendada de 10/10 para 14/10 · motivo: filial pediu');
    expect(re.html).toContain('escreveu:');
    const cancel = montarRespostaTransferencia({
      ...base,
      evento: { tipo: 'cancelamento', motivo: 'sem veículo', notas: 2 },
      textoAbertura: config.cancelamento.abertura,
    });
    expect(cancel.previa).toMatch(/cancelada · motivo: sem veículo · 2 NFDs voltaram/);
    const entrega = montarRespostaTransferencia({
      ...base,
      evento: {
        tipo: 'entrega',
        entregueEm: '2026-10-10',
        recebedor: 'Juliana Pires',
        confirmacao: null,
        observacao: '',
        anexos: { canhotos: 1, comunicados: 2 },
      },
      textoAbertura: config.entrega.abertura,
    });
    expect(entrega.previa).toBe('Entregue em 10/10 · recebido por Juliana Pires');
    expect(entrega.html).toContain('1 canhoto assinado');
  });
});

describe('e-mails de venda e reabertura', () => {
  const nota = {
    numero: 3184052,
    documento: 'nfd' as const,
    tipo: 'avaria' as const,
    volumes: 12,
    valorCentavos: 1824050,
  };
  const forn = [{ razaoSocial: 'Têxtil Vale Azul Ltda', cnpj: '11222333000181', comerciais: [] }];

  it('venda', () => {
    const e = montarEmailVenda({
      ...comum,
      modelo: resolverConfiguracao('emailVenda', undefined).modelo,
      codigo: 'VEN-000031',
      fornecedores: forn,
      notas: [nota],
      venda: {
        motivo: 'Autorizada pelo fornecedor',
        valorCentavos: 1450000,
        data: '2026-10-10',
        numeroDocumento: 'NF 58.112',
        observacoes: '',
      },
    });
    expect(e.assunto).toMatch(/^Venda · Têxtil Vale Azul Ltda · 1 nota · R\$\s14\.500,00$/);
    expect(e.previa).toBe(
      '1 nota baixada para venda · motivo: autorizada pelo fornecedor · NF 58.112',
    );
  });

  it('reabertura', () => {
    const e = montarEmailReabertura({
      ...comum,
      modelo: resolverConfiguracao('emailReabertura', undefined).modelo,
      fornecedores: forn,
      notas: [
        {
          ...nota,
          fornecedor: forn[0].razaoSocial,
          anterior: 'devolvido',
          saidaEm: null,
          transferencia: 'TR-000118',
        },
      ],
      motivo: 'baixada por engano',
    });
    expect(e.assunto).toBe('Reabertura · NFD 3.184.052 · Têxtil Vale Azul Ltda');
    expect(e.previa).toBe('NFD 3.184.052 voltou para Pendente · baixada por engano');
    expect(e.html).toContain('TR-000118 continua no histórico');

    // Nomes dos status trocados no Painel Admin › Listas editáveis.
    const renomeado = montarEmailReabertura({
      ...comum,
      modelo: resolverConfiguracao('emailReabertura', undefined).modelo,
      fornecedores: forn,
      notas: [
        {
          ...nota,
          fornecedor: forn[0].razaoSocial,
          anterior: 'devolvido',
          saidaEm: null,
          transferencia: null,
        },
      ],
      motivo: 'baixada por engano',
      nomesStatus: {
        pendente: 'Aguardando',
        'em-transferencia': 'Em Transferência',
        devolvido: 'Entregue',
        venda: 'Venda',
        arquivada: 'Arquivada',
      },
    });
    expect(renomeado.previa).toBe('NFD 3.184.052 voltou para Aguardando · baixada por engano');
    expect(renomeado.html).toContain('Entregue');
    expect(renomeado.texto).toContain('antes: Entregue');
  });
});

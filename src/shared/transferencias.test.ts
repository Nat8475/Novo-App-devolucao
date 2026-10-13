import { describe, expect, it } from 'vitest';
import {
  avisoDoProtocolo,
  codigoTransferencia,
  conferirComprovante,
  conferirFrota,
  diaCurto,
  diaDaSemana,
  filtrosTransferenciasSchema,
  formatarFrota,
  hojeEmBrasilia,
  lerFrota,
  linhasDoProtocolo,
  novaTransferenciaSchema,
  proximosDias,
  tipoFreteExigeValor,
  transferenciaVencida,
  diaParaMs,
} from './transferencias';

describe('transferências: regras puras', () => {
  it('código, frota e datas', () => {
    expect(codigoTransferencia(124)).toBe('TR-000124');
    expect(lerFrota('2856 / 1365')).toEqual(['2856', '1365']);
    expect(formatarFrota(['3012', '1402', '1530', '1611'])).toBe('3012/1402/1530/1611');
    expect(conferirFrota(['1', '2', '3', '4', '5'])).toMatch(/no máximo 4/);
    expect(conferirFrota(['12'])).toMatch(/3 a 16/);
    expect(conferirFrota([])).toBeNull();
    expect(diaCurto('2026-10-09')).toBe('09/10');
    expect(diaDaSemana('2026-10-08')).toBe('Qui');
    expect(proximosDias('2026-10-30', 3)).toEqual(['2026-10-30', '2026-10-31', '2026-11-01']);
    // 02:00 UTC ainda é o dia anterior em Brasília.
    expect(hojeEmBrasilia(Date.parse('2026-10-10T02:00:00Z'))).toBe('2026-10-09');
  });

  it('vencida: em transferência com agendamento antes de hoje', () => {
    const agora = Date.parse('2026-10-10T15:00:00Z');
    const t = (dia: string) => ({
      status: 'em-transferencia' as const,
      agendadaPara: diaParaMs(dia),
    });
    expect(transferenciaVencida(t('2026-10-09'), agora)).toBe(true);
    expect(transferenciaVencida(t('2026-10-10'), agora)).toBe(false);
    expect(transferenciaVencida({ ...t('2026-10-01'), status: 'concluida' as const }, agora)).toBe(
      false,
    );
  });

  it('valida a nova transferência', () => {
    const ok = novaTransferenciaSchema.safeParse({
      notas: [1],
      tipoFrete: 'Tabela',
      agendadaPara: '2026-10-10',
      frota: ['2856', '', '1365'],
    });
    expect(ok.success && ok.data.frota).toEqual(['2856', '1365']);
    const semNotas = novaTransferenciaSchema.safeParse({
      notas: [],
      tipoFrete: 'Tabela',
      agendadaPara: '2026-10-10',
    });
    expect(semNotas.error?.issues[0].message).toBe('Escolha ao menos uma nota pendente.');
    const frota = novaTransferenciaSchema.safeParse({
      notas: [1],
      tipoFrete: 'Tabela',
      agendadaPara: '2026-10-10',
      frota: ['1', '2', '3', '4', '5'],
    });
    expect(frota.error?.issues[0].message).toMatch(/no máximo 4/);
    expect(tipoFreteExigeValor([{ nome: 'Valor', exigeValor: true }], 'Valor')).toBe(true);
    expect(tipoFreteExigeValor([{ nome: 'Valor', exigeValor: true }], 'Outro')).toBeNull();
  });

  it('filtros inválidos voltam ao padrão', () => {
    expect(filtrosTransferenciasSchema.parse({ aba: 'x', filialId: 'a' })).toMatchObject({
      aba: 'em-transferencia',
      filialId: undefined,
    });
  });

  it('comprovante: tipo e tamanho', () => {
    expect(conferirComprovante({ type: 'image/jpeg', size: 10 })).toBeNull();
    expect(conferirComprovante({ type: 'text/plain', size: 10 })).toMatch(/PDF ou imagem/);
    expect(conferirComprovante({ type: 'application/pdf', size: 0 })).toMatch(/vazio/);
  });

  it('protocolo: aviso de frotas ou datas diferentes e uma linha por veículo', () => {
    const lista = [
      {
        id: 1,
        frota: ['2856', '1365'],
        motorista: 'Carlos',
        agendadaPara: '2026-10-10',
        fornecedor: 'GALLO',
        nfds: [24305],
      },
      {
        id: 2,
        frota: ['2856', '1365'],
        motorista: 'Carlos',
        agendadaPara: '2026-10-10',
        fornecedor: 'FIAÇÃO',
        nfds: [1, 2],
      },
      {
        id: 3,
        frota: ['3012', '1402'],
        motorista: 'Rogério',
        agendadaPara: '2026-10-11',
        fornecedor: 'GALLO',
        nfds: [9],
      },
    ];
    expect(avisoDoProtocolo(lista.slice(0, 2))).toEqual({
      frotasDiferentes: false,
      datasDiferentes: false,
    });
    expect(avisoDoProtocolo(lista)).toEqual({ frotasDiferentes: true, datasDiferentes: true });
    expect(linhasDoProtocolo(lista)).toEqual([
      {
        frota: '2856/1365',
        motorista: 'Carlos',
        clientes: [
          { fornecedor: 'GALLO', nfds: [24305] },
          { fornecedor: 'FIAÇÃO', nfds: [1, 2] },
        ],
        transferencias: [1, 2],
      },
      {
        frota: '3012/1402',
        motorista: 'Rogério',
        clientes: [{ fornecedor: 'GALLO', nfds: [9] }],
        transferencias: [3],
      },
    ]);
  });
});

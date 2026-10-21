import { describe, expect, it } from 'vitest';
import {
  cargoTemPermissao,
  ehPermissao,
  ehSomenteLeitura,
  PERMISSOES,
  PERMISSOES_LEITURA,
  permissoesDoCargo,
  podeConceder,
  TODAS_PERMISSOES,
} from './permissoes';

describe('permissões', () => {
  it('tem as 19 permissões (16 dos requisitos + 2 do protótipo aprovado + relatórios, 20/10)', () => {
    expect(TODAS_PERMISSOES).toHaveLength(19);
    expect(PERMISSOES.exportar).toBe('Exportar dados');
  });

  it('reconhece só chaves existentes', () => {
    expect(ehPermissao('lancarNfd')).toBe(true);
    expect(ehPermissao('naoExiste')).toBe(false);
    expect(ehPermissao('toString')).toBe(false);
  });

  it('cargo comum só tem as permissões marcadas', () => {
    const cargo = { protegido: false, permissoes: ['consultar'] };
    expect(cargoTemPermissao(cargo, 'consultar')).toBe(true);
    expect(cargoTemPermissao(cargo, 'painelAdmin')).toBe(false);
  });

  it('cargo protegido (Administrador) tem todas', () => {
    const cargo = { protegido: true, permissoes: [] };
    expect(TODAS_PERMISSOES.every((p) => cargoTemPermissao(cargo, p))).toBe(true);
  });

  it('somente leitura = só permissões de consulta', () => {
    expect(PERMISSOES_LEITURA).toEqual(['consultar', 'exportar', 'publicarVisoes']);
    expect(ehSomenteLeitura(['consultar', 'exportar'])).toBe(true);
    expect(ehSomenteLeitura(['consultar', 'lancarNfd'])).toBe(false);
  });

  it('ninguém concede permissão que não tem', () => {
    expect(podeConceder(['gerenciarUsuarios', 'consultar'], ['consultar'])).toBe(true);
    expect(podeConceder(['gerenciarUsuarios'], ['consultar'])).toBe(false);
    expect(podeConceder(TODAS_PERMISSOES, TODAS_PERMISSOES)).toBe(true);
    const administrador = permissoesDoCargo({ protegido: true, permissoes: [] });
    expect(podeConceder(['gerenciarUsuarios', 'painelAdmin'], administrador)).toBe(false);
  });
});

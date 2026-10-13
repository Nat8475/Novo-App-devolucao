import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ehPermissao } from '@/shared/permissoes';

describe('migração do cargo Administrador', () => {
  it('cria o cargo protegido com permissões válidas', () => {
    const sql = readFileSync(
      new URL('../../../migrations/0001_cargo-administrador.sql', import.meta.url),
      'utf8',
    );
    const lista = sql.match(/'(\[.*\])'/)?.[1];
    expect(lista, 'lista de permissões no INSERT').toBeDefined();
    // O cargo protegido tem todas as permissões pelo código (cargoTemPermissao),
    // inclusive as criadas depois; a lista gravada só precisa ser válida.
    expect((JSON.parse(lista!) as string[]).every(ehPermissao)).toBe(true);
    expect(sql).toMatch(/true\s*\)/);
  });
});

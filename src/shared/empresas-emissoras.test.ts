import { describe, expect, it } from 'vitest';
import { resolverConfiguracao } from './configuracoes';
import { emailFixoSchema } from './emails-fixos';
import { empresaEmissoraSchema, empresasEmUso } from './empresas-emissoras';

describe('e-mails fixos', () => {
  it('exige ao menos um tipo e guarda na ordem padrão', () => {
    expect(
      emailFixoSchema.parse({ email: 'SAC@transben.com.br', tipos: ['venda', 'nfd'] }),
    ).toEqual({
      email: 'sac@transben.com.br',
      descricao: '',
      tipos: ['nfd', 'venda'],
      ativo: true,
    });
    expect(emailFixoSchema.safeParse({ email: 'sac@transben.com.br', tipos: [] }).success).toBe(
      false,
    );
  });
});

describe('empresas emissoras', () => {
  it('valida CNPJ e e-mail opcional', () => {
    const empresa = {
      razaoSocial: 'TB Transportes Rodoviários EIRELI',
      cnpj: '12.140.895/0001-49',
      cidade: 'Barra Velha',
      uf: 'SC',
    };
    expect(empresaEmissoraSchema.parse(empresa)).toMatchObject({
      cnpj: '12140895000149',
      email: '',
    });
    expect(empresaEmissoraSchema.safeParse({ ...empresa, email: 'x' }).success).toBe(false);
    expect(empresaEmissoraSchema.safeParse({ ...empresa, cnpj: '1' }).success).toBe(false);
  });

  it('uso nos documentos: padrão vazio e lista de empresas usadas', () => {
    const vazio = resolverConfiguracao('documentosEmpresas', undefined);
    expect(vazio.comunicado).toEqual({ timbrado: null, carimbo: null, local: null });
    expect(empresasEmUso(vazio)).toEqual([]);

    const uso = resolverConfiguracao('documentosEmpresas', {
      comunicado: { timbrado: 1, carimbo: 2, local: 2 },
      relatorios: { timbrado: 1 },
    });
    expect(empresasEmUso(uso)).toEqual([1, 2]);
  });
});

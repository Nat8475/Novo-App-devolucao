import { describe, expect, it } from 'vitest';
import { ajudaDaTela, TELAS_AJUDA } from './conteudo';

describe('ajuda: conteúdo por tela', () => {
  it('acha a ajuda pelo endereço, preferindo o caminho mais específico', () => {
    expect(ajudaDaTela('/lancamento')?.id).toBe('lancamento');
    expect(ajudaDaTela('/lancamento/manual')?.id).toBe('lancamento-manual');
    expect(ajudaDaTela('/notas')?.id).toBe('notas');
    expect(ajudaDaTela('/notas/42')?.id).toBe('nota');
    expect(ajudaDaTela('/transferencias/nova')?.id).toBe('transferencia-nova');
    expect(ajudaDaTela('/transferencias/7')?.id).toBe('transferencia');
    expect(ajudaDaTela('/painel-admin/usuarios')?.id).toBe('admin-usuarios');
    expect(ajudaDaTela('/painel-admin/retencao')?.id).toBe('admin');
    expect(ajudaDaTela('/nao-existe')).toBeNull();
  });

  it('cada tela e cada dica têm identificador único e texto', () => {
    const ids = TELAS_AJUDA.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    const dicas = TELAS_AJUDA.flatMap((t) => t.dicas ?? []).map((d) => d.id);
    expect(new Set(dicas).size).toBe(dicas.length);
    for (const tela of TELAS_AJUDA) {
      expect(tela.resumo.length).toBeGreaterThan(0);
      expect(tela.artigos.length).toBeGreaterThan(0);
    }
  });

  it('cobre todas as telas do menu', () => {
    for (const caminho of [
      '/lancamento',
      '/notas',
      '/transferencias',
      '/conferencia',
      '/dashboard',
      '/relatorios',
      '/fornecedores',
      '/filiais-e-comerciais',
      '/catalogo-de-produtos',
      '/lixeira',
      '/painel-admin',
    ]) {
      expect(ajudaDaTela(caminho), caminho).not.toBeNull();
    }
  });
});

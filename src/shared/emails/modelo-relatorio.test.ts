import { describe, expect, it } from 'vitest';
import { montarEmailRelatorio, type DadosEmailRelatorio } from './modelo-relatorio';

const dados: DadosEmailRelatorio = {
  momento: Date.UTC(2026, 9, 1, 10, 30),
  ambienteTestes: null,
  logo: 'cid:logo',
  rodape: 'RMS · Controle de Devoluções Transben',
  titulo: 'Mensal · setembro/2026',
  nome: 'Relatório mensal',
  periodo: 'setembro/2026',
  alcance: 'Todos os fornecedores · todas as filiais',
  indicadores: [
    ['42', 'Lançadas'],
    ['40', 'Saídas'],
    ['3,5 d', 'Tempo médio'],
    ['7', 'Pendentes no fim'],
  ],
  arquivo: 'Mensal - setembro-2026.pdf',
  modelo: { assunto: 'Relatório {relatorio}', abertura: 'Segue o relatório de {data}.' },
};

describe('e-mail do relatório', () => {
  it('desenho dos alertas: logo, nome, período, números e o PDF anexo', () => {
    const e = montarEmailRelatorio(dados);
    expect(e.assunto).toBe('Relatório Mensal · setembro/2026');
    expect(e.previa).toBe('Relatório mensal · setembro/2026');
    expect(e.html).toContain('src="cid:logo"');
    expect(e.html).toContain('>Relatório<');
    expect(e.html).toContain('Relatório mensal');
    expect(e.html).toContain('setembro/2026');
    expect(e.html).toContain('Todos os fornecedores · todas as filiais');
    expect(e.html).toContain('class="kpi"');
    expect(e.html).toContain('>Pendentes no fim<');
    expect(e.html).toContain('Segue o relatório de 01/10/2026.');
    expect(e.html).toContain('PDF anexo: Mensal - setembro-2026.pdf');
    expect(e.texto).toContain('Lançadas: 42');
    expect(e.texto).toContain('PDF anexo: Mensal - setembro-2026.pdf');
  });

  it('escapa o que vem do cadastro e marca o ambiente de testes', () => {
    const e = montarEmailRelatorio({
      ...dados,
      alcance: 'A & B <filial>',
      ambienteTestes: { destinatariosReais: ['a@b.com'], redirecionadoPara: ['t@b.com'] },
    });
    expect(e.html).toContain('A &amp; B &lt;filial&gt;');
    expect(e.assunto).toBe('[TESTE] Relatório Mensal · setembro/2026');
    expect(e.texto).toMatch(/^AMBIENTE DE TESTES/);
  });
});

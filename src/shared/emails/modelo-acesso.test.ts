import { describe, expect, it } from 'vitest';
import { montarEmailAcesso, type DadosEmailAcesso } from './modelo-acesso';

const dados: DadosEmailAcesso = {
  momento: Date.UTC(2026, 9, 10, 17, 12),
  ambienteTestes: null,
  logo: 'cid:logo',
  email: 'lucas.gomes@transben.com.br',
  cargo: 'Conferência',
  liberadoPor: 'Natã Barbosa',
  endereco: 'https://rms.transben.com.br/',
};

describe('e-mail de acesso liberado', () => {
  it('segue o protótipo: assunto, prévia, quem liberou, dados e botão para o sistema', () => {
    const e = montarEmailAcesso(dados);
    expect(e.assunto).toBe('Seu acesso ao RMS Transben foi liberado');
    expect(e.previa).toBe('Entre com a sua conta Google lucas.gomes@transben.com.br');
    expect(e.html).toContain('ACESSO · 10/10/2026 · 14:12');
    expect(e.html).toContain('Acesso liberado');
    expect(e.html).toContain('Natã Barbosa liberou o seu acesso');
    expect(e.html).toContain('Conferência');
    expect(e.html).toContain('>rms.transben.com.br<');
    expect(e.html).toContain('href="https://rms.transben.com.br/"');
    expect(e.html).toContain('Entrar com Google');
    expect(e.texto).toContain('Endereço: https://rms.transben.com.br/');
    expect(e.texto).toContain('Se você não esperava este acesso, avise o administrador.');
  });

  it('escapa o que vem do cadastro', () => {
    const e = montarEmailAcesso({ ...dados, cargo: '<b>Chefe</b>', liberadoPor: 'A & B' });
    expect(e.html).toContain('&lt;b&gt;Chefe&lt;/b&gt;');
    expect(e.html).toContain('A &amp; B liberou');
  });

  it('no ambiente de testes, marca o assunto e mostra para quem iria', () => {
    const e = montarEmailAcesso({
      ...dados,
      ambienteTestes: {
        destinatariosReais: ['lucas.gomes@transben.com.br'],
        redirecionadoPara: ['testes@transben.com.br'],
      },
    });
    expect(e.assunto).toBe('[TESTE] Seu acesso ao RMS Transben foi liberado');
    expect(e.html).toContain('AMBIENTE DE TESTES');
    expect(e.texto).toMatch(/^AMBIENTE DE TESTES/);
  });
});

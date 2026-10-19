import { describe, expect, it } from 'vitest';
import {
  base64EmLinhas,
  codificarCabecalho,
  dividirEmPartes,
  enderecoComNome,
  fimDaMensagem,
  inicioDaMensagem,
  paraBase64,
  parteDeAnexo,
  tamanhoParteDeAnexo,
} from './mime';

function decodificarCabecalho(valor: string): string {
  return valor
    .split('\r\n ')
    .map((palavra) => {
      const m = /^=\?UTF-8\?B\?(.*)\?=$/.exec(palavra);
      if (!m) return palavra;
      return new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)));
    })
    .join('');
}

describe('MIME', () => {
  it('codifica o assunto com acentos sem cortar letras', () => {
    const assunto = 'NFD Avaria · Têxtil Vale Azul Ltda · 2 notas · R$ 29.524,25 · confecções';
    const codificado = codificarCabecalho(assunto);
    expect(codificado).toMatch(/^=\?UTF-8\?B\?/);
    for (const linha of codificado.split('\r\n')) expect(linha.length).toBeLessThanOrEqual(78);
    expect(decodificarCabecalho(codificado)).toBe(assunto);
  });

  it('deixa o assunto sem acentos como está e tira quebras de linha', () => {
    expect(codificarCabecalho('NFD Falta\r\nBcc: x@y')).toBe('NFD Falta Bcc: x@y');
  });

  it('põe o nome do remetente entre aspas', () => {
    expect(enderecoComNome('RMS Transben', 'a@b.com')).toBe('"RMS Transben" <a@b.com>');
    expect(enderecoComNome('Devoluções', 'a@b.com')).toMatch(/^=\?UTF-8\?B\?.+\?= <a@b\.com>$/);
  });

  it('calcula o tamanho da parte de anexo sem codificar', () => {
    for (const bytes of [0, 1, 56, 57, 58, 1000, 123_457]) {
      const anexo = { nome: 'TR-000002-canhoto-recebido ção.jpg', tipo: 'image/jpeg' };
      const base64 = paraBase64(new Uint8Array(bytes).fill(7));
      const real = new TextEncoder().encode(parteDeAnexo('rms_sep', { ...anexo, base64 })).length;
      expect(tamanhoParteDeAnexo('rms_sep', anexo, bytes)).toBe(real);
    }
  });

  it('quebra o base64 em linhas de 76', () => {
    const b64 = paraBase64(new Uint8Array(200).fill(65));
    const linhas = base64EmLinhas(b64).split('\r\n');
    expect(linhas[0]).toHaveLength(76);
    expect(linhas.join('')).toBe(b64);
  });

  it('monta a mensagem com texto, HTML, imagens e anexos', () => {
    const inicio = inicioDaMensagem(
      {
        de: { nome: 'RMS Transben', email: 'envio@transben.com.br' },
        para: ['a@transben.com.br'],
        copia: ['b@transben.com.br'],
        assunto: 'Re: NFD Avaria',
        messageId: '<1@rms>',
        emResposta: '<0@rms>',
        raiz: '<0@rms>',
      },
      {
        texto: 'olá',
        html: '<p>olá</p>',
        imagens: [{ cid: 'logo', tipo: 'image/png', base64: 'AAAA', nome: 'logo.png' }],
      },
      'rms_sep',
    );
    const mensagem =
      inicio +
      parteDeAnexo('rms_sep', {
        nome: 'NFD 1.xml',
        tipo: 'application/xml',
        base64: paraBase64(new TextEncoder().encode('<x/>')),
      }) +
      fimDaMensagem('rms_sep');
    expect(mensagem).toContain('Cc: b@transben.com.br\r\n');
    expect(mensagem).toContain('In-Reply-To: <0@rms>\r\nReferences: <conversa.0@rms> <0@rms>\r\n');
    expect(mensagem).toContain('Content-Type: multipart/mixed; boundary="rms_sep"');
    expect(mensagem).toContain('Content-ID: <logo>');
    expect(mensagem).toContain('Content-Disposition: attachment; filename="NFD 1.xml"');
    expect(mensagem.endsWith('--rms_sep--\r\n')).toBe(true);
    // Cada abertura de parte vem depois de uma quebra de linha.
    expect(mensagem.split('--rms_sep\r\n')).toHaveLength(3);
  });

  it('divide os anexos pelo tamanho, na ordem', () => {
    const anexos = [6, 6, 6, 20, 1].map((tamanho, i) => ({ i, tamanho }));
    expect(dividirEmPartes(anexos, 12).map((p) => p.map((a) => a.i))).toEqual([
      [0, 1],
      [2],
      [3],
      [4],
    ]);
    expect(dividirEmPartes([], 10)).toEqual([[]]);
  });
});

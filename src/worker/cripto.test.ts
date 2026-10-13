import { describe, expect, it } from 'vitest';
import {
  chaveCriptografiaValida,
  cifrar,
  decifrar,
  ErroCriptografia,
  gerarChaveCriptografia,
} from './cripto';

describe('criptografia das chaves de integração', () => {
  it('cifra e decifra; o texto não aparece no valor guardado', async () => {
    const chave = gerarChaveCriptografia();
    const guardado = await cifrar('minha-api-key-7F3A', chave);
    expect(guardado).not.toContain('minha-api-key');
    expect(await decifrar(guardado, chave)).toBe('minha-api-key-7F3A');
    // Cada vez com um vetor diferente.
    expect(await cifrar('minha-api-key-7F3A', chave)).not.toBe(guardado);
  });

  it('sem a chave do servidor, ou com outra, avisa', async () => {
    await expect(cifrar('x', undefined)).rejects.toBeInstanceOf(ErroCriptografia);
    const guardado = await cifrar('x', gerarChaveCriptografia());
    await expect(decifrar(guardado, gerarChaveCriptografia())).rejects.toThrow(/Cadastre a chave/);
  });
});

describe('chave do servidor com sobras do terminal', () => {
  it('aceita a chave com quebra de linha, e a tela sabe dizer quando é inválida', async () => {
    const chave = gerarChaveCriptografia();
    expect(chaveCriptografiaValida(`${chave}\r\n`)).toBe(true);
    expect(chaveCriptografiaValida(`${String.fromCharCode(0xfeff)}${chave}\n`)).toBe(true);
    expect(chaveCriptografiaValida('curta')).toBe(false);
    expect(chaveCriptografiaValida(undefined)).toBe(false);
    const guardado = await cifrar('x', `${chave}\r\n`);
    expect(await decifrar(guardado, chave)).toBe('x');
  });

  it('diferencia chave faltando de chave inválida', async () => {
    await expect(cifrar('x', undefined)).rejects.toThrow(/Falta a chave/);
    await expect(cifrar('x', 'curta')).rejects.toThrow(/não tem 32 bytes/);
  });
});

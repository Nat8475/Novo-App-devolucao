import { Hono } from 'hono';
import { relatoErroTelaSchema } from '@/shared/erros';
import { emSegundoPlano, registrarErro } from '../erros';
import type { AppEnv } from '../tipos';
import { validarJson } from '../validacao';

/**
 * Erros das telas (tela "Algo deu errado", rodada 7): o navegador relata e recebe o código
 * para o suporte. Exige login, como toda a API: ninguém de fora enche o GitHub de issues.
 */
export const rotasErros = new Hono<AppEnv>().post(
  '/',
  validarJson(relatoErroTelaSchema),
  async (c) => {
    const relato = c.req.valid('json');
    const { codigo, envio } = registrarErro(c.env, c.req.url, {
      origem: 'tela',
      mensagem: relato.mensagem,
      pilha: relato.pilha,
      componentes: relato.componentes,
      onde: relato.tela,
      usuarioId: c.get('usuario')?.id,
      navegador: c.req.header('user-agent')?.slice(0, 300),
    });
    emSegundoPlano(c, envio);
    return c.json({ codigo }, 201);
  },
);

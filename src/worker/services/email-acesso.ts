import { montarEmailAcesso } from '@/shared/emails/modelo-acesso';
import type { Db } from '../db/cliente';
import { registrarErro } from '../erros';
import type { AppEnv } from '../tipos';
import { enviarEmailDoSistema } from './alertas';
import type { Usuario } from './emails-mensagens';
import { enderecoLocal } from './gmail';

type Bindings = AppEnv['Bindings'];

/**
 * E-mail "Acesso liberado" ao cadastrar um usuário (design: rodada 6). Quem cadastrou fica como
 * autor: se o e-mail não sair, o aviso de "e-mail com falha" chega para ele. O e-mail nunca
 * impede o cadastro; um erro inesperado vai para o registro de erros.
 */
export async function enviarEmailAcesso(
  db: Db,
  env: Bindings,
  d: { email: string; cargo: string; autor: Usuario; url: string },
  fetcher: typeof fetch = fetch,
) {
  try {
    return await enviarEmailDoSistema(
      db,
      env,
      'acesso',
      d.autor,
      [d.email],
      (comum) =>
        montarEmailAcesso({
          ambienteTestes: comum.ambienteTestes,
          logo: comum.logo,
          momento: Date.now(),
          email: d.email,
          cargo: d.cargo,
          liberadoPor: d.autor.nome || d.autor.email,
          endereco: `${new URL(d.url).origin}/`,
        }),
      fetcher,
      enderecoLocal(d.url),
    );
  } catch (erro) {
    void registrarErro(env, d.url, {
      origem: 'api',
      mensagem: erro instanceof Error ? `${erro.name}: ${erro.message}` : String(erro),
      pilha: erro instanceof Error ? erro.stack : undefined,
      onde: 'e-mail de acesso liberado',
    }).envio.catch(() => null);
    return null;
  }
}

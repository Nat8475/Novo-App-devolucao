import { z } from 'zod';
import { emailSchema } from './emails';

/** Situação exibida na lista de usuários (rodada 3c). */
export type SituacaoUsuario = 'ativo' | 'desativado' | 'convite-pendente';

/** Ativo que nunca entrou ainda aparece como "Convite pendente". */
export function situacaoUsuario(u: {
  ativo: boolean;
  ultimoAcessoEm: Date | string | number | null;
}): SituacaoUsuario {
  if (!u.ativo) return 'desativado';
  return u.ultimoAcessoEm == null ? 'convite-pendente' : 'ativo';
}

export const ROTULOS_SITUACAO: Record<SituacaoUsuario, string> = {
  ativo: 'Ativo',
  desativado: 'Desativado',
  'convite-pendente': 'Convite pendente',
};

const cargoId = z.number({ error: 'Escolha o cargo.' }).int().positive('Escolha o cargo.');

/** Cadastro de usuário: só e-mail da conta Google e cargo (nome e foto vêm no 1º acesso). */
export const novoUsuarioSchema = z.object({
  email: emailSchema,
  cargoId,
});

export const alteracaoUsuarioSchema = z
  .object({ cargoId, ativo: z.boolean() })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'Nada para alterar.');

export type NovoUsuario = z.infer<typeof novoUsuarioSchema>;
export type AlteracaoUsuario = z.infer<typeof alteracaoUsuarioSchema>;

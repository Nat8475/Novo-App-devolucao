import { z } from 'zod';
import { ehPermissao, type Permissao } from './permissoes';

/** Cadastro e edição de cargo (requisitos §5.2; rodada 3c). */
export const cargoSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, 'O nome precisa ter pelo menos 2 letras.')
    .max(40, 'Use no máximo 40 caracteres.'),
  permissoes: z
    .array(z.string().refine(ehPermissao, 'Permissão desconhecida.'))
    .transform((lista) => [...new Set(lista)] as Permissao[]),
});

export type DadosCargo = z.infer<typeof cargoSchema>;

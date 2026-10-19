import { z } from 'zod';

/**
 * Organização do menu para todos (requisitos §17; rodada 7, "Organização do menu"): ordem dos
 * grupos e dos itens, nomes dos grupos e itens ocultos. Vai na configuração `organizacaoMenu`.
 * Sem grupos gravados, vale o menu padrão (`src/client/app/navegacao.ts`).
 */

/** Telas que não podem sumir do menu: sem elas, o Admin perde o caminho para desfazer. */
export const NAO_OCULTAVEIS = ['/painel-admin'];

const caminho = z.string().regex(/^\/[a-z0-9-]+$/, 'Item do menu inválido.');

export const organizacaoMenuSchema = z
  .object({
    grupos: z
      .array(
        z.object({
          id: z.string().regex(/^[a-z0-9-]{1,40}$/, 'Grupo do menu inválido.'),
          titulo: z
            .string()
            .trim()
            .min(1, 'Dê um nome a cada grupo do menu.')
            .max(30, 'O nome do grupo pode ter até 30 caracteres.'),
          itens: z.array(caminho).max(60),
        }),
      )
      .max(20, 'Use no máximo 20 grupos.')
      .default([]),
    ocultos: z.array(caminho).max(60).default([]),
  })
  .superRefine((org, ctx) => {
    const ids = org.grupos.map((g) => g.id);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: 'custom', message: 'Dois grupos do menu com o mesmo código.' });
    }
    const itens = org.grupos.flatMap((g) => g.itens);
    if (new Set(itens).size !== itens.length) {
      ctx.addIssue({ code: 'custom', message: 'Um item aparece em dois grupos do menu.' });
    }
    if (org.ocultos.some((c) => NAO_OCULTAVEIS.includes(c))) {
      ctx.addIssue({ code: 'custom', message: 'O Painel Admin não pode ser ocultado.' });
    }
  });

export type OrganizacaoMenu = z.infer<typeof organizacaoMenuSchema>;

/** Código do grupo a partir do nome: "Operação" → "operacao". */
export function idGrupo(titulo: string): string {
  return (
    titulo
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'grupo'
  );
}

type GrupoBase<I> = { titulo: string; itens: I[] };

/**
 * Aplica a organização ao menu padrão. Itens que a organização não cita (telas novas, que
 * chegaram depois de o Admin salvar) entram no fim do grupo padrão delas, ou num grupo com o
 * nome padrão no fim; itens que não existem mais são ignorados. Ocultos saem; grupos vazios
 * também. Devolve cada grupo com o seu código.
 */
export function organizarMenu<I extends { caminho: string }>(
  padrao: readonly GrupoBase<I>[],
  org: OrganizacaoMenu,
): (GrupoBase<I> & { id: string })[] {
  const porCaminho = new Map(padrao.flatMap((g) => g.itens.map((i) => [i.caminho, i] as const)));
  const grupos: (GrupoBase<I> & { id: string })[] = org.grupos.map((g) => ({
    id: g.id,
    titulo: g.titulo,
    itens: g.itens.flatMap((c) => porCaminho.get(c) ?? []),
  }));

  const citados = new Set(org.grupos.flatMap((g) => g.itens));
  for (const grupoPadrao of padrao) {
    const id = idGrupo(grupoPadrao.titulo);
    const faltam = grupoPadrao.itens.filter((i) => !citados.has(i.caminho));
    if (!faltam.length) continue;
    const destino = grupos.find((g) => g.id === id);
    if (destino) destino.itens.push(...faltam);
    else grupos.push({ id, titulo: grupoPadrao.titulo, itens: faltam });
  }

  const ocultos = new Set(org.ocultos);
  return grupos
    .map((g) => ({ ...g, itens: g.itens.filter((i) => !ocultos.has(i.caminho)) }))
    .filter((g) => g.itens.length > 0);
}

/** Organização que reproduz o menu padrão (ponto de partida da tela do Admin). */
export function organizacaoDoPadrao(
  padrao: readonly GrupoBase<{ caminho: string }>[],
  ocultos: string[] = [],
): OrganizacaoMenu {
  return {
    grupos: padrao.map((g) => ({
      id: idGrupo(g.titulo),
      titulo: g.titulo,
      itens: g.itens.map((i) => i.caminho),
    })),
    ocultos,
  };
}

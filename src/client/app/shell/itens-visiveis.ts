import { Bell } from 'lucide-react';
import { organizarMenu, type OrganizacaoMenu } from '@/shared/organizacao-menu';
import type { Permissao } from '@/shared/permissoes';
import { itensMenu, menu, type GrupoMenu, type ItemMenu } from '../navegacao';

/**
 * Organização do menu para todos (Painel Admin › Organização do menu). Chega pela API
 * (`/api/sistema`, ver `features/sistema/usar-sistema.ts`); até lá vale o menu padrão.
 */
let organizacaoAtual: OrganizacaoMenu = { grupos: [], ocultos: [] };

export function definirOrganizacaoMenu(organizacao: OrganizacaoMenu) {
  organizacaoAtual = organizacao;
}

/**
 * Grupos do menu na ordem e com os nomes do Admin, sem os itens ocultos para todos e só com
 * os que o usuário pode ver. Os favoritos de cada um ficam à parte, no topo.
 */
export function gruposVisiveis(
  permissoes: readonly Permissao[],
  organizacao: OrganizacaoMenu = organizacaoAtual,
): GrupoMenu[] {
  return organizarMenu(menu, organizacao)
    .map(({ titulo, itens }) => ({
      titulo,
      itens: itens.filter((item) => podeVer(item, permissoes)),
    }))
    .filter((grupo) => grupo.itens.length > 0);
}

function podeVer(item: ItemMenu, permissoes: readonly Permissao[]) {
  return !item.permissoes || item.permissoes.some((p) => permissoes.includes(p));
}

function ocultoParaTodos(item: ItemMenu, organizacao: OrganizacaoMenu) {
  return organizacao.ocultos.includes(item.caminho);
}

/** Avisos do usuário (central de notificações, requisitos §11.3): todos veem os seus. */
export const itemAvisos: ItemMenu = {
  titulo: 'Avisos',
  tituloCurto: 'Avisos',
  caminho: '/avisos',
  icone: Bell,
  fase: 3,
};

/**
 * Abas da barra de baixo do celular (rodada 7, `4-celular-consulta.html`): o que o celular
 * consulta (design.md §14), só as que o usuário pode ver.
 */
export function abasVisiveis(
  permissoes: readonly Permissao[],
  organizacao: OrganizacaoMenu = organizacaoAtual,
): ItemMenu[] {
  const doMenu = ['/notas', '/transferencias', '/conferencia']
    .map((caminho) => itensMenu.find((item) => item.caminho === caminho))
    .filter(
      (item): item is ItemMenu =>
        Boolean(item) && podeVer(item!, permissoes) && !ocultoParaTodos(item!, organizacao),
    );
  return [...doMenu, itemAvisos];
}

/**
 * Telas sem a barra de abas: o lançamento no coletor tem os botões dele no rodapé (rodada 8) e a
 * nota em página inteira ocupa a tela (rodada 7, "Detalhe da nota").
 */
export function mostraAbas(caminho: string): boolean {
  return !/^\/(lancamento|notas\/[^/]+)(\/|$)/.test(caminho);
}

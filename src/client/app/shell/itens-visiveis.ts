import { Bell } from 'lucide-react';
import type { Permissao } from '@/shared/permissoes';
import { itensMenu, menu, type ItemMenu } from '../navegacao';

/** Grupos do menu só com os itens que o usuário pode ver. */
export function gruposVisiveis(permissoes: readonly Permissao[]) {
  return menu
    .map((grupo) => ({
      ...grupo,
      itens: grupo.itens.filter((item) => podeVer(item, permissoes)),
    }))
    .filter((grupo) => grupo.itens.length > 0);
}

function podeVer(item: ItemMenu, permissoes: readonly Permissao[]) {
  return !item.permissoes || item.permissoes.some((p) => permissoes.includes(p));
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
export function abasVisiveis(permissoes: readonly Permissao[]): ItemMenu[] {
  const doMenu = ['/notas', '/transferencias', '/conferencia']
    .map((caminho) => itensMenu.find((item) => item.caminho === caminho))
    .filter((item): item is ItemMenu => Boolean(item) && podeVer(item!, permissoes));
  return [...doMenu, itemAvisos];
}

/**
 * Telas sem a barra de abas: o lançamento no coletor tem os botões dele no rodapé (rodada 8) e a
 * nota em página inteira ocupa a tela (rodada 7, "Detalhe da nota").
 */
export function mostraAbas(caminho: string): boolean {
  return !/^\/(lancamento|notas\/[^/]+)(\/|$)/.test(caminho);
}

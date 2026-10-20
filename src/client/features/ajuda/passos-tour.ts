/**
 * Passos do tour do primeiro acesso (rodada 7, telas 1 e 2). Cada passo destaca o primeiro
 * elemento visível que casar com `alvo`; se não houver nenhum (tela diferente, sem permissão,
 * celular), o passo é pulado.
 * As partes da tela usam `data-tour="…"`; as do shell usam atributos que já existem nele.
 */
export type PassoTour = { id: string; alvo: string; titulo: string; texto: string };

export const PASSOS_TOUR: PassoTour[] = [
  {
    id: 'menu',
    alvo: 'nav[aria-label="Menu principal"]',
    titulo: 'O menu',
    texto:
      'Daqui você chega a cada área: Operação, Gestão, Cadastros e Sistema. Só aparece o que o seu cargo permite.',
  },
  {
    id: 'leitura',
    alvo: '[data-tour="leitura"]',
    titulo: 'Leia o código de barras',
    texto:
      'Aponte o leitor para o código do DANFE impresso. A nota entra na lista na hora, com fornecedor, itens e valores. Sem leitor? Clique na câmera ou digite a chave.',
  },
  {
    id: 'notas-visoes',
    alvo: '[data-tour="notas-visoes"]',
    titulo: 'Notas por situação',
    texto:
      'As abas separam pendentes, paradas, em transferência e arquivadas. Filtre do seu jeito e use "Salvar visão" para guardar.',
  },
  {
    id: 'busca',
    alvo: '[aria-keyshortcuts="Control+K"]',
    titulo: 'Busca rápida',
    texto: 'Procure uma NFD, fornecedor, chave ou tela de qualquer lugar. Atalho: Ctrl K.',
  },
  {
    id: 'notificacoes',
    alvo: 'button[aria-label="Notificações"]',
    titulo: 'Notificações',
    texto:
      'O sininho avisa o que pede a sua atenção: NFD nova, e-mail com falha, prazo vencendo, menções.',
  },
  {
    id: 'ajuda',
    alvo: '[data-tour="ajuda"]',
    titulo: 'Ajuda',
    texto:
      'Explica como usar a tela em que você está. Por aqui você também revê este tour quando quiser.',
  },
];

/** Primeiro elemento visível que casa com o seletor (o shell tem versões ocultas por tamanho). */
export function alvoVisivel(seletor: string): HTMLElement | null {
  for (const elemento of document.querySelectorAll<HTMLElement>(seletor)) {
    if (elemento.getClientRects().length > 0) return elemento;
  }
  return null;
}

/** Passos com o elemento presente agora na tela. */
export const passosDisponiveis = () => PASSOS_TOUR.filter((p) => alvoVisivel(p.alvo));

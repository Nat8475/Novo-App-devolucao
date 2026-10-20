import type { ReactNode } from 'react';
import { nomeCurto, useSistemaPublico } from '@/client/features/sistema/usar-sistema';
import { useSaude } from '@/client/lib/usar-saude';

/**
 * Tela dividida do login e das telas de acesso (rodada 7, "acesso e erros"):
 * painel azul com a marca à esquerda e o conteúdo à direita. Logo, nome e imagem de fundo vêm
 * da identidade do Painel Admin (`/api/sistema/publico`).
 */
export function LayoutAcesso({ children }: { children: ReactNode }) {
  const { data: saude } = useSaude();
  const { data: sistema } = useSistemaPublico();
  const ambiente = saude?.ambiente === 'testes' ? 'ambiente de testes' : 'ambiente de produção';
  const identidade = sistema?.identidade;

  return (
    <div className="grid min-h-dvh bg-surface md:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
      <aside className="relative isolate flex flex-col justify-between overflow-hidden border-y-4 border-red bg-navy px-6 py-8 text-white md:px-18 md:py-11">
        {identidade?.imagemLogin && (
          <img
            src={identidade.imagemLogin}
            alt=""
            className="absolute inset-0 -z-10 size-full object-cover opacity-25"
          />
        )}
        <img
          src={identidade?.logo ?? '/marca/logo.png'}
          alt={nomeCurto(identidade?.nome)}
          className="h-14 w-fit max-w-full rounded-m bg-white object-contain px-4 py-2 md:h-16"
          height={64}
        />
        <div className="my-10 max-w-md">
          <p className="t-display text-[clamp(2.5rem,5vw,4.2rem)] leading-[0.95]">
            Controle de devoluções
          </p>
          <p className="mt-4 text-sideink">
            Lançamento de NFDs, transferências para as filiais e devolução aos fornecedores, num só
            lugar.
          </p>
        </div>
        <p className="text-[0.84rem] text-sidemut">
          {nomeCurto(identidade?.nome)} · {ambiente}
        </p>
      </aside>
      <main className="flex items-center px-6 py-10 md:px-25">
        <div className="w-full max-w-110">{children}</div>
      </main>
    </div>
  );
}

/** Botão "Entrar com Google" (link para o início do login na API). */
export function BotaoGoogle({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="flex h-12 w-full items-center justify-center gap-3 rounded-m border-(length:--border_w) border-navy bg-surface font-semibold text-navy no-underline transition-colors duration-(--dur-fast) hover:bg-surface2"
    >
      <img src="/marca/google.svg" alt="" className="size-5" width={20} height={20} />
      {children}
    </a>
  );
}

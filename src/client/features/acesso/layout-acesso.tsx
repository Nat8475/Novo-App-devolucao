import type { ReactNode } from 'react';
import { useSaude } from '@/client/lib/usar-saude';

/**
 * Tela dividida do login e das telas de acesso (rodada 7, "acesso e erros"):
 * painel azul com a marca à esquerda e o conteúdo à direita.
 */
export function LayoutAcesso({ children }: { children: ReactNode }) {
  const { data: saude } = useSaude();
  const ambiente = saude?.ambiente === 'testes' ? 'ambiente de testes' : 'ambiente de produção';

  return (
    <div className="grid min-h-dvh bg-surface md:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
      <aside className="relative flex flex-col justify-between border-y-4 border-red bg-navy px-6 py-8 text-white md:px-18 md:py-11">
        <img
          src="/marca/logo.png"
          alt="Transben"
          className="h-14 w-fit rounded-m bg-white px-4 py-2 md:h-16"
          width={263}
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
        <p className="text-[0.84rem] text-sidemut">RMS Transben · {ambiente}</p>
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

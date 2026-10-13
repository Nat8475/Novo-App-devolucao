import { useSaude } from '@/client/lib/usar-saude';

/**
 * Tela de abertura do aplicativo instalado (rodada 4, "Aplicativo instalado", C), enquanto a
 * sessão carrega.
 */
export function TelaAbertura() {
  const { data } = useSaude();
  return (
    <div aria-busy className="flex h-dvh flex-col bg-side text-white">
      <div aria-hidden className="h-1 shrink-0 bg-red" />
      <div className="grid flex-1 place-items-center">
        <div className="flex flex-col items-center gap-4">
          <img
            src="/marca/logo.png"
            alt="Transben"
            width={230}
            height={40}
            className="rounded-l bg-white px-5 py-4"
          />
          <p className="font-display text-[0.95rem] font-bold tracking-[0.12em] uppercase">
            Controle de devoluções
          </p>
        </div>
      </div>
      {data && (
        <p className="pb-10 text-center text-[0.78rem] text-sidemut">
          Ambiente {data.ambiente === 'testes' ? 'de testes' : 'de produção'}
        </p>
      )}
    </div>
  );
}

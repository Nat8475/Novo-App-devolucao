import { useSaude } from '@/client/lib/usar-saude';

/** Marca visível do ambiente de testes (design.md §6), para não confundir com a produção. */
export function FaixaAmbiente() {
  const { data } = useSaude();

  if (data?.ambiente !== 'testes') return null;

  return (
    <div
      role="status"
      className="bg-warn-bg py-1 text-center font-display text-[0.84rem] font-bold tracking-[0.12em] text-warn uppercase"
    >
      Ambiente de testes · e-mails não saem para os destinatários reais
    </div>
  );
}

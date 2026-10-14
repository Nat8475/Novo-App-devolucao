import { useState } from 'react';
import { useConfigEmailsFase2 } from '@/client/features/emails/emails-fase-2';

/**
 * "Enviar e-mail" na venda e na reabertura (requisitos §10.4; rodada 4): aparece quando o Admin
 * deixou opcional, já marcado ou desmarcado; em "Sempre enviar" não aparece e o e-mail sai.
 */
export function useEnviarEmailMovimentacao(tipo: 'venda' | 'reabertura') {
  const config = useConfigEmailsFase2();
  const modo = config.data?.modos[tipo];
  const [escolha, setEscolha] = useState<boolean | null>(null);
  return {
    modo,
    enviar: modo === 'sempre' ? true : (escolha ?? modo === 'opcional-marcado'),
    setEnviar: setEscolha,
  };
}

export function CaixaEnviarEmail({
  email,
  rotulo,
}: {
  email: ReturnType<typeof useEnviarEmailMovimentacao>;
  rotulo: string;
}) {
  if (!email.modo || email.modo === 'sempre') return null;
  return (
    <label className="flex items-center gap-2.5 text-[0.88rem]">
      <input
        type="checkbox"
        checked={email.enviar}
        onChange={(e) => email.setEnviar(e.target.checked)}
        className="size-4.5 accent-(--primary)"
      />
      {rotulo}
    </label>
  );
}

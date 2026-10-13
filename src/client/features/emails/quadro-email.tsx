import { useRef, useState } from 'react';
import { cn } from '@/client/lib/utils';

/**
 * Mostra o HTML de um e-mail como os destinatários veem (rodada 3a, tela 3; rodada 7, aba
 * E-mails). Num quadro isolado e sem scripts; as imagens `cid:` do e-mail enviado viram os
 * endereços do sistema.
 */
export function QuadroEmail({
  html,
  celular = false,
  assinaturaDe,
  titulo = 'Prévia do e-mail',
  className,
}: {
  html: string;
  /** Largura de celular (375 px) em vez de computador. */
  celular?: boolean;
  /** Usuário dono da assinatura (`cid:assinatura`). */
  assinaturaDe?: number | null;
  titulo?: string;
  className?: string;
}) {
  const quadro = useRef<HTMLIFrameElement>(null);
  const [altura, setAltura] = useState(600);
  const conteudo = html
    .replaceAll('src="cid:logo"', 'src="/marca/logo.png"')
    .replaceAll(
      'src="cid:assinatura"',
      assinaturaDe ? `src="/api/perfil/assinatura/${assinaturaDe}"` : 'src=""',
    );

  function ajustarAltura() {
    const documento = quadro.current?.contentDocument;
    if (documento?.body) setAltura(documento.documentElement.scrollHeight + 4);
  }

  return (
    <iframe
      // Ao trocar a largura o quadro recarrega e a altura é medida de novo.
      key={String(celular)}
      ref={quadro}
      title={titulo}
      // Sem scripts; mesma origem só para as imagens do sistema e para medir a altura.
      sandbox="allow-same-origin"
      srcDoc={conteudo}
      onLoad={ajustarAltura}
      style={{ height: altura }}
      className={cn(
        'mx-auto block w-full rounded-m border-0 bg-surface2',
        celular ? 'max-w-[375px]' : 'max-w-[680px]',
        className,
      )}
    />
  );
}

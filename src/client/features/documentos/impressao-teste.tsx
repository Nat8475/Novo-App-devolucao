import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Impressão de teste a partir do Painel Admin, com as configurações ainda não salvas: o
 * documento vai para o fim da página só para a impressão (o resto some, ver `imprimir.css`),
 * abre o Imprimir do navegador ("Salvar como PDF") quando as imagens carregam e sai depois.
 */
export function ImpressaoTeste({
  folha,
  aoTerminar,
  children,
}: {
  /** Tamanho da folha (CSS `@page`), ex.: `A4 portrait` ou `100mm 50mm`. */
  folha: string;
  aoTerminar: () => void;
  children: ReactNode;
}) {
  const raiz = useRef<HTMLDivElement>(null);
  const terminar = useEffectEvent(aoTerminar);

  useEffect(() => {
    let ativo = true;
    const fim = () => terminar();
    window.addEventListener('afterprint', fim);
    const imagens = [...(raiz.current?.querySelectorAll('img') ?? [])];
    void Promise.all(imagens.map((img) => img.decode().catch(() => undefined))).then(() => {
      if (ativo) window.print();
    });
    return () => {
      ativo = false;
      window.removeEventListener('afterprint', fim);
    };
  }, []);

  return createPortal(
    <div ref={raiz} className="doc-impressao-teste doc-raiz">
      <style>{`@page { size: ${folha}; margin: 0; }`}</style>
      {children}
    </div>,
    document.body,
  );
}

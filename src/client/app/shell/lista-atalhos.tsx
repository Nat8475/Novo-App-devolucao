import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { Link } from 'react-router';
import { ATALHOS, GRUPOS_ATALHOS, type IdAtalho } from '@/shared/atalhos';
import { Teclas } from '@/client/components/teclas';

/**
 * Lista de todos os atalhos (requisitos §16.3; rodada 7, "Lista de atalhos"): abre com `?` em
 * qualquer tela, com as combinações da pessoa e o link para trocá-las em Meu perfil.
 */
export function ListaAtalhos({
  aberta,
  aoMudar,
  atalhos,
}: {
  aberta: boolean;
  aoMudar: (aberta: boolean) => void;
  atalhos: Record<IdAtalho, string>;
}) {
  return (
    <Dialog.Root open={aberta} onOpenChange={aoMudar}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[rgba(10,14,38,0.45)] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[min(47rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-l border-(length:--border_w) border-line bg-surface px-6.5 pt-6 pb-5 shadow-[0_12px_32px_-10px_rgba(var(--shadow),0.28)]"
        >
          <div className="flex items-center gap-4">
            <Dialog.Title className="t-h2 text-title">Atalhos de teclado</Dialog.Title>
            <Link
              to="/perfil?aba=atalhos"
              onClick={() => aoMudar(false)}
              className="ml-auto text-[0.88rem] font-semibold text-primary underline [[data-tema=escuro]_&]:text-ink"
            >
              Alterar meus atalhos
            </Link>
            <Dialog.Close
              aria-label="Fechar"
              className="grid size-ctl-s place-items-center rounded-m text-ink2 hover:bg-surface2 hover:text-ink"
            >
              <X aria-hidden className="size-4.5" />
            </Dialog.Close>
          </div>
          {GRUPOS_ATALHOS.map((grupo) => {
            const linhas = linhasDoGrupo(grupo.id, atalhos);
            return (
              <section key={grupo.id} aria-label={grupo.titulo} className="mt-4">
                <h3 className="t-label">{grupo.titulo}</h3>
                <dl className="mt-1 grid gap-x-7 sm:grid-cols-2">
                  {linhas.map((linha) => (
                    <div
                      key={linha.rotulo}
                      className="flex min-h-11 items-center gap-3 border-b-(length:--border_w) border-line2 py-1.5"
                    >
                      <dt className="flex-1 text-[0.9rem] text-ink">{linha.rotulo}</dt>
                      <dd className="flex gap-1.5">
                        {linha.combinacoes.map((c) => (
                          <Teclas key={c} combinacao={c} />
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            );
          })}
          <p className="mt-3 text-[0.8rem] text-ink3">
            Aperte <Teclas combinacao={atalhos.listaAtalhos} /> em qualquer tela para ver esta
            lista. Os atalhos não funcionam enquanto você digita num campo.
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Linhas de um grupo; "Próxima" e "Anterior" da lista ficam numa linha só, como no protótipo. */
function linhasDoGrupo(grupo: string, atalhos: Record<IdAtalho, string>) {
  const linhas: { rotulo: string; combinacoes: string[] }[] = [];
  for (const a of ATALHOS) {
    if (a.grupo !== grupo || a.id === 'anterior') continue;
    if (a.id === 'proxima') {
      linhas.push({
        rotulo: 'Próxima / anterior',
        combinacoes: [atalhos.proxima, atalhos.anterior],
      });
    } else {
      linhas.push({ rotulo: a.rotulo, combinacoes: [atalhos[a.id]] });
    }
  }
  return linhas;
}

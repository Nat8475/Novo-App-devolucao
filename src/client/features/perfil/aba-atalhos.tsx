import { useEffect, useState } from 'react';
import {
  ATALHOS,
  atalhoFixo,
  atalhosEfetivos,
  combinacaoDoEvento,
  conflitoAtalho,
  GRUPOS_ATALHOS,
  type IdAtalho,
} from '@/shared/atalhos';
import type { AlteracaoPreferencias, Preferencias } from '@/shared/preferencias';
import { Teclas } from '@/client/components/teclas';
import { Button } from '@/client/components/ui/button';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { avisarNaTela } from '@/client/app/shell/avisos-tela';

const legivel = (combinacao: string) => combinacao.replaceAll('+', ' + ');

/**
 * Aba Atalhos de Meu perfil (requisitos §16.3; rodada 7, "Meu perfil · atalhos"): trocar a
 * combinação de cada atalho, com aviso quando ela já é usada por outro atalho ou pelo navegador.
 */
export function AbaAtalhos({
  preferencias,
  salvar,
  salvando,
}: {
  preferencias: Preferencias;
  salvar: (alteracao: AlteracaoPreferencias, aoSalvar?: () => void) => void;
  salvando: boolean;
}) {
  const personalizados = preferencias.atalhos;
  const efetivos = atalhosEfetivos(personalizados);
  const [editando, setEditando] = useState<IdAtalho | null>(null);
  const [problema, setProblema] = useState<string | null>(null);

  function gravar(id: IdAtalho, combinacao: string | null) {
    const padrao = ATALHOS.find((a) => a.id === id)!.padrao;
    const novos = { ...personalizados };
    if (combinacao === null || combinacao === padrao) delete novos[id];
    else novos[id] = combinacao;
    salvar({ atalhos: novos }, () =>
      avisarNaTela(
        combinacao === null
          ? 'Atalho de volta ao padrão.'
          : `${legivel(combinacao)} estava livre. Atalho salvo.`,
      ),
    );
  }

  // Enquanto espera a combinação, a tecla não chega aos atalhos globais (escuta antes deles).
  useEffect(() => {
    if (!editando) return;
    const id = editando;
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === 'Tab') return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setEditando(null);
        setProblema(null);
        return;
      }
      const combinacao = combinacaoDoEvento(e);
      if (!combinacao) return;
      const conflito = conflitoAtalho(id, combinacao, efetivos);
      setProblema(conflito);
      if (conflito) return;
      setEditando(null);
      if (combinacao !== efetivos[id]) gravar(id, combinacao);
    }
    window.addEventListener('keydown', aoTeclar, true);
    return () => window.removeEventListener('keydown', aoTeclar, true);
  });

  return (
    <div className="rounded-l border-(length:--border_w) border-line bg-surface px-5 pb-4">
      {GRUPOS_ATALHOS.map((grupo) => (
        <section key={grupo.id} aria-label={grupo.titulo} className="pt-4">
          <h3 className="t-label">{grupo.titulo}</h3>
          <ul className="mt-1">
            {ATALHOS.filter((a) => a.grupo === grupo.id).map((a) => {
              const alterado = a.id in personalizados;
              const esperando = editando === a.id;
              return (
                <li
                  key={a.id}
                  data-atalho={a.id}
                  className="flex min-h-12 flex-wrap items-center gap-3 border-b-(length:--border_w) border-line2 py-1.5"
                >
                  <span className="flex-1 text-[0.9rem] text-ink">{a.rotulo}</span>
                  {esperando ? (
                    <span
                      role="status"
                      className="rounded-m border-(length:--border_w) border-dashed border-focus px-3 py-1 text-[0.84rem] text-ink2"
                    >
                      Aperte a nova combinação…
                    </span>
                  ) : (
                    <>
                      {alterado && <Etiqueta>alterado</Etiqueta>}
                      <Teclas combinacao={efetivos[a.id]} />
                    </>
                  )}
                  {atalhoFixo(a.id) ? (
                    <span className="w-38 text-right text-[0.8rem] text-ink3">fixo</span>
                  ) : esperando ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditando(null);
                        setProblema(null);
                      }}
                    >
                      Cancelar
                    </Button>
                  ) : (
                    <span className="flex w-38 justify-end gap-1">
                      {alterado && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={salvando}
                          onClick={() => gravar(a.id, null)}
                        >
                          Padrão
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={salvando}
                        aria-label={`Alterar: ${a.rotulo}`}
                        onClick={() => {
                          setProblema(null);
                          setEditando(a.id);
                        }}
                      >
                        Alterar
                      </Button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {problema && (
        <p role="alert" className="mt-3 text-[0.88rem] font-medium text-err">
          {problema}
        </p>
      )}
      <p className="mt-3 text-[0.8rem] text-ink3">
        Se a combinação já for usada por outro atalho ou pelo navegador (ex.: Ctrl + W), o sistema
        avisa e não deixa salvar. Esc cancela a troca.
      </p>
    </div>
  );
}

import { ChevronLeft, Compass, Keyboard, Lightbulb, Mail } from 'lucide-react';
import { useState } from 'react';
import { TELAS_AJUDA, type TelaAjuda } from '@/shared/ajuda/conteudo';
import { NOVIDADES, novidadeNaoVista } from '@/shared/ajuda/novidades';
import { formatarData } from '@/shared/formatacao';
import { Button } from '@/client/components/ui/button';
import { PainelLateral } from '@/client/components/ui/painel-lateral';
import { abrirAtalhos } from './eventos';
import { FalarComAdmin } from './falar-com-admin';

const GRUPOS = ['Operação', 'Gestão', 'Cadastros', 'Sistema', 'Painel Admin', 'Conta'] as const;

/**
 * Painel de ajuda (rodada 7, tela 6): como usar a tela atual, rever o tour, religar as dicas,
 * falar com o administrador, o que há de novo e a ajuda de todas as outras telas.
 */
export function PainelAjuda({
  aberto,
  aoFechar,
  telaAtual,
  aoReverTour,
  dicasFechadas,
  aoLigarDicas,
  novidadesVistasEm,
}: {
  aberto: boolean;
  aoFechar: () => void;
  telaAtual: TelaAjuda | null;
  aoReverTour: () => void;
  dicasFechadas: number;
  aoLigarDicas: () => void;
  /** Última novidade vista antes de abrir: as mais novas ganham a marca "Novo". */
  novidadesVistasEm: string | null;
}) {
  const [escolhida, setEscolhida] = useState<TelaAjuda | null>(null);
  const [escrevendo, setEscrevendo] = useState(false);
  const tela = escolhida ?? telaAtual;
  const fechar = () => {
    setEscolhida(null);
    setEscrevendo(false);
    aoFechar();
  };

  return (
    <PainelLateral aberto={aberto} aoFechar={fechar} titulo="Ajuda">
      <div className="flex flex-col gap-6">
        {escolhida && telaAtual && escolhida.id !== telaAtual.id && (
          <Button
            variant="ghost"
            size="sm"
            className="self-start"
            onClick={() => setEscolhida(null)}
          >
            <ChevronLeft aria-hidden />
            Voltar para {telaAtual.titulo}
          </Button>
        )}

        {tela ? (
          <section aria-labelledby="ajuda-tela">
            <p className="t-label">{escolhida ? tela.grupo : 'Nesta tela'}</p>
            <h3 id="ajuda-tela" className="t-h3 mt-1 text-title">
              {tela.titulo}
            </h3>
            <p className="mt-2 text-[0.9rem] text-ink2">{tela.resumo}</p>
            <div className="mt-4 flex flex-col gap-2">
              {tela.artigos.map((artigo, i) => (
                <details
                  key={artigo.titulo}
                  open={i === 0}
                  className="group rounded-m border-(length:--border_w) border-line bg-surface px-3.5 py-2.5"
                >
                  <summary className="cursor-pointer font-semibold text-ink">
                    {artigo.titulo}
                  </summary>
                  {artigo.passos && (
                    <ol className="mt-2 ml-5 list-decimal space-y-1.5 text-[0.88rem] text-ink2">
                      {artigo.passos.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ol>
                  )}
                  {artigo.texto && <p className="mt-2 text-[0.88rem] text-ink2">{artigo.texto}</p>}
                </details>
              ))}
            </div>
          </section>
        ) : (
          <p className="text-[0.9rem] text-ink2">
            Esta tela não tem ajuda própria. Escolha uma tela abaixo.
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              fechar();
              aoReverTour();
            }}
          >
            <Compass aria-hidden />
            Rever o tour
          </Button>
          {dicasFechadas > 0 && (
            <Button variant="secondary" size="sm" onClick={aoLigarDicas}>
              <Lightbulb aria-hidden />
              Ligar as dicas
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            aria-expanded={escrevendo}
            onClick={() => setEscrevendo((v) => !v)}
          >
            <Mail aria-hidden />
            Falar com o administrador
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              fechar();
              abrirAtalhos();
            }}
          >
            <Keyboard aria-hidden />
            Atalhos de teclado
          </Button>
        </div>
        {escrevendo && <FalarComAdmin aoConcluir={() => setEscrevendo(false)} />}

        {NOVIDADES.length > 0 && (
          <section aria-labelledby="ajuda-novidades">
            <h3 id="ajuda-novidades" className="t-label">
              O que há de novo
            </h3>
            <ul className="mt-2 flex flex-col gap-2">
              {NOVIDADES.map((n) => (
                <li
                  key={`${n.data}-${n.titulo}`}
                  className="rounded-m border-(length:--border_w) border-line bg-surface2 px-3.5 py-2.5 text-[0.86rem] text-ink2"
                >
                  <p className="flex items-center gap-2 font-semibold text-ink">
                    {novidadeNaoVista(n, novidadesVistasEm) && (
                      <span className="inline-flex items-center gap-1 text-[0.74rem] font-bold text-primary">
                        <span aria-hidden className="size-2 rounded-full bg-primary" />
                        Novo
                      </span>
                    )}
                    <span className="min-w-0 flex-1">{n.titulo}</span>
                    <time dateTime={n.data} className="text-[0.78rem] font-normal text-ink3">
                      {formatarData(Date.parse(n.data), { timeZone: 'UTC' })}
                    </time>
                  </p>
                  <p className="mt-1">{n.texto}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <nav aria-label="Ajuda de outras telas">
          <p className="t-label">Todas as telas</p>
          {GRUPOS.map((grupo) => (
            <div key={grupo} className="mt-3">
              <p className="text-[0.8rem] font-semibold text-ink3">{grupo}</p>
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {TELAS_AJUDA.filter((t) => t.grupo === grupo).map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      aria-current={t.id === tela?.id ? 'true' : undefined}
                      onClick={() => setEscolhida(t)}
                      className="rounded-s border-(length:--border_w) border-line px-2 py-1 text-[0.84rem] text-ink2 hover:bg-surface2 hover:text-ink aria-[current]:border-primary aria-[current]:text-primary"
                    >
                      {t.titulo}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </PainelLateral>
  );
}

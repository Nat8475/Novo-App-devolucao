import { Lightbulb, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { ajudaDaTela } from '@/shared/ajuda/conteudo';
import { temNovidadeNaoVista, ultimaNovidade } from '@/shared/ajuda/novidades';
import type { Preferencias } from '@/shared/preferencias';
import type { UsuarioLogado } from '@/client/features/acesso/usar-sessao';
import { useSalvarPreferencias } from '@/client/features/perfil/usar-preferencias';
import { navegadorAutomatizado, ouvirAjuda } from './eventos';
import { PainelAjuda } from './painel-ajuda';
import { passosDisponiveis, type PassoTour } from './passos-tour';
import { BoasVindas, PassosTour } from './tour';

type Etapa = null | 'boas-vindas' | PassoTour[];

/**
 * Ajuda dentro do sistema (requisitos §19.7; rodada 7): painel de ajuda da tela atual, tour no
 * primeiro acesso e dicas da tela. Montado uma vez no shell; abre pelo `BotaoAjuda`.
 * O estado fica na preferência `tour` do usuário.
 */
export function Ajuda({ usuario }: { usuario: UsuarioLogado }) {
  const { pathname } = useLocation();
  const { mutate: salvar } = useSalvarPreferencias();
  const tour: Preferencias['tour'] = usuario.preferencias.tour;
  const [painelAberto, setPainelAberto] = useState(false);
  const vistasEm = usuario.preferencias.novidadesVistasEm;
  const [vistasAoAbrir, setVistasAoAbrir] = useState(vistasEm);
  const [etapa, setEtapa] = useState<Etapa>(() =>
    tour.concluidoEm === null && !navegadorAutomatizado() ? 'boas-vindas' : null,
  );

  const comecar = useCallback(() => {
    const passos = passosDisponiveis();
    setEtapa(passos.length ? passos : null);
  }, []);
  const iniciar = useCallback(() => setEtapa('boas-vindas'), []);
  // Abrir a ajuda marca as novidades como vistas; a marca "Novo" fica até fechar o painel.
  const abrir = useCallback(() => {
    setVistasAoAbrir(vistasEm);
    setPainelAberto(true);
    if (temNovidadeNaoVista(vistasEm)) salvar({ novidadesVistasEm: ultimaNovidade() });
  }, [salvar, vistasEm]);
  useEffect(() => ouvirAjuda(abrir, iniciar), [abrir, iniciar]);

  // Concluir ou pular grava a data; o tour só volta pelo botão de ajuda ou pelo Admin.
  const concluir = useCallback(() => {
    setEtapa(null);
    salvar({ tour: { ...tour, concluidoEm: Date.now() } });
  }, [salvar, tour]);

  const telaAtual = ajudaDaTela(pathname);
  const dica = navegadorAutomatizado()
    ? undefined
    : telaAtual?.dicas?.find((d) => !tour.dicasFechadas.includes(d.id));

  return (
    <>
      <PainelAjuda
        aberto={painelAberto}
        aoFechar={() => setPainelAberto(false)}
        telaAtual={telaAtual}
        aoReverTour={iniciar}
        dicasFechadas={tour.dicasFechadas.length}
        aoLigarDicas={() => salvar({ tour: { ...tour, dicasFechadas: [] } })}
        novidadesVistasEm={vistasAoAbrir}
      />
      {etapa === 'boas-vindas' && (
        <BoasVindas nome={usuario.nome} aoComecar={comecar} aoPular={concluir} />
      )}
      {Array.isArray(etapa) && <PassosTour passos={etapa} aoConcluir={concluir} />}
      {dica && !etapa && (
        <aside
          aria-label="Dica"
          className="fixed right-4 bottom-20 z-30 flex w-[min(22rem,calc(100vw-2rem))] items-start gap-3 rounded-l border-(length:--border_w) border-line bg-surface px-4 py-3 shadow-[0_16px_40px_-12px_rgba(var(--shadow),0.32)] md:right-6 md:bottom-6"
        >
          <Lightbulb aria-hidden className="mt-0.5 size-4.5 shrink-0 text-primary" />
          <p className="min-w-0 flex-1 text-[0.86rem] text-ink2">
            <b className="text-ink">Dica: </b>
            {dica.texto}
          </p>
          <button
            type="button"
            aria-label="Fechar a dica"
            onClick={() =>
              salvar({ tour: { ...tour, dicasFechadas: [...tour.dicasFechadas, dica.id] } })
            }
            className="grid size-ctl-s shrink-0 place-items-center rounded-m text-ink3 hover:bg-surface2 hover:text-ink"
          >
            <X aria-hidden className="size-4" />
          </button>
        </aside>
      )}
    </>
  );
}

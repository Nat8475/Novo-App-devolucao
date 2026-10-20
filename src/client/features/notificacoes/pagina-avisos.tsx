import { useState } from 'react';
import { Link } from 'react-router';
import type { FiltroNotificacoes } from '@/shared/notificacoes';
import { Abas } from '@/client/components/ui/abas';
import { Button } from '@/client/components/ui/button';
import { ListaNotificacoes } from './lista-notificacoes';
import { ABAS_NOTIFICACOES } from './sininho';
import { useMarcarLidas, useNotificacoes } from './usar-notificacoes';

/** Avisos: todas as notificações da pessoa ("Ver todas" do sininho; requisitos §11.3). */
export function PaginaAvisos() {
  const [filtro, setFiltro] = useState<FiltroNotificacoes>('todas');
  const { data, error } = useNotificacoes(filtro);
  const marcar = useMarcarLidas();

  return (
    <section className="mx-auto w-full max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="t-h1 text-title">Avisos</h1>
          <p className="mt-1 text-[0.92rem] text-ink2">
            Escolha sobre o que quer ser avisado em{' '}
            <Link to="/perfil" className="font-semibold text-primary hover:underline">
              Meu perfil
            </Link>
            .
          </p>
        </div>
        <Button
          variant="secondary"
          disabled={!data?.naoLidas || marcar.isPending}
          onClick={() => marcar.mutate(undefined)}
        >
          Marcar todas como lidas
        </Button>
      </div>
      <div className="mt-4">
        <Abas
          rotulo="Filtrar notificações"
          ativa={filtro}
          aoTrocar={setFiltro}
          abas={ABAS_NOTIFICACOES}
        />
      </div>
      <div className="mt-2 rounded-l border-(length:--border_w) border-line bg-surface p-1.5">
        {error ? (
          <p role="alert" className="p-3 text-[0.9rem] font-medium text-err">
            {error.message}
          </p>
        ) : data ? (
          <ListaNotificacoes notificacoes={data.notificacoes} />
        ) : (
          <p className="px-3 py-6 text-center text-[0.9rem] text-ink3">Carregando…</p>
        )}
      </div>
      {data?.temMais && (
        <p className="mt-2 text-[0.82rem] text-ink3">
          Mostrando as 30 mais recentes. As notificações ficam guardadas pelo prazo de retenção.
        </p>
      )}
    </section>
  );
}

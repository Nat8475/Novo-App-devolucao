import { LayoutGrid, Tv } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ROTULOS_TIPO_NOTA, TIPOS_NOTA } from '@/shared/alertas';
import {
  blocoPorId,
  blocosDoUsuario,
  filtrosDashboardSchema,
  PERIODOS_DASHBOARD,
  periodoDoUsuario,
  ROTULOS_PERIODO,
  ROTULOS_VISAO,
  VISOES_DASHBOARD,
} from '@/shared/dashboard';
import { formatarHora } from '@/shared/formatacao';
import { Button } from '@/client/components/ui/button';
import { Selecao } from '@/client/components/ui/campo';
import { RequerPermissao } from '@/client/features/acesso/requer-permissao';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { cn } from '@/client/lib/utils';
import { BlocoDashboard } from './blocos';
import { EditarPainel } from './editar-painel';
import { useDashboard, useOpcoesDashboard } from './usar-dashboard';

/** Dashboard (requisitos §13.1 e §13.2; rodada 5, telas 1 a 3). */
export function PaginaDashboard() {
  return (
    <RequerPermissao permissao="consultar">
      <Dashboard />
    </RequerPermissao>
  );
}

const hojePorExtenso = () => {
  const texto = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1).replace('-feira', '');
};

function Dashboard() {
  const { data: usuario } = useSessao();
  const [busca, setBusca] = useSearchParams();
  const [editando, setEditando] = useState(false);
  const filtros = filtrosDashboardSchema.parse(Object.fromEntries(busca));
  const preferencia = usuario?.preferencias.dashboard;
  const periodo = filtros.periodo ?? periodoDoUsuario(preferencia?.periodo);
  const visiveis = blocosDoUsuario(preferencia?.blocos)
    .filter((b) => b.ligado && blocoPorId(b.id).visao === filtros.visao)
    .map((b) => b.id);
  const { data, error } = useDashboard({ ...filtros, periodo }, visiveis);
  const opcoes = useOpcoesDashboard();

  function mudar(mudanca: Record<string, string | undefined>) {
    const proxima = new URLSearchParams(busca);
    for (const [chave, valor] of Object.entries(mudanca)) {
      if (valor) proxima.set(chave, valor);
      else proxima.delete(chave);
    }
    setBusca(proxima, { replace: true });
  }

  const fornecedorOuEmpresa = filtros.raiz
    ? `r:${filtros.raiz}`
    : filtros.fornecedorId
      ? `f:${filtros.fornecedorId}`
      : '';
  const analise = filtros.visao === 'analise';

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-display text-title">Dashboard</h1>
          <div className="mt-1.5 text-[0.9rem] text-ink2">
            {analise && data
              ? `${data.intervalo.rotulo.charAt(0).toUpperCase()}${data.intervalo.rotulo.slice(1)} comparado a ${data.intervalo.rotuloAnterior}`
              : `${hojePorExtenso()}${data ? ` · atualizado às ${formatarHora(data.atualizadoEm)}` : ''}`}
          </div>
        </div>
        <div className="flex gap-2">
          {usuario?.permissoes.includes('painelAdmin') && (
            <Button asChild variant="secondary">
              <Link to="/painel-admin/modo-tv">
                <Tv aria-hidden />
                Modo TV
              </Link>
            </Button>
          )}
          <Button variant="secondary" onClick={() => setEditando(true)}>
            <LayoutGrid aria-hidden />
            Editar painel
          </Button>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {analise && (
          <Selecao
            aria-label="Período"
            value={periodo}
            onChange={(e) => mudar({ periodo: e.target.value })}
            className="h-ctl-s w-auto text-[0.84rem]"
          >
            {PERIODOS_DASHBOARD.map((p) => (
              <option key={p} value={p}>
                Período: {ROTULOS_PERIODO[p]}
              </option>
            ))}
          </Selecao>
        )}
        <Selecao
          aria-label="Fornecedor ou empresa"
          value={fornecedorOuEmpresa}
          onChange={(e) => {
            const [tipo, valor] = e.target.value.split(':');
            mudar({
              fornecedorId: tipo === 'f' ? valor : undefined,
              raiz: tipo === 'r' ? valor : undefined,
            });
          }}
          className="h-ctl-s w-auto max-w-64 text-[0.84rem]"
        >
          <option value="">Fornecedor ou empresa</option>
          {!!opcoes.data?.empresas.length && (
            <optgroup label="Empresas (todas as unidades)">
              {opcoes.data.empresas.map((e) => (
                <option key={e.raiz} value={`r:${e.raiz}`}>
                  {e.nome} · {e.unidades} unidades
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="Fornecedores">
            {opcoes.data?.fornecedores.map((f) => (
              <option key={f.id} value={`f:${f.id}`}>
                {f.razaoSocial}
              </option>
            ))}
          </optgroup>
        </Selecao>
        <Selecao
          aria-label="Filial"
          value={filtros.filialId ?? ''}
          onChange={(e) => mudar({ filialId: e.target.value })}
          className="h-ctl-s w-auto text-[0.84rem]"
        >
          <option value="">Filial</option>
          {opcoes.data?.filiais.map((f) => (
            <option key={f.id} value={f.id}>
              {f.nome}
            </option>
          ))}
        </Selecao>
        <Selecao
          aria-label="Tipo"
          value={filtros.tipo ?? ''}
          onChange={(e) => mudar({ tipo: e.target.value })}
          className="h-ctl-s w-auto text-[0.84rem]"
        >
          <option value="">Tipo</option>
          {TIPOS_NOTA.map((t) => (
            <option key={t} value={t}>
              {ROTULOS_TIPO_NOTA[t]}
            </option>
          ))}
        </Selecao>
        <div
          role="group"
          aria-label="Visão"
          className="ml-auto inline-flex rounded-m border-(length:--border_w) border-line bg-surface p-0.5"
        >
          {VISOES_DASHBOARD.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={filtros.visao === v}
              onClick={() => mudar({ visao: v === 'situacao' ? undefined : v })}
              className={cn(
                'rounded-s px-3 py-1 text-[0.84rem] font-semibold',
                filtros.visao === v ? 'bg-primary text-onprimary' : 'text-ink2 hover:text-ink',
              )}
            >
              {ROTULOS_VISAO[v]}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p role="alert" className="mb-3 text-[0.9rem] font-medium text-err">
          {error.message}
        </p>
      )}
      {visiveis.length === 0 ? (
        <p className="rounded-l border-(length:--border_w) border-dashed border-line p-6 text-center text-ink2">
          Nenhum bloco ligado em “{ROTULOS_VISAO[filtros.visao]}”.{' '}
          <button
            type="button"
            className="font-semibold text-info"
            onClick={() => setEditando(true)}
          >
            Editar painel
          </button>
        </p>
      ) : (
        <div className="grid grid-cols-12 gap-3">
          {visiveis.map((id) => (
            <BlocoDashboard
              key={id}
              id={id}
              dados={data?.blocos[id]}
              filtros={filtros}
              rotuloAnterior={data?.intervalo.rotuloAnterior ?? ''}
            />
          ))}
        </div>
      )}

      {editando && (
        <EditarPainel aberto aoFechar={() => setEditando(false)} preferencia={preferencia} />
      )}
    </section>
  );
}

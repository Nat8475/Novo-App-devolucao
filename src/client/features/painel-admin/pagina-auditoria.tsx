import { Download, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import {
  diferencas,
  filtrosAuditoriaSchema,
  PERIODOS_AUDITORIA,
  ROTULOS_PERIODO,
  ROTULOS_TIPO_AUDITORIA,
  TIPOS_AUDITORIA,
  type FiltrosAuditoria,
} from '@/shared/auditoria';
import { formatarHora } from '@/shared/formatacao';
import { CarregandoTabela } from '@/client/components/carregando';
import { EstadoVazio } from '@/client/components/estado-vazio';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Entrada, Selecao } from '@/client/components/ui/campo';
import { PainelLateral } from '@/client/components/ui/painel-lateral';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { filtrosParaUrl, useAuditoria, type RegistroAuditoria } from './usar-auditoria';

/** "10/10 10:12". */
function quando(ms: number) {
  const dia = new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return `${dia} ${formatarHora(ms)}`;
}

const classeFiltro = 'h-ctl-s w-auto max-w-56 text-[0.84rem]';

/**
 * Auditoria (rodada 3c, tela 1; requisitos §14 e §19.4): quem fez o quê, quando, e o valor antes
 * e depois. Inclui acessos, visualizações e downloads, exportações e alterações. Os filtros ficam
 * na URL; a exportação sai com os mesmos filtros e também fica registrada.
 */
export function PaginaAuditoria() {
  const [parametros, setParametros] = useSearchParams();
  const filtros = filtrosAuditoriaSchema.parse(Object.fromEntries(parametros));
  const { data, isPending, error } = useAuditoria(filtros);
  const { data: usuario } = useSessao();
  const podeExportar = Boolean(usuario?.permissoes.includes('exportar'));
  const [vendo, setVendo] = useState<RegistroAuditoria | null>(null);
  const [busca, setBusca] = useState(filtros.busca ?? '');

  const mudar = (novos: Partial<FiltrosAuditoria>) => {
    const proximo = { ...filtros, pagina: 1, ...novos };
    const url = filtrosParaUrl(proximo);
    if (url.periodo === 'hoje-e-ontem') delete url.periodo;
    if (url.pagina === '1') delete url.pagina;
    if (proximo.periodo !== 'escolher') {
      delete url.de;
      delete url.ate;
    }
    setParametros(url);
  };

  const buscar = (e: FormEvent) => {
    e.preventDefault();
    mudar({ busca: busca.trim() || undefined });
  };

  const { pagina: _pagina, ...semPagina } = filtros;
  const enderecoExportar = `/api/auditoria/exportar?${new URLSearchParams(filtrosParaUrl(semPagina))}`;
  const total = data?.total ?? 0;
  const filtrando = Boolean(filtros.tipo || filtros.usuario || filtros.registro || filtros.busca);

  return (
    <section>
      <h2 className="t-h2 text-title">Auditoria</h2>
      <p className="mt-1 text-[0.92rem] text-ink2">
        Quem fez o quê, quando, e o valor antes e depois.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Selecao
          aria-label="Período"
          className={classeFiltro}
          value={filtros.periodo}
          onChange={(e) => mudar({ periodo: e.target.value as FiltrosAuditoria['periodo'] })}
        >
          {PERIODOS_AUDITORIA.map((p) => (
            <option key={p} value={p}>
              Período: {ROTULOS_PERIODO[p].toLowerCase()}
            </option>
          ))}
        </Selecao>
        {filtros.periodo === 'escolher' && (
          <>
            <Entrada
              type="date"
              aria-label="De"
              className={classeFiltro}
              value={filtros.de ?? ''}
              onChange={(e) => mudar({ de: e.target.value || undefined })}
            />
            <Entrada
              type="date"
              aria-label="Até"
              className={classeFiltro}
              value={filtros.ate ?? ''}
              onChange={(e) => mudar({ ate: e.target.value || undefined })}
            />
          </>
        )}
        <Selecao
          aria-label="Usuário"
          className={classeFiltro}
          value={filtros.usuario ?? ''}
          onChange={(e) => mudar({ usuario: e.target.value || undefined })}
        >
          <option value="">Usuário: todos</option>
          <option value="sistema">(sistema)</option>
          {data?.usuarios.map((u) => (
            <option key={u.id} value={String(u.id)}>
              {u.nome}
            </option>
          ))}
        </Selecao>
        <Selecao
          aria-label="Ação"
          className={classeFiltro}
          value={filtros.tipo ?? ''}
          onChange={(e) =>
            mudar({ tipo: (e.target.value || undefined) as FiltrosAuditoria['tipo'] })
          }
        >
          <option value="">Ação: todas</option>
          {TIPOS_AUDITORIA.map((t) => (
            <option key={t} value={t}>
              {ROTULOS_TIPO_AUDITORIA[t]}
            </option>
          ))}
        </Selecao>
        <Selecao
          aria-label="Registro"
          className={classeFiltro}
          value={filtros.registro ?? ''}
          onChange={(e) => mudar({ registro: e.target.value || undefined })}
        >
          <option value="">Registro: todos</option>
          {data?.registrosTipos.map((r) => (
            <option key={r.valor} value={r.valor}>
              {r.nome}
            </option>
          ))}
        </Selecao>
        <form role="search" onSubmit={buscar} className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-ink3"
          />
          <Entrada
            type="search"
            aria-label="Buscar na auditoria"
            placeholder="Buscar (Enter)"
            className="h-ctl-s w-52 pl-8 text-[0.84rem]"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </form>
        {podeExportar && (
          <span className="ml-auto">
            <Button variant="secondary" size="sm" asChild>
              <a href={enderecoExportar} download>
                <Download aria-hidden />
                Exportar
              </a>
            </Button>
          </span>
        )}
      </div>

      {error && (
        <Aviso tom="alerta" className="mt-3">
          {error.message}
        </Aviso>
      )}

      <div className="mt-3 overflow-x-auto rounded-l border-(length:--border_w) border-line bg-surface">
        <table data-tabela className="w-full min-w-200 border-collapse text-left">
          <thead>
            <tr className="border-b-(length:--border_w) border-line">
              {['Quando', 'Quem', 'Ação', 'Registro', 'Campo', 'De → para'].map((titulo) => (
                <th
                  key={titulo}
                  scope="col"
                  className="t-label px-(--cell-x) py-3 font-semibold whitespace-nowrap"
                >
                  {titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data?.registros.map((r) => (
              <LinhaAuditoria key={r.id} registro={r} aoVer={() => setVendo(r)} />
            ))}
            {data && !data.registros.length && (
              <tr>
                <td colSpan={6}>
                  <EstadoVazio titulo="Nenhum registro neste período" tamanho="bloco">
                    {filtrando
                      ? 'Nada combina com os filtros. Mude ou limpe os filtros para ver mais.'
                      : 'Escolha um período maior para ver registros mais antigos.'}
                  </EstadoVazio>
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {isPending && <CarregandoTabela rotulo="Carregando a auditoria…" colunas={6} linhas={5} />}
      </div>

      <p className="t-caption mt-2 text-ink3">
        Inclui acessos, visualizações de arquivos, exportações e alterações. Registros de acesso
        guardados por no mínimo 6 meses.
      </p>

      {data && total > data.porPagina && (
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.84rem] text-ink2">
          <span>
            Mostrando{' '}
            <b className="text-ink">
              {(filtros.pagina - 1) * data.porPagina + 1}–
              {Math.min(filtros.pagina * data.porPagina, total)}
            </b>{' '}
            de <b className="text-ink">{total.toLocaleString('pt-BR')}</b>
          </span>
          <span className="ml-auto flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={filtros.pagina <= 1}
              onClick={() => mudar({ pagina: filtros.pagina - 1 })}
            >
              Anterior
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={filtros.pagina * data.porPagina >= total}
              onClick={() => mudar({ pagina: filtros.pagina + 1 })}
            >
              Próxima
            </Button>
          </span>
        </div>
      )}

      <DetalheAuditoria registro={vendo} aoFechar={() => setVendo(null)} />
    </section>
  );
}

/** Campo e "de → para" da primeira mudança; as demais ficam no detalhe. */
function LinhaAuditoria({
  registro: r,
  aoVer,
}: {
  registro: RegistroAuditoria;
  aoVer: () => void;
}) {
  const mudancas = diferencas(r.antes, r.depois);
  const primeira = mudancas[0];
  return (
    <tr className="h-row border-b border-line2 last:border-0">
      <td className="px-(--cell-x) py-2 text-[0.86rem] whitespace-nowrap tabular-nums">
        {quando(r.ocorridoEm)}
      </td>
      <td className="px-(--cell-x) py-2 text-[0.86rem]">{r.quem}</td>
      <td className="px-(--cell-x) py-2 text-[0.88rem]">
        <button
          type="button"
          onClick={aoVer}
          className="text-left font-bold text-ink underline-offset-2 hover:underline focus-visible:underline"
        >
          {r.acaoTexto}
        </button>
      </td>
      <td className="px-(--cell-x) py-2 text-[0.86rem]">{r.registro}</td>
      <td className="px-(--cell-x) py-2 text-[0.86rem]">
        {primeira?.campo ?? '—'}
        {mudancas.length > 1 && <span className="text-ink3"> +{mudancas.length - 1}</span>}
      </td>
      <td className="px-(--cell-x) py-2 text-[0.8rem]">
        {primeira ? (
          <span className="line-clamp-2 break-words">
            <span className="text-ink3 line-through">{primeira.de}</span> →{' '}
            <span className="font-semibold">{primeira.para}</span>
          </span>
        ) : (
          <span className="text-ink3">—</span>
        )}
      </td>
    </tr>
  );
}

/** Detalhe de um registro: quem, quando, de onde e todos os campos antes e depois. */
function DetalheAuditoria({
  registro: r,
  aoFechar,
}: {
  registro: RegistroAuditoria | null;
  aoFechar: () => void;
}) {
  const mudancas = r ? diferencas(r.antes, r.depois) : [];
  return (
    <PainelLateral aberto={Boolean(r)} aoFechar={aoFechar} titulo={r?.acaoTexto ?? 'Registro'}>
      {r && (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[0.88rem]">
            <dt className="text-ink3">Quando</dt>
            <dd className="tabular-nums">
              {new Date(r.ocorridoEm).toLocaleString('pt-BR', {
                dateStyle: 'short',
                timeStyle: 'medium',
              })}
            </dd>
            <dt className="text-ink3">Quem</dt>
            <dd>
              {r.quem}
              {r.email && r.email !== r.quem && <span className="text-ink3"> · {r.email}</span>}
            </dd>
            <dt className="text-ink3">Registro</dt>
            <dd>{r.registro}</dd>
            {r.ip && (
              <>
                <dt className="text-ink3">IP</dt>
                <dd className="tabular-nums">{r.ip}</dd>
              </>
            )}
            <dt className="text-ink3">Código</dt>
            <dd className="font-mono text-[0.8rem] text-ink2">{r.acao}</dd>
          </dl>

          {mudancas.length ? (
            <table className="mt-5 w-full border-collapse text-[0.86rem]">
              <thead>
                <tr className="border-b-(length:--border_w) border-line">
                  {['Campo', 'Antes', 'Depois'].map((t) => (
                    <th key={t} scope="col" className="t-label px-2 py-2 text-left font-semibold">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {mudancas.map((m) => (
                  <tr key={m.campo} className="border-b border-line2 align-top last:border-0">
                    <td className="px-2 py-2 text-ink2">{m.campo}</td>
                    <td className="px-2 py-2 break-words text-ink2 line-through decoration-err/60">
                      {m.de}
                    </td>
                    <td className="px-2 py-2 font-semibold break-words">{m.para}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="mt-5 text-[0.88rem] text-ink3">Sem campos alterados neste registro.</p>
          )}
        </>
      )}
    </PainelLateral>
  );
}

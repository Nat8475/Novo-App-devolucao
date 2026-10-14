import { ScanLine } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { codigoTransferencia } from '@/shared/transferencias';
import { CarregandoTabela } from '@/client/components/carregando';
import { EstadoVazio } from '@/client/components/estado-vazio';
import { Entrada } from '@/client/components/ui/campo';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { TelaBipagem } from './tela-bipagem';
import { useIniciarConferencia, useTransferenciasParaConferir } from './usar-conferencia';

/** Conferência por bipagem (requisitos §9.5; rodada 4, celular 3 e 4). */
export function PaginaConferencia() {
  const [params, setParams] = useSearchParams();
  const { data: usuario } = useSessao();
  const id = Number(params.get('conferencia'));
  if (usuario && Number.isInteger(id) && id > 0) {
    return <TelaBipagem id={id} usuarioId={usuario.id} aoSair={() => setParams({})} />;
  }
  return <EscolherTransferencia aoAbrir={(c) => setParams({ conferencia: String(c) })} />;
}

function dataCurta(ms: number) {
  const d = new Date(ms);
  const hoje = new Date();
  if (d.toISOString().slice(0, 10) === hoje.toISOString().slice(0, 10)) return 'hoje';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
}

/** Tela A: escolher a transferência (bipando o documento de carga ou tocando no cartão). */
function EscolherTransferencia({ aoAbrir }: { aoAbrir: (conferenciaId: number) => void }) {
  const { data, isPending, error } = useTransferenciasParaConferir();
  const iniciar = useIniciarConferencia();
  const [codigo, setCodigo] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);

  const abrir = (transferenciaId: number) =>
    iniciar.mutate(transferenciaId, { onSuccess: ({ id }) => aoAbrir(id) });

  const buscar = (texto: string) => {
    const numero = Number(texto.replace(/\D/g, ''));
    const t = data?.transferencias.find((x) => x.id === numero);
    if (t) {
      setAviso(null);
      abrir(t.id);
    } else {
      setAviso(
        `${texto.trim() || 'Código'} não é uma transferência em andamento. Confira o documento de carga.`,
      );
    }
    setCodigo('');
  };

  return (
    <section className="mx-auto max-w-xl">
      <h1 className="t-display text-title">Conferência</h1>
      <form
        className="relative mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          buscar(codigo);
        }}
      >
        <ScanLine
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink3"
        />
        <Entrada
          aria-label="Bipe o documento de carga"
          placeholder="Bipe o documento de carga"
          autoFocus
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          className="h-13 border-2 border-navy pl-11 text-[1.05rem]"
        />
      </form>
      {(aviso || iniciar.error || error) && (
        <p role="alert" className="mt-2 text-[0.88rem] font-medium text-err">
          {aviso ?? iniciar.error?.message ?? error?.message}
        </p>
      )}

      <h2 className="t-label mt-5 text-ink2">Para sair hoje e próximos dias</h2>
      <ul className="mt-2 flex flex-col gap-2.5">
        {data?.transferencias.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              disabled={iniciar.isPending}
              onClick={() => abrir(t.id)}
              className="w-full rounded-l border-(length:--border_w) border-line bg-surface p-3.5 text-left hover:bg-surface2"
            >
              <span className="flex items-center justify-between gap-2">
                <span className="font-display text-[0.95rem] font-bold">
                  {codigoTransferencia(t.id)}
                </span>
                {t.conferencia?.status === 'em-andamento' && (
                  <Etiqueta tom="aviso">
                    em andamento · {t.conferencia.caixasLidas}/{t.caixas}
                  </Etiqueta>
                )}
                {t.conferencia?.status === 'concluida' && (
                  <Etiqueta tom={t.conferencia.divergente ? 'aviso' : 'ok'}>
                    {t.conferencia.divergente ? 'conferida com divergência' : 'conferida'}
                  </Etiqueta>
                )}
              </span>
              <span className="mt-0.5 block font-semibold text-ink">{t.fornecedor}</span>
              <span className="block text-[0.84rem] text-ink3">
                {dataCurta(t.agendadaPara)}
                {t.frota && ` · frota ${t.frota}`} · {t.nfds} {t.nfds === 1 ? 'NFD' : 'NFDs'} ·{' '}
                {t.caixas} cxs
              </span>
            </button>
          </li>
        ))}
      </ul>
      {data && data.transferencias.length === 0 && (
        <EstadoVazio titulo="Nenhuma transferência em andamento">
          Quando houver transferência programada, ela aparece aqui para conferir.
        </EstadoVazio>
      )}
      {isPending && <CarregandoTabela rotulo="Carregando as transferências…" colunas={1} />}
    </section>
  );
}

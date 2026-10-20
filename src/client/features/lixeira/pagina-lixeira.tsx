import { RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  ABAS_LIXEIRA,
  DIAS_ALERTA_LIXEIRA,
  TIPO_DA_ABA,
  TITULOS_ABAS_LIXEIRA,
  textoDiasParaApagar,
  type AbaLixeira,
} from '@/shared/lixeira';
import { descreverPrazo } from '@/shared/retencao';
import { EstadoVazio } from '@/client/components/estado-vazio';
import { Abas } from '@/client/components/ui/abas';
import { Button } from '@/client/components/ui/button';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { cn } from '@/client/lib/utils';
import { useEsvaziar, useLixeira, useRestaurar, type ItemDaLixeira } from './usar-lixeira';

const chave = (i: { tipo: string; id: number }) => `${i.tipo}:${i.id}`;

function quando(ms: number) {
  const d = new Date(ms);
  const dia = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${dia} ${hora}`;
}

/** Lixeira (rodada 4, "Lixeira"): restauração e prazo até apagar de vez. */
export function PaginaLixeira() {
  const { data, error, isPending } = useLixeira();
  const restaurar = useRestaurar();
  const esvaziar = useEsvaziar();
  const [aba, setAba] = useState<AbaLixeira>('tudo');
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [confirmarEsvaziar, setConfirmarEsvaziar] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const itens = (data?.itens ?? []).filter((i) => aba === 'tudo' || i.tipo === TIPO_DA_ABA[aba]);
  const selecionados = itens.filter((i) => marcados.has(chave(i)));

  function alternar(item: ItemDaLixeira) {
    const novo = new Set(marcados);
    if (novo.has(chave(item))) novo.delete(chave(item));
    else novo.add(chave(item));
    setMarcados(novo);
  }

  function restaurarItens(lista: ItemDaLixeira[]) {
    setAviso(null);
    restaurar.mutate(
      lista.map(({ tipo, id }) => ({ tipo, id })),
      {
        onSuccess: ({ restaurados }) => {
          setMarcados(new Set());
          setAviso(restaurados === 1 ? 'Item restaurado.' : `${restaurados} itens restaurados.`);
        },
      },
    );
  }

  return (
    <div className="px-4 py-5 sm:px-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="t-h1 text-title">Lixeira</h1>
          {data && (
            <p className="mt-1 text-[0.92rem] text-ink2">
              Itens excluídos ficam aqui por{' '}
              <b className="text-ink">{descreverPrazo(data.prazo)}</b> (Admin › Retenção) e depois
              são apagados.
            </p>
          )}
        </div>
        <div className="flex gap-2">
          {selecionados.length > 0 && (
            <Button
              variant="secondary"
              disabled={restaurar.isPending}
              onClick={() => restaurarItens(selecionados)}
            >
              <RotateCcw aria-hidden />
              Restaurar {selecionados.length}
            </Button>
          )}
          <Button
            variant="ghost"
            className="text-err"
            disabled={!data?.itens.length}
            onClick={() => setConfirmarEsvaziar(true)}
          >
            <Trash2 aria-hidden />
            Esvaziar lixeira
          </Button>
        </div>
      </div>

      <div className="mt-4">
        <Abas
          rotulo="Tipos de item"
          ativa={aba}
          aoTrocar={setAba}
          abas={ABAS_LIXEIRA.map((valor) => ({
            valor,
            titulo: TITULOS_ABAS_LIXEIRA[valor],
            contador: data?.contadores[valor],
          }))}
        />
      </div>

      {(restaurar.error ?? esvaziar.error ?? error) && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {(restaurar.error ?? esvaziar.error ?? error)!.message}
        </p>
      )}
      {aviso && (
        <p role="status" className="mt-3 text-[0.9rem] font-medium text-ok">
          {aviso}
        </p>
      )}

      {isPending ? (
        <div className="mt-4 h-60 animate-pulse rounded-l bg-surface" />
      ) : !itens.length ? (
        <EstadoVazio tamanho="bloco" icone={Trash2} titulo="Lixeira vazia">
          O que for excluído aparece aqui e pode ser restaurado até o prazo.
        </EstadoVazio>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-l border-(length:--border_w) border-line bg-surface">
          <table data-tabela className="w-full border-collapse text-[0.875rem]">
            <thead>
              <tr className="border-b border-line">
                <th className="w-10 px-3 py-2.5">
                  <span className="sr-only">Marcar</span>
                </th>
                <th className="t-label px-3 py-2.5 text-left">Tipo</th>
                <th className="t-label px-3 py-2.5 text-left">Item</th>
                <th className="t-label px-3 py-2.5 text-left">Motivo</th>
                <th className="t-label px-3 py-2.5 text-left">Excluído por</th>
                <th className="t-label px-3 py-2.5 text-right">Quando</th>
                <th className="t-label px-3 py-2.5 text-right">Apaga em</th>
                <th className="px-3 py-2.5">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {itens.map((item) => (
                <tr key={chave(item)} className="border-b border-line2 last:border-b-0">
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      className="size-4 accent-(--primary)"
                      aria-label={`Marcar ${item.descricao}`}
                      checked={marcados.has(chave(item))}
                      onChange={() => alternar(item)}
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <Etiqueta>{item.rotulo}</Etiqueta>
                  </td>
                  <td className="px-3 py-2.5 font-semibold">{item.descricao}</td>
                  <td className="px-3 py-2.5 text-ink2">{item.motivo || '—'}</td>
                  <td className="px-3 py-2.5 text-ink2">{item.excluidoPor}</td>
                  <td className="num px-3 py-2.5 text-right whitespace-nowrap text-ink2">
                    {quando(item.excluidoEm)}
                  </td>
                  <td
                    className={cn(
                      'num px-3 py-2.5 text-right whitespace-nowrap',
                      item.diasParaApagar <= DIAS_ALERTA_LIXEIRA
                        ? 'font-semibold text-err'
                        : 'text-ink2',
                    )}
                  >
                    {textoDiasParaApagar(item.diasParaApagar)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={restaurar.isPending}
                      onClick={() => restaurarItens([item])}
                    >
                      <RotateCcw aria-hidden />
                      Restaurar
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-[0.8rem] text-ink3">
        Restaurar uma NFD traz de volta fotos, e-mails e histórico. Excluir e restaurar exigem
        permissão.
      </p>

      <Confirmacao
        aberto={confirmarEsvaziar}
        aoFechar={() => setConfirmarEsvaziar(false)}
        titulo="Esvaziar a lixeira?"
        rotuloConfirmar={esvaziar.isPending ? 'Apagando…' : 'Apagar de vez'}
        ocupado={esvaziar.isPending}
        aoConfirmar={() =>
          esvaziar.mutate(undefined, {
            onSuccess: ({ apagados, restantes }) => {
              setConfirmarEsvaziar(false);
              setMarcados(new Set());
              setAviso(
                restantes
                  ? `${apagados} itens apagados. Ainda há ${restantes}: esvazie de novo.`
                  : 'Lixeira esvaziada.',
              );
            },
          })
        }
      >
        Tudo o que está na lixeira será apagado de vez, com fotos e arquivos. Não dá para desfazer.
      </Confirmacao>
    </div>
  );
}

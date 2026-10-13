import { ChevronDown, ChevronRight, TriangleAlert, X } from 'lucide-react';
import { useId, useState } from 'react';
import { ROTULOS_TIPO_NOTA, type TipoNota } from '@/shared/alertas';
import type { CategoriaArquivo } from '@/shared/arquivos';
import {
  formatarMoeda,
  formatarNumeroNota,
  formatarPercentual,
  formatarPeso,
} from '@/shared/formatacao';
import { Placa } from '@/client/components/placa';
import { Situacao, TipoDaNota } from '@/client/components/situacao';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { useToque } from '@/client/lib/usar-tela';
import { cn } from '@/client/lib/utils';
import { ComunicadoDaNota, FotosDaNota } from './arquivos-da-nota';
import { CampoPallets } from './campo-pallets';
import { pendencia, rotuloDaNota, semFotos, tipoDaNota, type Leitura } from './leituras';
import { MotivoRejeicao } from './motivo-rejeicao';

type Props = {
  leitura: Leitura;
  aberta: boolean;
  aoAlternar: () => void;
  aoMudar: (mudanca: Partial<Leitura>) => void;
  aoRemover: () => void;
  aoAdicionarArquivos: (categoria: CategoriaArquivo, arquivos: File[]) => void;
  aoRemoverArquivo: (idLocal: string) => void;
};

/** Uma nota lida no grupo do fornecedor: linha resumida e, aberta, o que o usuário informa. */
export function NotaLida({
  leitura,
  aberta,
  aoAlternar,
  aoMudar,
  aoRemover,
  aoAdicionarArquivos,
  aoRemoverArquivo,
}: Props) {
  const nota = leitura.dados!.nota;
  const tipo = tipoDaNota(leitura);
  const falta = pendencia(leitura);
  const id = useId();
  const toque = useToque();
  const Chevron = aberta ? ChevronDown : ChevronRight;

  const origem = nota.nfOrigem
    ? [
        formatarNumeroNota(nota.nfOrigem.numero),
        nota.percentualDevolvido != null && formatarPercentual(nota.percentualDevolvido),
        nota.documento === 'nf-venda' && '100%',
      ]
        .filter(Boolean)
        .join(' · ')
    : '—';
  const volumes = nota.volumes.quantidade
    ? `${nota.volumes.quantidade} ${nota.volumes.especie.toLowerCase()} · ${formatarPeso(nota.pesoBruto)}`
    : '—';

  return (
    <div className="border-b border-line2 last:border-0">
      <button
        type="button"
        onClick={aoAlternar}
        aria-expanded={aberta}
        aria-controls={`${id}-corpo`}
        aria-label={`Nota ${rotuloDaNota(leitura)}`}
        className="grid h-14 w-full grid-cols-[18px_auto_72px_minmax(0,1.1fr)_minmax(0,1fr)_auto_128px] items-center gap-3 px-3.5 text-left text-[0.84rem] hover:bg-surface2"
      >
        <Chevron aria-hidden className="size-4 text-ink3" />
        <span>
          <Placa>{rotuloDaNota(leitura)}</Placa>
        </span>
        <span>{tipo ? <TipoDaNota tipo={tipo} /> : <span className="text-ink3">—</span>}</span>
        <Dado rotulo="NF de origem" valor={origem} />
        <Dado rotulo="Volumes" valor={volumes} />
        <span className="text-right">
          <span className="block text-[0.78rem] text-ink3">Valor</span>
          <b className="tabular-nums">{formatarMoeda(Math.round(nota.valorTotal * 100))}</b>
        </span>
        <span className="text-right">
          {falta ? (
            <Situacao tom={falta === 'Enviando arquivos' ? 'pendente' : 'venda'}>{falta}</Situacao>
          ) : semFotos(leitura) ? (
            <Situacao tom="venda">Sem fotos</Situacao>
          ) : (
            <Situacao tom="ok">Pronta</Situacao>
          )}
        </span>
      </button>

      {aberta && (
        <div
          id={`${id}-corpo`}
          className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-5 pt-1.5 pr-3.5 pb-4 pl-11"
        >
          <div className="flex min-w-0 flex-col gap-4">
            <FotosDaNota
              toque={toque}
              arquivos={leitura.arquivos}
              aoAdicionar={(arquivos) => aoAdicionarArquivos('foto', arquivos)}
              aoRemover={aoRemoverArquivo}
            />
            {!nota.tipo && nota.documento === 'nfd' && (
              <EscolhaDoTipo
                nome={`${id}-tipo`}
                valor={leitura.tipo}
                aoMudar={(tipo) => aoMudar({ tipo })}
                className="mb-4"
              />
            )}

            <Itens itens={nota.itens} />
            {nota.motivo && (
              <p className="mt-1.5 text-[0.8rem] text-ink3">
                Motivo na NFD: {nota.motivo.toLowerCase()}
              </p>
            )}
            {!nota.fornecedorConfere && (
              <p className="mt-2 flex gap-1.5 text-[0.8rem] font-medium text-warn">
                <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />O CNPJ da NF de
                origem não é o do fornecedor da nota. Confira antes de lançar.
              </p>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            {tipo === 'rejeicao' && (
              <MotivoRejeicao
                id={`${id}-motivo`}
                valor={leitura.motivo}
                aoMudar={(motivo) => aoMudar({ motivo })}
              />
            )}
            <div
              className={cn(
                'grid items-start gap-3',
                // No toque, os pallets maiores ficam sozinhos e o comunicado vai embaixo.
                toque ? 'grid-cols-1' : 'grid-cols-[110px_minmax(0,1fr)]',
              )}
            >
              {toque ? (
                <div className="max-w-44">
                  <CampoPallets
                    id={`${id}-pallets`}
                    valor={leitura.pallets}
                    aoMudar={(pallets) => aoMudar({ pallets })}
                    erro={falta === 'Pallets inválidos' ? 'Use um número inteiro.' : undefined}
                  />
                </div>
              ) : (
                <Campo
                  id={`${id}-pallets`}
                  rotulo="Pallets"
                  erro={falta === 'Pallets inválidos' ? 'Use um número inteiro.' : undefined}
                >
                  <Entrada
                    id={`${id}-pallets`}
                    inputMode="numeric"
                    value={leitura.pallets}
                    aria-invalid={falta === 'Pallets inválidos'}
                    onChange={(e) => aoMudar({ pallets: e.target.value })}
                  />
                </Campo>
              )}
              <ComunicadoDaNota
                id={`${id}-comunicado`}
                arquivos={leitura.arquivos}
                aoAdicionar={(arquivos) => aoAdicionarArquivos('comunicado', arquivos)}
                aoRemover={aoRemoverArquivo}
              />
            </div>
            <Campo id={`${id}-obs`} rotulo="Observações">
              <Entrada
                id={`${id}-obs`}
                className={cn(toque && 'h-12')}
                value={leitura.observacoes}
                maxLength={1000}
                onChange={(e) => aoMudar({ observacoes: e.target.value })}
              />
            </Campo>
            <div>
              <Button variant="ghost" size="sm" onClick={aoRemover}>
                <X aria-hidden />
                Tirar da lista
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Falta ou avaria, quando o texto da NFD não diz (escolha pelo papel). */
export function EscolhaDoTipo({
  nome,
  valor,
  aoMudar,
  grande = false,
  className,
}: {
  nome: string;
  valor: TipoNota | null;
  aoMudar: (tipo: TipoNota) => void;
  /** Alvos de toque maiores (coletor). */
  grande?: boolean;
  className?: string;
}) {
  return (
    <fieldset className={className}>
      <legend className="mb-2 text-[0.84rem] font-semibold text-ink2">
        Tipo da NFD <span className="text-err">*</span>
      </legend>
      <p className="mb-2 text-[0.8rem] text-ink3">
        O texto da nota não diz se é falta ou avaria. Escolha pelo papel.
      </p>
      <div className="flex gap-2">
        {(['falta', 'avaria'] as const).map((t) => (
          <label
            key={t}
            className={cn(
              'flex flex-1 items-center gap-2 rounded-m border-(length:--border_w) border-line bg-surface px-3 text-[0.875rem]',
              grande ? 'h-12' : 'h-ctl',
              valor === t && 'border-primary shadow-[inset_0_0_0_1px_var(--primary)]',
            )}
          >
            <input type="radio" name={nome} checked={valor === t} onChange={() => aoMudar(t)} />
            {ROTULOS_TIPO_NOTA[t]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Dado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <span className="min-w-0 truncate">
      <span className="block text-[0.78rem] text-ink3">{rotulo}</span>
      <span className="tabular-nums">{valor}</span>
    </span>
  );
}

function Itens({ itens }: { itens: NonNullable<Leitura['dados']>['nota']['itens'] }) {
  const [todos, setTodos] = useState(false);
  const visiveis = todos ? itens : itens.slice(0, 3);
  if (!itens.length) return null;
  return (
    <div>
      <p className="t-label mb-2">Itens da nota</p>
      <table className="w-full border-collapse text-[0.84rem]">
        <tbody>
          {visiveis.map((item, i) => (
            <tr key={i} className="border-b border-line2">
              <td className="py-1.5">
                {item.descricao}
                {item.variacao && <span className="text-ink2"> · {item.variacao}</span>}
              </td>
              <td className="num py-1.5 pl-2.5 whitespace-nowrap">
                {item.quantidade.toLocaleString('pt-BR')} {item.unidade}
              </td>
              <td className="num py-1.5 pl-2.5 whitespace-nowrap">
                {formatarMoeda(Math.round(item.valor * 100))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {itens.length > 3 && (
        <button
          type="button"
          onClick={() => setTodos(!todos)}
          className="mt-1.5 text-[0.8rem] text-ink2 underline-offset-2 hover:underline"
        >
          {todos ? 'Mostrar menos' : `+ ${itens.length - 3} itens`}
        </button>
      )}
    </div>
  );
}

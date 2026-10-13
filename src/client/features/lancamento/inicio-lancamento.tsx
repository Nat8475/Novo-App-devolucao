import { FileCode2, Keyboard, ScanBarcode, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatarHora, formatarMoeda, formatarNumeroNota } from '@/shared/formatacao';
import { Placa } from '@/client/components/placa';
import { SituacaoNota, TipoDaNota } from '@/client/components/situacao';
import { Aviso } from '@/client/components/ui/aviso';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { cn } from '@/client/lib/utils';
import { useLancadasHoje } from './usar-lancamento';

/** Tela inicial do lançamento (rodada 3a, tela 1): leitura em destaque e os três caminhos. */
export function InicioLancamento({
  campo,
  errosArquivos,
  aoLeitor,
  aoEnviarXml,
  aoManual,
}: {
  campo: ReactNode;
  errosArquivos: string[];
  aoLeitor: () => void;
  aoEnviarXml: () => void;
  /** Ausente sem a permissão "Lançamento manual". */
  aoManual?: () => void;
}) {
  const { data: hoje = [] } = useLancadasHoje();

  return (
    <section>
      <h1 className="t-display text-title">Novo lançamento</h1>
      <p className="mt-1.5 mb-5 text-[0.9rem] text-ink2">
        Comece lendo o código de barras do DANFE impresso.
      </p>
      {campo}
      {errosArquivos.length > 0 && (
        <div className="mt-3">
          <ErrosArquivos erros={errosArquivos} />
        </div>
      )}

      <div className="mx-auto mt-8.5 flex max-w-190 flex-col items-center">
        <div className="grid w-full gap-4 sm:grid-cols-3">
          <Caminho
            icone={ScanBarcode}
            titulo="Leitor de código"
            texto="Aponte para o código de barras do DANFE. Cada leitura entra na lista na hora."
            aoClicar={aoLeitor}
          />
          <Caminho
            icone={FileCode2}
            titulo="Enviar XML"
            texto="Quando já tiver o arquivo da nota. Aceita vários de uma vez."
            aoClicar={aoEnviarXml}
          />
          <Caminho
            icone={Keyboard}
            titulo="Lançamento manual"
            texto="Sem XML e sem leitura. Requer permissão."
            selo={aoManual ? undefined : 'Sem permissão'}
            aoClicar={aoManual}
          />
        </div>

        {hoje.length > 0 && (
          <div className="mt-7 w-full">
            <h2 className="t-label mb-2">Lançados hoje</h2>
            <div className="overflow-x-auto rounded-l border-(length:--border_w) border-line bg-surface">
              <table className="w-full border-collapse text-[0.875rem]">
                <tbody>
                  {hoje.map((n) => (
                    <tr key={n.id} className="border-b border-line2 last:border-0">
                      <td className="py-3 pr-2 pl-3.5">
                        <Placa>
                          {n.documento === 'nf-venda' ? 'NF ' : ''}
                          {formatarNumeroNota(n.numero)}
                        </Placa>
                      </td>
                      <td className="px-2">
                        <TipoDaNota tipo={n.tipo} />
                      </td>
                      <td className="px-2 font-semibold">{n.fornecedor}</td>
                      <td className="num px-2 whitespace-nowrap">
                        {formatarMoeda(n.valorCentavos)}
                      </td>
                      <td className="px-2">
                        <SituacaoNota status={n.status} />
                      </td>
                      <td className="py-3 pr-3.5 pl-2 text-[0.8rem] whitespace-nowrap text-ink3">
                        {formatarHora(n.lancadaEm)} · {n.por}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function Caminho({
  icone: Icone,
  titulo,
  texto,
  selo,
  aoClicar,
}: {
  icone: LucideIcon;
  titulo: string;
  texto: string;
  selo?: string;
  aoClicar?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      disabled={!aoClicar}
      className={cn(
        'flex flex-col justify-start rounded-l border-(length:--border_w) border-line bg-surface p-4 text-left',
        aoClicar ? 'hover:border-primary' : 'cursor-not-allowed opacity-70',
      )}
    >
      <span className="flex w-full items-start justify-between">
        <span className="grid size-9 place-items-center rounded-[10px] bg-sel text-primary [[data-tema=escuro]_&]:text-ink">
          <Icone aria-hidden className="size-4.5" />
        </span>
        {selo && <Etiqueta>{selo}</Etiqueta>}
      </span>
      <b className="mt-2.5 block text-[0.9rem]">{titulo}</b>
      <span className="mt-1 block text-[0.8rem] leading-[1.45] text-ink2">{texto}</span>
    </button>
  );
}

export function ErrosArquivos({ erros }: { erros: string[] }) {
  return (
    <Aviso tom="alerta">
      <p className="font-semibold">
        {erros.length === 1
          ? 'Um arquivo não foi lido.'
          : `${erros.length} arquivos não foram lidos.`}
      </p>
      <ul>
        {erros.map((e) => (
          <li key={e}>{e}</li>
        ))}
      </ul>
    </Aviso>
  );
}

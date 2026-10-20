import { HardDrive } from 'lucide-react';
import { formatarTamanho } from '@/shared/formatacao';
import { descreverPrazo } from '@/shared/retencao';
import { Situacao } from '@/client/components/situacao';
import { Aviso } from '@/client/components/ui/aviso';
import { cn } from '@/client/lib/utils';
import { useArmazenamento } from './usar-auditoria';

/**
 * Armazenamento de arquivos (rodada 3c, "Integrações"; requisitos §17 e §18.2): espaço usado no
 * R2 por tipo de arquivo, com aviso a partir de 80% do limite do plano grátis.
 */
export function CartaoArmazenamento() {
  const { data, isPending, error } = useArmazenamento();
  const porcentagem = data ? Math.round(data.fracao * 1000) / 10 : 0;

  return (
    <article
      aria-label="Armazenamento de arquivos"
      className="flex flex-col gap-4 rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
    >
      <header className="flex items-start gap-3">
        <span className="grid size-9.5 shrink-0 place-items-center rounded-[10px] bg-sel text-primary [[data-tema=escuro]_&]:text-ink">
          <HardDrive aria-hidden className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold">Armazenamento de arquivos</h3>
          <p className="text-[0.84rem] text-ink3">Fotos, comprovantes e PDFs de relatórios</p>
        </div>
        {data && (
          <Situacao tom={data.aviso ? 'pendente' : 'ok'}>
            {data.aviso ? 'Quase cheio' : 'Conectado'}
          </Situacao>
        )}
      </header>

      {isPending && <p className="text-[0.88rem] text-ink3">Medindo o espaço usado…</p>}
      {error && <Aviso tom="alerta">{error.message}</Aviso>}

      {data && (
        <>
          <div>
            <div className="flex items-center justify-between text-[0.9rem]">
              <span>Espaço usado</span>
              <b className="tabular-nums">
                {formatarTamanho(data.usadoBytes)} de {formatarTamanho(data.limiteBytes)}
              </b>
            </div>
            <div
              role="meter"
              aria-label="Espaço usado no armazenamento"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={porcentagem}
              aria-valuetext={`${porcentagem.toLocaleString('pt-BR')}%`}
              className="mt-2 h-2 overflow-hidden rounded-full bg-line2"
            >
              <div
                className={cn('h-full rounded-full', data.aviso ? 'bg-pend' : 'bg-navy')}
                style={{ width: `${Math.min(1, data.fracao) * 100}%` }}
              />
            </div>
          </div>

          {data.aviso && (
            <Aviso tom="alerta">
              O armazenamento passou de {Math.round(data.avisoAPartirDe * 100)}% do limite do plano
              grátis. Reduza o prazo de guarda das fotos em Retenção ou ative o plano pago do R2.
            </Aviso>
          )}

          {data.categorias.length > 0 && (
            <ul className="flex flex-col text-[0.86rem]">
              {data.categorias.map((c) => (
                <li
                  key={c.categoria}
                  className="flex items-center justify-between border-b border-line2 py-1.5 last:border-0"
                >
                  <span className="text-ink2">
                    {c.nome}{' '}
                    <span className="text-ink3">
                      · {c.objetos.toLocaleString('pt-BR')}{' '}
                      {c.objetos === 1 ? 'arquivo' : 'arquivos'}
                    </span>
                  </span>
                  <span className="tabular-nums">{formatarTamanho(c.bytes)}</span>
                </li>
              ))}
            </ul>
          )}

          <p className="text-[0.8rem] text-ink3">
            Aviso automático a partir de {Math.round(data.avisoAPartirDe * 100)}%. Fotos apagadas
            após {descreverPrazo(data.retencaoFotos)} (Retenção).
            {data.xmls.quantidade > 0 &&
              ` Os XMLs das notas ficam no banco (${data.xmls.quantidade.toLocaleString('pt-BR')}, ${formatarTamanho(data.xmls.bytes)}) e não contam aqui.`}
            {data.parcial && ' Medição parcial: o armazenamento tem mais de 10 mil arquivos.'}
          </p>
        </>
      )}
    </article>
  );
}

import { Camera, CircleAlert, FileText, ImagePlus, LoaderCircle, Paperclip, X } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { formatarTamanho, LIMITES_ARQUIVO } from '@/shared/arquivos';
import { cn } from '@/client/lib/utils';
import type { ArquivoDaNota } from './leituras';

type Props = {
  arquivos: ArquivoDaNota[];
  aoAdicionar: (arquivos: File[]) => void;
  aoRemover: (idLocal: string) => void;
};

/**
 * Fotos da nota com o carimbo já gravado (rodada 3a, tela 2: "Fotos · carimbo automático").
 * Na tela de toque (tablet e coletor, rodada 8), quadros grandes com "Tirar foto" (abre a
 * câmera) e "Da galeria".
 */
export function FotosDaNota({
  arquivos,
  aoAdicionar,
  aoRemover,
  bloqueio,
  toque = false,
}: Props & {
  /** Motivo para ainda não aceitar fotos (ex.: falta o número da nota, que vai no carimbo). */
  bloqueio?: string;
  toque?: boolean;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const fotos = arquivos.filter((a) => a.categoria === 'foto');
  const cheio = fotos.length >= LIMITES_ARQUIVO.foto.maximoPorNota;
  const quadro = toque ? 'h-24 w-[calc(50%-0.25rem)] sm:w-40' : 'h-18 w-24';

  return (
    <div>
      <p className="t-label mb-2 flex items-center gap-1.5">
        Fotos · <Camera aria-hidden className="size-3.5" /> carimbo automático
      </p>
      <ul className="flex flex-wrap gap-2" aria-label="Fotos da nota">
        {fotos.map((foto) => (
          <li
            key={foto.idLocal}
            className={cn(
              'relative grid place-items-center overflow-hidden rounded-[8px] border border-line bg-surface2 text-ink3',
              quadro,
            )}
          >
            {foto.previa ? (
              <img src={foto.previa} alt={foto.nome} className="size-full object-cover" />
            ) : (
              <LoaderCircle aria-hidden className="size-5 animate-spin" />
            )}
            <EstadoArquivo arquivo={foto} />
            <button
              type="button"
              onClick={() => aoRemover(foto.idLocal)}
              aria-label={`Tirar a foto ${foto.nome}`}
              className={cn(
                'absolute top-1 right-1 grid place-items-center rounded-full bg-surface text-ink2 shadow hover:text-err',
                toque ? 'size-8' : 'size-5.5',
              )}
            >
              <X aria-hidden className={toque ? 'size-4.5' : 'size-3.5'} />
            </button>
          </li>
        ))}
        {!cheio && toque && (
          <li className={quadro}>
            <BotaoFoto bloqueio={bloqueio} aoClicar={() => camera.current?.click()}>
              <Camera aria-hidden className="size-5" />
              Tirar foto
            </BotaoFoto>
          </li>
        )}
        {!cheio && (
          <li className={quadro}>
            <BotaoFoto bloqueio={bloqueio} aoClicar={() => entrada.current?.click()}>
              <ImagePlus aria-hidden className={toque ? 'size-5' : 'size-4.5'} />
              {toque ? 'Da galeria' : 'Adicionar fotos'}
            </BotaoFoto>
          </li>
        )}
      </ul>
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        aria-label="Tirar foto com a câmera"
        onChange={(e) => {
          aoAdicionar(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
      <input
        ref={entrada}
        type="file"
        accept="image/*"
        multiple
        hidden
        aria-label="Escolher fotos"
        onChange={(e) => {
          aoAdicionar(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
      {bloqueio && <p className="mt-1.5 text-[0.8rem] text-ink3">{bloqueio}</p>}
      <ErrosDosArquivos arquivos={fotos} />
    </div>
  );
}

function BotaoFoto({
  bloqueio,
  aoClicar,
  children,
}: {
  bloqueio?: string;
  aoClicar: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={Boolean(bloqueio)}
      title={bloqueio}
      onClick={aoClicar}
      className="grid size-full place-items-center rounded-[8px] border-[1.5px] border-dashed border-line bg-surface text-center text-[0.78rem] leading-tight text-ink2 hover:border-primary disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span className="flex flex-col items-center gap-1">{children}</span>
    </button>
  );
}

/** Comunicado de retorno (arquivos), por nota (requisitos §7). */
export function ComunicadoDaNota({ id, arquivos, aoAdicionar, aoRemover }: Props & { id: string }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [arrastando, setArrastando] = useState(false);
  const comunicados = arquivos.filter((a) => a.categoria === 'comunicado');
  const cheio = comunicados.length >= LIMITES_ARQUIVO.comunicado.maximoPorNota;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[0.84rem] font-semibold text-ink2">
        Comunicado de retorno
      </label>
      {comunicados.length > 0 && (
        <ul className="flex flex-col gap-1">
          {comunicados.map((a) => (
            <li
              key={a.idLocal}
              className="flex items-center gap-2 rounded-m border border-line bg-surface2 px-2.5 py-1.5 text-[0.8rem]"
            >
              {a.estado === 'enviado' ? (
                <FileText aria-hidden className="size-3.5 shrink-0 text-ink3" />
              ) : a.estado === 'erro' ? (
                <CircleAlert aria-hidden className="size-3.5 shrink-0 text-err" />
              ) : (
                <LoaderCircle aria-hidden className="size-3.5 shrink-0 animate-spin text-info" />
              )}
              <span className="min-w-0 flex-1 truncate">{a.nome}</span>
              <span className="text-ink3 tabular-nums">{formatarTamanho(a.tamanho)}</span>
              <button
                type="button"
                onClick={() => aoRemover(a.idLocal)}
                aria-label={`Tirar ${a.nome}`}
                className="text-ink3 hover:text-err"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!cheio && (
        <button
          id={id}
          type="button"
          onClick={() => entrada.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastando(false);
            aoAdicionar(Array.from(e.dataTransfer.files));
          }}
          className={cn(
            'flex h-ctl items-center gap-2 rounded-m border-[1.5px] border-dashed border-line px-3 text-left text-[0.84rem] text-ink2 hover:border-primary',
            arrastando && 'border-primary bg-sel',
          )}
        >
          <Paperclip aria-hidden className="size-4 shrink-0" />
          Arraste ou escolha o arquivo
        </button>
      )}
      <input
        ref={entrada}
        type="file"
        accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
        multiple
        hidden
        aria-label="Escolher arquivo do comunicado"
        onChange={(e) => {
          aoAdicionar(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
      <ErrosDosArquivos arquivos={comunicados} />
    </div>
  );
}

function EstadoArquivo({ arquivo }: { arquivo: ArquivoDaNota }) {
  if (arquivo.estado === 'enviado' || arquivo.estado === 'preparando') return null;
  return (
    <span
      className={cn(
        'absolute inset-x-0 bottom-0 px-1.5 py-0.5 text-[0.65rem] font-semibold',
        arquivo.estado === 'erro' ? 'bg-err-bg text-err' : 'bg-info-bg text-info',
      )}
    >
      {arquivo.estado === 'erro' ? 'Não enviada' : 'Enviando…'}
    </span>
  );
}

function ErrosDosArquivos({ arquivos }: { arquivos: ArquivoDaNota[] }) {
  const comErro = arquivos.filter((a) => a.estado === 'erro');
  if (!comErro.length) return null;
  return (
    <ul role="alert" className="mt-1.5 text-[0.8rem] font-medium text-err">
      {comErro.map((a) => (
        <li key={a.idLocal}>
          {a.nome}: {a.mensagem} Tire o arquivo para lançar.
        </li>
      ))}
    </ul>
  );
}

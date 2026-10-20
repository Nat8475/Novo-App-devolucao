import { Camera, ScanBarcode } from 'lucide-react';
import { useState, type Ref } from 'react';
import { conferirChave, MENSAGENS_CHAVE, normalizarChave } from '@/shared/nfe/chave-acesso';
import { cn } from '@/client/lib/utils';

type Props = {
  placeholder: string;
  grande?: boolean;
  consultando: boolean;
  /** Recebe a chave já conferida (44 dígitos, dígito verificador certo). */
  aoLer: (chave: string) => void;
  /** Mensagem sobre a última leitura (ex.: "Esta nota já está na lista."). */
  aviso?: string | null;
  ref?: Ref<HTMLInputElement>;
  /** Botão para ler pela câmera (tablet e coletor; rodada 8, "toque na câmera"). */
  aoAbrirCamera?: () => void;
};

/**
 * Campo de leitura do código de barras do DANFE (rodada 3a): o leitor digita os 44 dígitos e
 * o Enter; a chave entra na lista e o campo fica pronto para a próxima, sem usar o mouse.
 */
export function CampoLeitura({
  placeholder,
  grande,
  consultando,
  aoLer,
  aviso,
  ref,
  aoAbrirCamera,
}: Props) {
  const [valor, setValor] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  function enviar(texto: string) {
    const problema = conferirChave(texto);
    if (problema) {
      if (problema !== 'vazia') setErro(MENSAGENS_CHAVE[problema]);
      return;
    }
    setErro(null);
    setValor('');
    aoLer(normalizarChave(texto));
  }

  const estado = erro
    ? { texto: 'Chave inválida', classe: 'bg-err-bg text-err' }
    : consultando
      ? { texto: 'Consultando', classe: 'bg-info-bg text-info' }
      : { texto: 'Pronto para ler', classe: 'bg-info-bg text-info' };
  const mensagem = erro ?? aviso;

  return (
    <div>
      <div
        data-tour="leitura"
        className={cn(
          'flex items-center gap-3 rounded-l border-2 bg-surface px-4',
          erro ? 'border-err' : 'border-primary',
          grande ? 'h-19' : 'h-16',
        )}
      >
        <ScanBarcode
          aria-hidden
          className={cn('shrink-0 text-primary', grande ? 'size-7' : 'size-6')}
        />
        <input
          ref={ref}
          value={valor}
          autoFocus
          inputMode="numeric"
          autoComplete="off"
          aria-label="Leitura de código"
          aria-invalid={Boolean(erro)}
          aria-describedby={mensagem ? 'leitura-mensagem' : undefined}
          placeholder={placeholder}
          onChange={(e) => {
            const texto = e.target.value;
            setValor(texto);
            setErro(null);
            // Leitor sem Enter: com 44 dígitos certos, já entra na lista.
            if (normalizarChave(texto).length === 44 && !conferirChave(texto)) enviar(texto);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              enviar(valor);
            }
          }}
          className={cn(
            'min-w-0 flex-1 border-0 bg-transparent tracking-[0.02em] text-ink tabular-nums outline-none placeholder:text-ink3',
            grande ? 'text-[1.25rem]' : 'text-[1.15rem]',
          )}
        />
        <span
          aria-live="polite"
          className={cn(
            'rounded-full px-2.5 py-0.75 font-display text-[0.84rem] font-semibold tracking-[0.08em] whitespace-nowrap uppercase',
            estado.classe,
          )}
        >
          {estado.texto}
        </span>
        {aoAbrirCamera && (
          <button
            type="button"
            onClick={aoAbrirCamera}
            aria-label="Ler pela câmera"
            className="-mr-1.5 grid size-11 shrink-0 place-items-center rounded-m text-ink2 hover:bg-surface2 hover:text-ink"
          >
            <Camera aria-hidden className="size-5.5" />
          </button>
        )}
      </div>
      {mensagem && (
        <p
          id="leitura-mensagem"
          role={erro ? 'alert' : 'status'}
          className={cn('mt-1.5 text-[0.84rem]', erro ? 'font-medium text-err' : 'text-ink2')}
        >
          {mensagem}
        </p>
      )}
    </div>
  );
}

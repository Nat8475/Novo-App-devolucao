import { Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { conferirAssinatura } from '@/shared/arquivos';
import { Button } from '@/client/components/ui/button';
import { Interruptor } from '@/client/components/ui/interruptor';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { cn } from '@/client/lib/utils';
import {
  useRemoverAssinatura,
  useSalvarAssinatura,
  useSalvarPreferencias,
} from './usar-preferencias';

const OPCOES_LEITURA = [
  { chave: 'leituraSom', rotulo: 'Som' },
  { chave: 'leituraVibracao', rotulo: 'Vibração' },
  { chave: 'leituraContinua', rotulo: 'Leitura contínua' },
] as const;

const OPCOES_MENU = [
  { valor: 'lateral', rotulo: 'Lateral' },
  { valor: 'topo', rotulo: 'Topo' },
] as const;

/**
 * Meu perfil (rodada 3c): assinatura dos e-mails e preferências. Por enquanto a posição do
 * menu e a leitura de código; as demais opções entram com a personalização completa (Fase 3).
 */
export function PaginaPerfil() {
  const { data: usuario } = useSessao();
  const salvar = useSalvarPreferencias();
  if (!usuario) return null;

  const atual = usuario.preferencias.posicaoMenu;

  return (
    <section className="max-w-3xl">
      <h1 className="t-display text-title">Meu perfil</h1>
      <p className="mt-2 text-ink2">
        Sua assinatura de e-mail e suas preferências. Ficam na sua conta e valem em qualquer
        computador.
      </p>

      <Assinatura usuarioId={usuario.id} temAssinatura={usuario.temAssinatura} />

      <div className="mt-6 rounded-l border-(length:--border_w) border-line bg-surface px-5">
        <div className="flex flex-wrap items-center gap-4 py-4">
          <div className="w-44">
            <p id="rotulo-posicao-menu" className="text-[0.9rem] font-semibold text-ink">
              Posição do menu
            </p>
            <p className="text-[0.8rem] text-ink3">Lateral ou no topo</p>
          </div>
          <div
            role="radiogroup"
            aria-labelledby="rotulo-posicao-menu"
            className="inline-flex rounded-m border-(length:--border_w) border-line bg-surface p-0.75"
          >
            {OPCOES_MENU.map(({ valor, rotulo }) => (
              <button
                key={valor}
                type="button"
                role="radio"
                aria-checked={atual === valor}
                disabled={salvar.isPending}
                onClick={() => salvar.mutate({ posicaoMenu: valor })}
                className={cn(
                  'h-[calc(var(--ctl)-10px)] rounded-s px-3 text-[0.84rem] font-semibold',
                  atual === valor
                    ? 'bg-surface2 text-ink shadow-[inset_0_0_0_1px_var(--line)]'
                    : 'text-ink2 hover:text-ink',
                )}
              >
                {rotulo}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 border-t-(length:--border_w) border-line py-4">
          <div className="w-44">
            <p className="text-[0.9rem] font-semibold text-ink">Leitura de código</p>
            <p className="text-[0.8rem] text-ink3">Na conferência por bipagem</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.86rem] text-ink2">
            {OPCOES_LEITURA.map(({ chave, rotulo }) => (
              <label key={chave} className="flex items-center gap-2">
                <Interruptor
                  checked={usuario.preferencias[chave]}
                  disabled={salvar.isPending}
                  onCheckedChange={(v) => salvar.mutate({ [chave]: v })}
                />
                {rotulo}
              </label>
            ))}
          </div>
        </div>
      </div>

      {salvar.error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          Não foi possível salvar a preferência. Tente de novo.
        </p>
      )}
    </section>
  );
}

/** Assinatura dos e-mails (requisitos §6.5; rodada 3c, "Meu perfil"). */
function Assinatura({ usuarioId, temAssinatura }: { usuarioId: number; temAssinatura: boolean }) {
  const entrada = useRef<HTMLInputElement>(null);
  const salvar = useSalvarAssinatura();
  const remover = useRemoverAssinatura();
  const [erro, setErro] = useState<string | null>(null);
  // Muda a cada troca, para a imagem nova aparecer na hora.
  const [versao, setVersao] = useState(0);

  function escolher(arquivo: File | undefined) {
    if (entrada.current) entrada.current.value = '';
    if (!arquivo) return;
    const problema = conferirAssinatura(arquivo);
    setErro(problema);
    if (problema) return;
    salvar.mutate(arquivo, {
      onSuccess: () => setVersao((v) => v + 1),
      onError: (e) => setErro(e.message),
    });
  }

  return (
    <section
      aria-labelledby="titulo-assinatura"
      className="mt-6 rounded-l border-(length:--border_w) border-line bg-surface p-5"
    >
      <h2 id="titulo-assinatura" className="t-h3 text-title">
        Assinatura dos e-mails
      </h2>
      <div className="mt-3 grid min-h-28 place-items-center rounded-m border-(length:--border_w) border-line p-4">
        {temAssinatura ? (
          <img
            src={`/api/perfil/assinatura/${usuarioId}?v=${versao}`}
            alt="Sua assinatura"
            className="max-h-40 max-w-full rounded-s bg-white object-contain"
          />
        ) : (
          <p className="rounded-m border border-dashed border-line px-6 py-6 text-[0.84rem] text-ink3">
            Sem imagem de assinatura · 600×160
          </p>
        )}
      </div>
      <input
        ref={entrada}
        type="file"
        accept="image/png,image/jpeg"
        hidden
        data-testid="arquivo-assinatura"
        onChange={(e) => escolher(e.target.files?.[0])}
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          disabled={salvar.isPending}
          onClick={() => entrada.current?.click()}
        >
          <Upload aria-hidden />
          {salvar.isPending ? 'Enviando…' : temAssinatura ? 'Trocar imagem' : 'Enviar imagem'}
        </Button>
        {temAssinatura && (
          <Button variant="ghost" disabled={remover.isPending} onClick={() => remover.mutate()}>
            Remover
          </Button>
        )}
      </div>
      <p className="mt-2 text-[0.8rem] text-ink3">
        PNG ou JPG até 300 KB. Aparece no fim dos e-mails que você envia.
      </p>
      {erro && (
        <p role="alert" className="mt-2 text-[0.84rem] font-medium text-err">
          {erro}
        </p>
      )}
    </section>
  );
}

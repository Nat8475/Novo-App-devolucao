import { Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { AlteracaoPreferencias } from '@/shared/preferencias';
import { conferirAssinatura } from '@/shared/arquivos';
import { IDS_TIPOS_NOTIFICACAO } from '@/shared/notificacoes';
import { Abas } from '@/client/components/ui/abas';
import { Button } from '@/client/components/ui/button';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { AbaAtalhos } from './aba-atalhos';
import { AbaNotificacoes } from './aba-notificacoes';
import { AbaPreferencias } from './aba-preferencias';
import { CHAVES_ABA_PREFERENCIAS } from './opcoes-preferencias';
import { Sessoes } from './sessoes';
import {
  usePadroesPreferencias,
  useRemoverAssinatura,
  useSalvarAssinatura,
  useSalvarPreferencias,
} from './usar-preferencias';

const ABAS = [
  { valor: 'perfil', titulo: 'Perfil' },
  { valor: 'preferencias', titulo: 'Preferências' },
  { valor: 'notificacoes', titulo: 'Notificações' },
  { valor: 'atalhos', titulo: 'Atalhos' },
] as const;

type Aba = (typeof ABAS)[number]['valor'];

/**
 * Meu perfil (rodada 3c, "Preferências"; rodada 7, "Meu perfil · atalhos"): assinatura dos
 * e-mails, preferências (requisitos §16), notificações (§11.3) e atalhos (§16.3). Tudo fica na
 * conta e vale na hora; o que o Admin travou aparece com o cadeado. A aba fica na URL (`?aba=`).
 */
export function PaginaPerfil() {
  const { data: usuario } = useSessao();
  const salvarPreferencias = useSalvarPreferencias();
  const { travada } = usePadroesPreferencias(Boolean(usuario));
  const [parametros, setParametros] = useSearchParams();
  if (!usuario) return null;

  const pedida = parametros.get('aba');
  const aba: Aba = ABAS.some((a) => a.valor === pedida) ? (pedida as Aba) : 'perfil';
  const salvar = (alteracao: AlteracaoPreferencias, aoSalvar?: () => void) =>
    salvarPreferencias.mutate(alteracao, { onSuccess: aoSalvar });
  const salvando = salvarPreferencias.isPending;

  const voltarAoPadrao =
    aba === 'preferencias'
      ? () =>
          salvar(
            Object.fromEntries(
              CHAVES_ABA_PREFERENCIAS.filter((c) => !travada(c)).map((c) => [c, null]),
            ),
          )
      : aba === 'atalhos'
        ? () => salvar({ atalhos: null })
        : null;

  return (
    <section className="max-w-4xl">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1">
          <h1 className="t-display text-title">Meu perfil</h1>
          <p className="mt-2 text-ink2">
            {aba === 'atalhos'
              ? 'Os atalhos ficam na sua conta.'
              : 'As preferências ficam na sua conta e valem em qualquer computador.'}
          </p>
        </div>
        {voltarAoPadrao && (
          <Button variant="secondary" disabled={salvando} onClick={voltarAoPadrao}>
            {aba === 'atalhos' ? 'Voltar todos ao padrão' : 'Voltar ao padrão'}
          </Button>
        )}
      </div>

      <div className="mt-5">
        <Abas
          rotulo="Partes do perfil"
          abas={[...ABAS]}
          ativa={aba}
          aoTrocar={(valor) => setParametros({ aba: valor }, { replace: true })}
        />
      </div>

      <div role="tabpanel" aria-label={ABAS.find((a) => a.valor === aba)!.titulo} className="mt-5">
        {aba === 'perfil' && (
          <>
            <div className="rounded-l border-(length:--border_w) border-line bg-surface p-5">
              <p className="text-[1.05rem] font-semibold text-ink">{usuario.nome}</p>
              <p className="text-[0.9rem] text-ink2">{usuario.email}</p>
            </div>
            <Assinatura usuarioId={usuario.id} temAssinatura={usuario.temAssinatura} />
            <Sessoes />
          </>
        )}
        {aba === 'preferencias' && (
          <>
            <AbaPreferencias
              usuario={usuario}
              travada={travada}
              salvar={salvar}
              salvando={salvando}
            />
            <p className="mt-3 text-[0.84rem] text-ink3">
              As mudanças aparecem na hora. O que tem cadeado foi travado pelo administrador.
            </p>
          </>
        )}
        {aba === 'notificacoes' && (
          <AbaNotificacoes
            preferencias={usuario.preferencias}
            salvar={salvar}
            salvando={salvando}
            tipos={IDS_TIPOS_NOTIFICACAO.filter(
              (t) => t !== 'mensagem-admin' || usuario.permissoes.includes('gerenciarUsuarios'),
            )}
          />
        )}
        {aba === 'atalhos' && (
          <AbaAtalhos preferencias={usuario.preferencias} salvar={salvar} salvando={salvando} />
        )}
      </div>

      {salvarPreferencias.error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {salvarPreferencias.error.message || 'Não foi possível salvar. Tente de novo.'}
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

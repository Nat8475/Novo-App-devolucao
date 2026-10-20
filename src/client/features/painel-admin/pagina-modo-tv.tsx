import { ArrowDown, ArrowUp, Check, Copy, ExternalLink } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { configuracoesSchema, type Configuracao } from '@/shared/configuracoes';
import { formatarDiaHora, formatarHora } from '@/shared/formatacao';
import { PAINEIS_TV, ROTULOS_PAINEL_TV, ROTULOS_TEMA_TV, TEMAS_TV } from '@/shared/modo-tv';
import { moverItem } from '@/shared/ordem';
import { CarregandoFormulario } from '@/client/components/carregando';
import { Button } from '@/client/components/ui/button';
import { Entrada, Selecao } from '@/client/components/ui/campo';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { Interruptor } from '@/client/components/ui/interruptor';
import { AlcaArrastar, useListaOrdenavel } from '@/client/components/ui/lista-ordenavel';
import { useGerarLinkTv, useLinkTv, useRevogarLinkTv } from '@/client/features/tv/usar-tv';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

type Config = Configuracao<'modoTv'>;

const classeSecao = 'rounded-l border-(length:--border_w) border-line bg-surface p-4.5';

/**
 * Painel Admin › Modo TV (requisitos §13.6; rodada 5, `3-modo-tv.html`, tela 4): link da TV
 * (gerar, copiar, abrir, revogar), painéis e a ordem, intervalos e opções.
 */
export function PaginaModoTv() {
  const { data: salvo, error } = useConfiguracao('modoTv');
  const salvar = useSalvarConfiguracao('modoTv');
  const [rascunho, setRascunho] = useState<Config | null>(null);
  const arrastar = useListaOrdenavel();

  if (error) {
    return (
      <p role="alert" className="text-[0.9rem] font-medium text-err">
        {error.message}
      </p>
    );
  }
  if (!salvo) return <CarregandoFormulario rotulo="Carregando o Modo TV…" campos={5} />;

  const v = rascunho ?? salvo;
  const validado = configuracoesSchema.modoTv.safeParse(v);
  const mudar = (parte: Partial<Config>) => setRascunho({ ...v, ...parte });
  const numero = (texto: string) => (texto === '' ? 0 : Math.trunc(Number(texto)));
  // Os ligados na ordem em que alternam; depois os desligados.
  const ordem = [...v.paineis, ...PAINEIS_TV.filter((p) => !v.paineis.includes(p))];

  const mover = (de: number, para: number) => mudar({ paineis: moverItem(v.paineis, de, para) });

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="t-h2 text-title">Modo TV</h2>
          <p className="mt-1 text-[0.92rem] text-ink2">
            Painéis em tela cheia para a TV do depósito.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {rascunho && (
            <Button variant="ghost" onClick={() => setRascunho(null)}>
              Desfazer
            </Button>
          )}
          <Button
            disabled={!rascunho || !validado.success || salvar.isPending}
            onClick={() =>
              validado.success &&
              salvar.mutate(validado.data, { onSuccess: () => setRascunho(null) })
            }
          >
            {salvar.isPending ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      </div>

      <CartaoLink />

      <div className={classeSecao}>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="t-h3 text-title">Painéis</h3>
          <span className="text-[0.82rem] text-ink3">Arraste ou use as setas para ordenar</span>
        </div>
        <ul className="mt-3 flex flex-col gap-2" aria-label="Painéis">
          {ordem.map((p) => {
            const i = v.paineis.indexOf(p);
            const ligado = i >= 0;
            const { nome, descricao } = ROTULOS_PAINEL_TV[p];
            const classe = `flex items-center gap-3 rounded-m border-(length:--border_w) px-3 py-2 ${ligado ? 'border-primary bg-surface' : 'border-line bg-surface2'}`;
            return (
              <li key={p} {...(ligado ? arrastar.item(i, mover, classe) : { className: classe })}>
                {ligado && <AlcaArrastar rotulo={nome} />}
                <input
                  type="checkbox"
                  id={`tv-${p}`}
                  className="size-4 accent-(--primary)"
                  checked={ligado}
                  onChange={(e) =>
                    mudar({
                      paineis: e.target.checked
                        ? [...v.paineis, p]
                        : v.paineis.filter((x) => x !== p),
                    })
                  }
                />
                <label htmlFor={`tv-${p}`} className="flex-1">
                  <b className="text-ink">{nome}</b>
                  <small className="block text-[0.82rem] text-ink2">{descricao}</small>
                </label>
                {ligado && (
                  <span className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Subir ${nome}`}
                      disabled={i === 0}
                      onClick={() => mover(i, i - 1)}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Descer ${nome}`}
                      disabled={i === v.paineis.length - 1}
                      onClick={() => mover(i, i + 1)}
                    >
                      <ArrowDown />
                    </Button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Campo rotulo="Trocar de painel a cada" id="tv-trocar">
            <div className="flex items-center gap-2">
              <Entrada
                id="tv-trocar"
                type="number"
                inputMode="numeric"
                min={5}
                max={600}
                className="w-24"
                value={v.trocarSegundos}
                onChange={(e) => mudar({ trocarSegundos: numero(e.target.value) })}
              />
              <span className="text-[0.88rem] text-ink3">segundos</span>
            </div>
          </Campo>
          <Campo rotulo="Atualizar dados a cada" id="tv-atualizar">
            <div className="flex items-center gap-2">
              <Entrada
                id="tv-atualizar"
                type="number"
                inputMode="numeric"
                min={1}
                max={60}
                className="w-24"
                value={v.atualizarMinutos}
                onChange={(e) => mudar({ atualizarMinutos: numero(e.target.value) })}
              />
              <span className="text-[0.88rem] text-ink3">minutos</span>
            </div>
          </Campo>
          <Campo rotulo="Mostrar valores em R$" id="tv-valores">
            <Selecao
              id="tv-valores"
              value={v.mostrarValores ? 'sim' : 'nao'}
              onChange={(e) => mudar({ mostrarValores: e.target.value === 'sim' })}
            >
              <option value="sim">Sim</option>
              <option value="nao">Não</option>
            </Selecao>
          </Campo>
          <Campo rotulo="Tema" id="tv-tema">
            <Selecao
              id="tv-tema"
              value={v.tema}
              onChange={(e) => mudar({ tema: e.target.value as Config['tema'] })}
            >
              {TEMAS_TV.map((t) => (
                <option key={t} value={t}>
                  {ROTULOS_TEMA_TV[t]}
                </option>
              ))}
            </Selecao>
          </Campo>
        </div>

        <div className="mt-4 flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-[0.9rem] text-ink">
            <Interruptor
              checked={v.mostrarAviso}
              onCheckedChange={(mostrarAviso) => mudar({ mostrarAviso })}
            />
            Mostrar o aviso geral
          </label>
          <label className="flex items-center gap-2 text-[0.9rem] text-ink">
            <Interruptor
              checked={v.mostrarSaidas}
              onCheckedChange={(mostrarSaidas) => mudar({ mostrarSaidas })}
            />
            Mostrar “saídas de hoje”
          </label>
        </div>
      </div>

      {!validado.success && (
        <p role="alert" className="text-[0.9rem] font-medium text-err">
          {validado.error.issues[0]?.message ?? 'Confira os valores.'}
        </p>
      )}
      {salvar.error && (
        <p role="alert" className="text-[0.9rem] font-medium text-err">
          {salvar.error.message}
        </p>
      )}
    </section>
  );
}

function Campo({ rotulo, id, children }: { rotulo: string; id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[0.86rem] font-semibold text-ink">
        {rotulo}
      </label>
      {children}
    </div>
  );
}

/** "aberto hoje 07:02", "aberto 12/10 às 18:30" ou "ainda não aberto". */
function textoAbertura(abertoEm: number | null) {
  if (abertoEm === null) return 'ainda não aberto';
  const hoje = new Date().toDateString() === new Date(abertoEm).toDateString();
  return hoje ? `aberto hoje ${formatarHora(abertoEm)}` : `aberto ${formatarDiaHora(abertoEm)}`;
}

function CartaoLink() {
  const { data, error } = useLinkTv();
  const gerar = useGerarLinkTv();
  const revogar = useRevogarLinkTv();
  const [confirmar, setConfirmar] = useState<'gerar' | 'revogar' | null>(null);
  const [copiado, setCopiado] = useState(false);
  const link = data?.link ?? null;
  const falha = error ?? gerar.error ?? revogar.error;

  async function copiar(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div className={`${classeSecao} flex flex-col gap-3`} aria-label="Link da TV" role="region">
      <div className="flex items-center justify-between gap-2">
        <h3 className="t-h3 text-title">Link da TV</h3>
        {link ? (
          <Etiqueta tom="ok">Ativo · {textoAbertura(link.abertoEm)}</Etiqueta>
        ) : (
          data && <Etiqueta>Sem link</Etiqueta>
        )}
      </div>

      {link?.url && (
        <div className="flex flex-wrap items-center gap-2 rounded-m border border-dashed border-line bg-surface2 px-2.5 py-2 text-[0.84rem]">
          <span className="min-w-0 flex-1 truncate font-mono text-ink" data-testid="link-tv">
            {link.url}
          </span>
          <Button variant="ghost" size="sm" onClick={() => copiar(link.url!)}>
            {copiado ? <Check /> : <Copy />}
            {copiado ? 'Copiado' : 'Copiar'}
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <a href={link.url} target="_blank" rel="noreferrer">
              <ExternalLink />
              Abrir
            </a>
          </Button>
        </div>
      )}
      {link?.erro && <p className="text-[0.88rem] text-warn">{link.erro}</p>}

      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          size="sm"
          disabled={gerar.isPending || !data}
          onClick={() => (link ? setConfirmar('gerar') : gerar.mutate())}
        >
          {gerar.isPending ? 'Gerando…' : link ? 'Gerar link novo' : 'Gerar link'}
        </Button>
        {link && (
          <Button
            variant="secondary"
            size="sm"
            disabled={revogar.isPending}
            onClick={() => setConfirmar('revogar')}
          >
            Revogar
          </Button>
        )}
        <span className="text-[0.82rem] text-ink3">
          O link mostra só o Modo TV, sem login. Gerar outro revoga o atual.
        </span>
      </div>

      {falha && (
        <p role="alert" className="text-[0.9rem] font-medium text-err">
          {falha.message}
        </p>
      )}

      <Confirmacao
        aberto={confirmar !== null}
        aoFechar={() => setConfirmar(null)}
        titulo={confirmar === 'gerar' ? 'Gerar link novo?' : 'Revogar o link da TV?'}
        rotuloConfirmar={confirmar === 'gerar' ? 'Gerar link novo' : 'Revogar'}
        ocupado={gerar.isPending || revogar.isPending}
        aoConfirmar={() => {
          const acao = confirmar === 'gerar' ? gerar : revogar;
          acao.mutate(undefined, { onSettled: () => setConfirmar(null) });
        }}
      >
        A TV que usa o link atual passa a mostrar “Link desativado”.
        {confirmar === 'gerar' && ' Abra o link novo na TV para continuar exibindo os painéis.'}
      </Confirmacao>
    </div>
  );
}

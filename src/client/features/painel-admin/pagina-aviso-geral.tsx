import { useState, type ReactNode } from 'react';
import {
  LOCAIS_AVISO,
  MAXIMO_TEXTO_AVISO,
  ROTULOS_LOCAL_AVISO,
  ROTULOS_TIPO_AVISO,
  TIPOS_AVISO,
  avisoGeralSchema,
  type AvisoGeral,
} from '@/shared/aviso-geral';
import { CarregandoFormulario } from '@/client/components/carregando';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import { FaixaAviso } from '@/client/features/sistema/faixa-aviso';
import { cn } from '@/client/lib/utils';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

const classeCartao =
  'flex flex-col gap-3.5 rounded-l border-(length:--border_w) border-line bg-surface p-4.5';

/** Milissegundos → valor do campo `datetime-local` ("2026-10-10T07:00"), no fuso local. */
function paraCampo(ms: number | null): string {
  if (ms == null) return '';
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function doCampo(valor: string): number | null {
  if (!valor) return null;
  const ms = new Date(valor).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Aviso geral e manutenção (requisitos §17; rodada 7, "Aviso geral e manutenção"): recado para
 * todos no topo do sistema, no Modo TV ou na tela de login, e a manutenção programada, que
 * avisa todos uma hora antes e mostra "Sistema em manutenção" durante o período.
 */
export function PaginaAvisoGeral() {
  const { data: salvo, error } = useConfiguracao('avisoGeral');
  const salvar = useSalvarConfiguracao('avisoGeral');
  const [rascunho, setRascunho] = useState<AvisoGeral | null>(null);

  if (error) {
    return (
      <p role="alert" className="text-[0.9rem] font-medium text-err">
        {error.message}
      </p>
    );
  }
  if (!salvo) return <CarregandoFormulario rotulo="Carregando o aviso geral…" campos={6} />;

  const v = rascunho ?? salvo;
  const validado = avisoGeralSchema.safeParse(v);
  const erro = validado.error?.issues[0]?.message;
  const a = v.aviso;
  const m = v.manutencao;
  const mudarAviso = (parte: Partial<AvisoGeral['aviso']>) =>
    setRascunho({ ...v, aviso: { ...a, ...parte } });
  const mudarManutencao = (parte: Partial<AvisoGeral['manutencao']>) =>
    setRascunho({ ...v, manutencao: { ...m, ...parte } });
  const textoPrevia = a.texto || 'O texto do aviso aparece aqui.';

  return (
    <section>
      <h2 className="t-h2 text-title">Aviso geral</h2>
      <p className="mt-1 text-[0.92rem] text-ink2">
        Recado para todos no topo do sistema e no Modo TV.
      </p>

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <div className="flex flex-col gap-3.5">
          <div className={classeCartao}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="t-h3 text-title">Aviso geral</h3>
              <Chave
                id="aviso-publicado"
                ligado={a.publicado}
                aoMudar={(publicado) => mudarAviso({ publicado })}
              >
                {a.publicado ? 'Publicado' : 'Não publicado'}
              </Chave>
            </div>
            <Campo
              id="aviso-texto"
              rotulo="Texto"
              dica={`Até ${MAXIMO_TEXTO_AVISO} caracteres · ${a.texto.length} usados`}
            >
              <Entrada
                id="aviso-texto"
                value={a.texto}
                maxLength={MAXIMO_TEXTO_AVISO}
                placeholder="Ex.: Inventário na sexta às 14h: separar as notas paradas na doca 4."
                onChange={(e) => mudarAviso({ texto: e.target.value })}
              />
            </Campo>
            <div className="flex flex-col gap-1.5">
              <span id="aviso-tipo" className="text-[0.84rem] font-semibold text-ink2">
                Tipo
              </span>
              <div
                role="group"
                aria-labelledby="aviso-tipo"
                className="inline-flex w-fit rounded-m border-(length:--border_w) border-line bg-surface p-0.75"
              >
                {TIPOS_AVISO.map((tipo) => (
                  <button
                    key={tipo}
                    type="button"
                    aria-pressed={a.tipo === tipo}
                    onClick={() => mudarAviso({ tipo })}
                    className={cn(
                      'h-[calc(var(--ctl)-10px)] rounded-s px-2.5 text-[0.84rem] font-semibold',
                      a.tipo === tipo
                        ? 'bg-surface2 text-ink shadow-[inset_0_0_0_1px_var(--line)]'
                        : 'text-ink2 hover:text-ink',
                    )}
                  >
                    {ROTULOS_TIPO_AVISO[tipo]}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Campo id="aviso-inicio" rotulo="Mostrar a partir de" dica="Vazio: desde já.">
                <Entrada
                  id="aviso-inicio"
                  type="datetime-local"
                  value={paraCampo(a.inicio)}
                  onChange={(e) => mudarAviso({ inicio: doCampo(e.target.value) })}
                />
              </Campo>
              <Campo id="aviso-fim" rotulo="Até" dica="Vazio: até tirar o aviso.">
                <Entrada
                  id="aviso-fim"
                  type="datetime-local"
                  value={paraCampo(a.fim)}
                  onChange={(e) => mudarAviso({ fim: doCampo(e.target.value) })}
                />
              </Campo>
            </div>
            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1.5 text-[0.84rem] font-semibold text-ink2">
                Onde aparece
              </legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {LOCAIS_AVISO.map((local) => (
                  <label
                    key={local}
                    className={cn(
                      'flex cursor-pointer items-center gap-2 rounded-m border-(length:--border_w) px-3 py-2.5 text-[0.84rem]',
                      a[local]
                        ? 'border-primary shadow-[inset_0_0_0_1px_var(--primary)]'
                        : 'border-line',
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={a[local]}
                      onChange={(e) => mudarAviso({ [local]: e.target.checked })}
                      className="size-4 accent-(--primary)"
                    />
                    {ROTULOS_LOCAL_AVISO[local]}
                  </label>
                ))}
              </div>
            </fieldset>
            <Chave
              id="aviso-fechar"
              ligado={a.podeFechar}
              aoMudar={(podeFechar) => mudarAviso({ podeFechar })}
            >
              Pode ser fechado pelo usuário
            </Chave>
          </div>

          <div className={classeCartao}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="t-h3 text-title">Manutenção programada</h3>
              <Chave
                id="manutencao-agendada"
                ligado={m.agendada}
                aoMudar={(agendada) => mudarManutencao({ agendada })}
              >
                {m.agendada ? 'Agendada' : 'Não agendada'}
              </Chave>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Campo id="manutencao-inicio" rotulo="Início">
                <Entrada
                  id="manutencao-inicio"
                  type="datetime-local"
                  value={paraCampo(m.inicio)}
                  onChange={(e) => mudarManutencao({ inicio: doCampo(e.target.value) })}
                />
              </Campo>
              <Campo id="manutencao-fim" rotulo="Volta prevista">
                <Entrada
                  id="manutencao-fim"
                  type="datetime-local"
                  value={paraCampo(m.fim)}
                  onChange={(e) => mudarManutencao({ fim: doCampo(e.target.value) })}
                />
              </Campo>
            </div>
            <p className="text-[0.8rem] text-ink3">
              Avisa todos 1 hora antes. Durante a manutenção, o sistema mostra a tela “Sistema em
              manutenção” e o coletor guarda as leituras. Quem tem o Painel Admin continua usando;
              na volta prevista o sistema libera sozinho.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <p className="t-label text-ink3">Prévia</p>
          <div className="overflow-hidden rounded-l border-(length:--border_w) border-line bg-surface">
            <FaixaAviso
              tipo={a.tipo}
              texto={textoPrevia}
              aoFechar={a.podeFechar ? () => undefined : undefined}
            />
            <div aria-hidden className="flex flex-col gap-2 p-3.5">
              <div className="h-3 w-2/5 rounded-s bg-line" />
              <div className="h-6.5 rounded-m border border-line bg-surface2" />
              <div className="h-6.5 rounded-m border border-line bg-surface2" />
            </div>
          </div>
          {a.modoTv && (
            <div className="rounded-l bg-navy p-3">
              <FaixaAviso tipo={a.tipo} texto={textoPrevia} className="rounded-m" />
              <p className="mt-2 text-[0.75rem] text-sidemut">Modo TV</p>
            </div>
          )}
          <p className="text-[0.8rem] text-ink3">Histórico dos avisos na auditoria.</p>
          {(erro || salvar.error) && (
            <p role="alert" className="text-[0.88rem] font-medium text-err">
              {erro ?? salvar.error?.message}
            </p>
          )}
          <div className="flex justify-end gap-2">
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
      </div>
    </section>
  );
}

function Chave({
  id,
  ligado,
  aoMudar,
  children,
}: {
  id: string;
  ligado: boolean;
  aoMudar: (ligado: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label htmlFor={id} className="flex w-fit items-center gap-2 text-[0.9rem] text-ink">
      <Interruptor id={id} checked={ligado} onCheckedChange={aoMudar} />
      {children}
    </label>
  );
}

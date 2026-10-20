import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera } from 'lucide-react';
import { useState } from 'react';
import { linhasDoCarimbo } from '@/shared/arquivos';
import { configuracoesSchema, type Configuracao } from '@/shared/configuracoes';
import { formatarData, formatarTamanho } from '@/shared/formatacao';
import {
  HORA_DA_LIMPEZA_BRASILIA,
  UNIDADES_PRAZO,
  type Prazo,
  type UnidadePrazo,
} from '@/shared/retencao';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Selecao } from '@/client/components/ui/campo';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { api, lerResposta } from '@/client/lib/api';
import { cn } from '@/client/lib/utils';
import { SecaoAnonimizar } from './secao-anonimizar';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

type ConfigRetencao = Configuracao<'retencao'>;
type ConfigFotos = Configuracao<'fotos'>;
type CampoDias = 'arquivosNaoLancadosDias' | 'xmlsNaoLancadosDias';
type CampoPrazo = Exclude<keyof ConfigRetencao, CampoDias>;
type PrazoDigitado = { quantidade: string; unidade: UnidadePrazo };
type RascunhoRetencao = Record<CampoPrazo, PrazoDigitado> & Record<CampoDias, string>;

/** Linhas da tabela de prazos, na ordem do protótipo (rodada 7). */
const LINHAS: { campo: CampoPrazo; rotulo: string; dica: string; entraCom?: string }[] = [
  {
    campo: 'fotos',
    rotulo: 'Fotos das NFDs',
    dica: 'Apagadas automaticamente depois do prazo, contado da devolução',
  },
  {
    campo: 'comprovantes',
    rotulo: 'Comprovantes de entrega',
    dica: 'Canhoto e comunicado assinados. Mínimo fiscal: 5 anos',
  },
  {
    campo: 'xmls',
    rotulo: 'XMLs das notas',
    dica: 'Apagados depois do prazo, contado da devolução. Mínimo fiscal: 5 anos',
  },
  {
    campo: 'relatorios',
    rotulo: 'PDFs de relatórios gerados',
    dica: 'Podem ser gerados de novo a qualquer momento',
    entraCom: 'Entra com os relatórios',
  },
  {
    campo: 'acessos',
    rotulo: 'Registros de acesso',
    dica: 'Entradas, saídas, acessos negados, visualizações e downloads. Mínimo: 6 meses',
  },
  {
    campo: 'lixeira',
    rotulo: 'Lixeira',
    dica: 'Itens excluídos podem ser restaurados até o prazo',
  },
  {
    campo: 'webhooksEntregas',
    rotulo: 'Histórico dos webhooks',
    dica: 'Entregas de cada webhook (data, evento, resposta), contado do evento',
  },
  {
    campo: 'notificacoes',
    rotulo: 'Notificações',
    dica: 'Avisos do sininho de cada usuário, lidos ou não',
  },
  {
    campo: 'alertasEnvios',
    rotulo: 'Envios dos alertas',
    dica: 'Registro de cada alerta enviado (o último envio aparece em Prazos e alertas)',
  },
];

const ROTULOS_CARIMBO: [keyof ConfigFotos['carimbo'], string][] = [
  ['dataHora', 'Data e hora'],
  ['numeroNota', 'Número da NFD'],
  ['usuario', 'Usuário'],
  ['fornecedor', 'Fornecedor'],
  ['filial', 'Filial'],
];

const TAMANHOS_FOTO = [200, 300, 500];

/** Prévia da próxima limpeza (fotos, XMLs e registros de acesso), com os prazos salvos. */
function usePreviaRetencao() {
  return useQuery({
    queryKey: ['retencao', 'previa'],
    queryFn: async () => lerResposta(await api.retencao.previa.$get()),
  });
}

/**
 * Painel Admin › Retenção (rodada 7, "Retenção e carimbo das fotos"; requisitos §17 e §19.4):
 * prazos de guarda em dias, meses ou anos, com os mínimos legais, e o que vai escrito nas fotos.
 */
export function PaginaRetencao() {
  const retencao = useConfiguracao('retencao');
  const fotos = useConfiguracao('fotos');
  const salvarRetencao = useSalvarConfiguracao('retencao');
  const salvarFotos = useSalvarConfiguracao('fotos');
  const queryClient = useQueryClient();
  const [rascunho, setRascunho] = useState<RascunhoRetencao | null>(null);
  const [rascunhoFotos, setRascunhoFotos] = useState<ConfigFotos | null>(null);

  const erroLeitura = retencao.error ?? fotos.error;
  if (erroLeitura) {
    return (
      <p role="alert" className="text-[0.9rem] font-medium text-err">
        {erroLeitura.message}
      </p>
    );
  }
  if (!retencao.data || !fotos.data) {
    return <div className="h-80 animate-pulse rounded-l bg-surface" />;
  }

  const valores = rascunho ?? paraFormulario(retencao.data);
  const valoresFotos = rascunhoFotos ?? fotos.data;
  const validado = configuracoesSchema.retencao.safeParse(deFormulario(valores));
  const erros = new Map<string, string>();
  for (const issue of validado.error?.issues ?? []) {
    const campo = String(issue.path[0]);
    if (!erros.has(campo)) erros.set(campo, issue.message);
  }
  const mudou = rascunho !== null || rascunhoFotos !== null;
  const salvando = salvarRetencao.isPending || salvarFotos.isPending;
  const erroSalvar = salvarRetencao.error ?? salvarFotos.error;

  function mudarPrazo(campo: CampoPrazo, prazo: Partial<PrazoDigitado>) {
    setRascunho({ ...valores, [campo]: { ...valores[campo], ...prazo } });
  }

  function mudarFotos(mudanca: Partial<ConfigFotos>) {
    setRascunhoFotos({ ...valoresFotos, ...mudanca });
  }

  function desfazer() {
    setRascunho(null);
    setRascunhoFotos(null);
  }

  async function gravar() {
    if (!validado.success) return;
    if (rascunho) await salvarRetencao.mutateAsync(validado.data);
    if (rascunhoFotos) await salvarFotos.mutateAsync(rascunhoFotos);
    await queryClient.invalidateQueries({ queryKey: ['retencao', 'previa'] });
    desfazer();
  }

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="t-h2 text-title">Retenção e carimbo das fotos</h2>
          <p className="mt-1 text-[0.92rem] text-ink2">
            Por quanto tempo cada arquivo fica guardado e o que vai escrito nas fotos.
          </p>
        </div>
        <div className="flex gap-2">
          {mudou && (
            <Button variant="ghost" onClick={desfazer}>
              Desfazer
            </Button>
          )}
          <Button
            disabled={!mudou || !validado.success || salvando}
            onClick={() => void gravar().catch(() => null)}
          >
            {salvando ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      </div>
      {erroSalvar && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {erroSalvar.message}
        </p>
      )}

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3.5">
          <section
            aria-label="Prazos de guarda"
            className="rounded-l border-(length:--border_w) border-line bg-surface px-4.5 py-2"
          >
            {LINHAS.map((linha) => (
              <LinhaPrazo
                key={linha.campo}
                id={`retencao-${linha.campo}`}
                rotulo={linha.rotulo}
                dica={linha.dica}
                entraCom={linha.entraCom}
                valor={valores[linha.campo]}
                erro={erros.get(linha.campo)}
                aoMudar={(prazo) => mudarPrazo(linha.campo, prazo)}
              />
            ))}
            <LinhaPrazo
              id="retencao-nao-lancados"
              rotulo="Arquivos enviados e não lançados"
              dica="Fotos e comunicados de um lançamento que não foi concluído"
              valor={{ quantidade: valores.arquivosNaoLancadosDias, unidade: 'dias' }}
              soDias
              erro={erros.get('arquivosNaoLancadosDias')}
              aoMudar={({ quantidade }) =>
                quantidade !== undefined &&
                setRascunho({ ...valores, arquivosNaoLancadosDias: quantidade })
              }
            />
            <LinhaPrazo
              id="retencao-xmls-nao-lancados"
              rotulo="XMLs de notas não lançadas"
              dica="Notas lidas no lançamento que nunca foram lançadas"
              valor={{ quantidade: valores.xmlsNaoLancadosDias, unidade: 'dias' }}
              soDias
              erro={erros.get('xmlsNaoLancadosDias')}
              aoMudar={({ quantidade }) =>
                quantidade !== undefined &&
                setRascunho({ ...valores, xmlsNaoLancadosDias: quantidade })
              }
            />
          </section>
          <p className="text-[0.8rem] text-ink3">
            Todos os prazos podem ser mudados, em dias, meses ou anos. Abaixo do mínimo legal o
            sistema avisa e não deixa salvar.
          </p>
          <PreviaLimpeza />
        </div>

        <SecaoCarimbo valores={valoresFotos} aoMudar={mudarFotos} />
      </div>
      <SecaoAnonimizar />
    </section>
  );
}

function LinhaPrazo({
  id,
  rotulo,
  dica,
  entraCom,
  valor,
  soDias,
  erro,
  aoMudar,
}: {
  id: string;
  rotulo: string;
  dica: string;
  entraCom?: string;
  valor: PrazoDigitado;
  soDias?: boolean;
  erro?: string;
  aoMudar: (prazo: Partial<PrazoDigitado>) => void;
}) {
  return (
    <div className="grid items-center gap-x-3.5 gap-y-1.5 border-b border-line2 py-2.5 text-[0.875rem] last:border-b-0 sm:grid-cols-[minmax(0,1fr)_12.5rem]">
      <div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <label htmlFor={id} className="font-semibold text-ink">
            {rotulo}
          </label>
          {entraCom && <Etiqueta title="O prazo já pode ser ajustado.">{entraCom}</Etiqueta>}
        </div>
        <small id={`${id}-dica`} className="mt-0.5 block text-[0.78rem] text-ink3">
          {dica}
        </small>
      </div>
      <div
        className={cn(
          'flex h-9 items-center rounded-m border-(length:--border_w) border-line bg-surface pr-1 pl-3 focus-within:border-focus',
          erro && 'border-err',
        )}
      >
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          max={soDias ? 30 : 999}
          step={1}
          value={valor.quantidade}
          aria-invalid={Boolean(erro)}
          aria-describedby={erro ? `${id}-erro` : `${id}-dica`}
          onChange={(e) => aoMudar({ quantidade: e.target.value })}
          className="w-full min-w-0 border-0 bg-transparent text-ink tabular-nums outline-none"
        />
        {soDias ? (
          <span className="px-2 text-[0.84rem] text-ink2">dias</span>
        ) : (
          <select
            aria-label={`Unidade · ${rotulo}`}
            value={valor.unidade}
            onChange={(e) => aoMudar({ unidade: e.target.value as UnidadePrazo })}
            className="h-full border-0 bg-transparent text-ink2 outline-none"
          >
            {UNIDADES_PRAZO.map((unidade) => (
              <option key={unidade} value={unidade}>
                {unidade}
              </option>
            ))}
          </select>
        )}
      </div>
      {erro && (
        <p
          id={`${id}-erro`}
          role="alert"
          className="text-[0.8rem] font-medium text-err sm:col-span-2"
        >
          {erro}
        </p>
      )}
    </div>
  );
}

function PreviaLimpeza() {
  const { data } = usePreviaRetencao();
  if (!data) return null;
  const proxima = new Date(data.proximaLimpeza);
  const hoje = proxima.toDateString() === new Date().toDateString();
  const quando = `${hoje ? 'hoje' : 'amanhã'} às ${String(HORA_DA_LIMPEZA_BRASILIA).padStart(2, '0')}:00`;
  const ate = formatarData(data.saidasAte);
  return (
    <Aviso>
      Próxima limpeza: <b>{quando}</b>.{' '}
      {data.fotos ? (
        <>
          Vão sair{' '}
          <b>
            {data.fotos} {data.fotos === 1 ? 'foto' : 'fotos'} ({formatarTamanho(data.bytes)})
          </b>{' '}
          de notas devolvidas ou vendidas antes de {ate}.
        </>
      ) : (
        <>Nenhuma foto passou do prazo (notas devolvidas ou vendidas antes de {ate}).</>
      )}{' '}
      {data.xmls.quantidade > 0 && (
        <>
          Saem também <b>{plural(data.xmls.quantidade, 'XML', 'XMLs')}</b> de notas devolvidas ou
          vendidas antes de {formatarData(data.xmls.saidasAte)}.{' '}
        </>
      )}
      {data.xmlsNaoLancados.quantidade > 0 && (
        <>
          Saem também <b>{plural(data.xmlsNaoLancados.quantidade, 'XML', 'XMLs')}</b> de notas lidas
          e nunca lançadas.{' '}
        </>
      )}
      {data.comprovantes > 0 && (
        <>
          Saem também{' '}
          <b>{plural(data.comprovantes, 'comprovante de entrega', 'comprovantes de entrega')}</b>{' '}
          que passaram do prazo.{' '}
        </>
      )}
      {data.lixeira > 0 && (
        <>
          Saem também <b>{plural(data.lixeira, 'item da lixeira', 'itens da lixeira')}</b>, apagados
          de vez.{' '}
        </>
      )}
      {data.acessos.registros + data.acessos.sessoes > 0 && (
        <>
          Saem também{' '}
          <b>
            {plural(
              data.acessos.registros + data.acessos.sessoes,
              'registro de acesso',
              'registros de acesso',
            )}
          </b>{' '}
          anteriores a {formatarData(data.acessos.ate)}.{' '}
        </>
      )}
      Toda limpeza fica na auditoria.
    </Aviso>
  );
}

function plural(quantidade: number, singular: string, varios: string) {
  return `${quantidade.toLocaleString('pt-BR')} ${quantidade === 1 ? singular : varios}`;
}

function SecaoCarimbo({
  valores,
  aoMudar,
}: {
  valores: ConfigFotos;
  aoMudar: (mudanca: Partial<ConfigFotos>) => void;
}) {
  const exemplo = linhasDoCarimbo(valores.carimbo, {
    momento: new Date(2026, 8, 18, 14, 20),
    nota: 'NFD 3.199.447',
    usuario: 'Ana Souza',
    fornecedor: 'Têxtil Vale Azul',
    filial: 'Filial 3',
  });
  const tamanhos = [...new Set([...TAMANHOS_FOTO, valores.tamanhoKb])].sort((a, b) => a - b);

  return (
    <section
      aria-labelledby="titulo-carimbo"
      className="flex min-w-0 flex-col gap-3 rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
    >
      <h3 id="titulo-carimbo" className="t-h3 text-title">
        Carimbo das fotos
      </h3>
      <figure
        aria-label="Exemplo de foto com o carimbo"
        className="relative grid h-52 place-items-center overflow-hidden rounded-l border-(length:--border_w) border-line bg-surface2"
      >
        <Camera aria-hidden className="size-14 text-ink3" />
        {exemplo.length > 0 && (
          <figcaption className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-navy px-2.5 py-1.5 text-[0.78rem] text-white tabular-nums">
            {exemplo.map((linha) => (
              <span key={linha}>{linha}</span>
            ))}
          </figcaption>
        )}
      </figure>
      <fieldset>
        <legend className="mb-2 text-[0.84rem] font-semibold text-ink2">
          O que vai no carimbo
        </legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          {ROTULOS_CARIMBO.map(([campo, rotulo]) => (
            <label key={campo} className="flex items-center gap-1.5 text-[0.875rem] text-ink">
              <input
                type="checkbox"
                className="size-4 accent-(--primary)"
                checked={valores.carimbo[campo]}
                onChange={(e) =>
                  aoMudar({ carimbo: { ...valores.carimbo, [campo]: e.target.checked } })
                }
              />
              {rotulo}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
        <Campo id="carimbo-posicao" rotulo="Posição">
          <Selecao id="carimbo-posicao" disabled value="faixa">
            <option value="faixa">Faixa embaixo</option>
          </Selecao>
        </Campo>
        <Campo id="carimbo-tamanho" rotulo="Tamanho de cada foto">
          <Selecao
            id="carimbo-tamanho"
            value={valores.tamanhoKb}
            onChange={(e) => aoMudar({ tamanhoKb: Number(e.target.value) })}
          >
            {tamanhos.map((kb) => (
              <option key={kb} value={kb}>
                ~{kb} KB{kb === 300 ? ' (recomendado)' : ''}
              </option>
            ))}
          </Selecao>
        </Campo>
      </div>
      <p className="text-[0.8rem] text-ink3">
        O carimbo é gravado na imagem no próprio celular ou computador, antes de enviar. Fotos já
        enviadas não mudam.
      </p>
    </section>
  );
}

function paraFormulario(config: ConfigRetencao): RascunhoRetencao {
  const prazo = (p: Prazo): PrazoDigitado => ({
    quantidade: String(p.quantidade),
    unidade: p.unidade,
  });
  return {
    fotos: prazo(config.fotos),
    comprovantes: prazo(config.comprovantes),
    xmls: prazo(config.xmls),
    relatorios: prazo(config.relatorios),
    acessos: prazo(config.acessos),
    lixeira: prazo(config.lixeira),
    webhooksEntregas: prazo(config.webhooksEntregas),
    notificacoes: prazo(config.notificacoes),
    alertasEnvios: prazo(config.alertasEnvios),
    arquivosNaoLancadosDias: String(config.arquivosNaoLancadosDias),
    xmlsNaoLancadosDias: String(config.xmlsNaoLancadosDias),
  };
}

/** Números digitados viram números; vazio vira NaN e a validação mostra a mensagem. */
function deFormulario(rascunho: RascunhoRetencao) {
  const numero = (texto: string) => (texto.trim() === '' ? Number.NaN : Number(texto));
  return {
    ...Object.fromEntries(
      LINHAS.map(({ campo }) => [
        campo,
        { quantidade: numero(rascunho[campo].quantidade), unidade: rascunho[campo].unidade },
      ]),
    ),
    arquivosNaoLancadosDias: numero(rascunho.arquivosNaoLancadosDias),
    xmlsNaoLancadosDias: numero(rascunho.xmlsNaoLancadosDias),
  };
}

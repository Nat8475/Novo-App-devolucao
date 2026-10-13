import { ArrowLeft, RotateCw, ScanBarcode, Send, X, Zap } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { ROTULOS_TIPO_NOTA } from '@/shared/alertas';
import type { CategoriaArquivo } from '@/shared/arquivos';
import { formatarMoeda, formatarNumeroNota, formatarPercentual } from '@/shared/formatacao';
import { EstadoVazio } from '@/client/components/estado-vazio';
import { Placa } from '@/client/components/placa';
import { Situacao, TipoDaNota, type TomSituacao } from '@/client/components/situacao';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import type { UsuarioLogado } from '@/client/features/acesso/usar-sessao';
import {
  problemaDoEnvio,
  rotuloDoBotao,
  type OpcoesEnvio,
} from '@/client/features/emails/regras-envio';
import { cn } from '@/client/lib/utils';
import { FotosDaNota } from './arquivos-da-nota';
import { CampoPallets } from './campo-pallets';
import { CarregandoConfigLancamento } from './carregando-config';
import {
  agruparPorFornecedor,
  pendencia,
  resumir,
  rotuloDaNota,
  semFotos,
  textoPendencia,
  tipoDaNota,
  type Leitura,
} from './leituras';
import { MotivoRejeicao } from './motivo-rejeicao';
import { EscolhaDoTipo } from './nota-lida';
import type { ConfigEnvio } from './previa-emails';

type Passo = { tela: 'lista' } | { tela: 'nota'; chave: string } | { tela: 'revisar' };

type Props = {
  leituras: Leitura[];
  /** Campo de leitura (o gatilho do coletor digita a chave nele). */
  campo: ReactNode;
  envio: OpcoesEnvio;
  config: ConfigEnvio | undefined;
  usuario: UsuarioLogado | null | undefined;
  lancando: boolean;
  erro: string | null;
  aoMudar: (chave: string, mudanca: Partial<Leitura>) => void;
  aoRemover: (chave: string) => void;
  aoTentar: (chave: string) => void;
  aoAdicionarArquivos: (chave: string, categoria: CategoriaArquivo, arquivos: File[]) => void;
  aoRemoverArquivo: (chave: string, idLocal: string) => void;
  aoLancar: () => void;
};

/**
 * Lançamento no coletor em pé (rodada 8, `3-lancamento-tablet-e-coletor.html`): lê pelo gatilho,
 * completa cada nota numa tela própria e lança enviando com os modelos padrão. A prévia
 * completa do e-mail fica no computador (requisitos §7).
 */
export function LancamentoColetor(props: Props) {
  const [passo, setPassoAtual] = useState<Passo>({ tela: 'lista' });

  function irPara(novo: Passo) {
    setPassoAtual(novo);
    document.querySelector('main')?.scrollTo({ top: 0 });
  }

  const leitura =
    passo.tela === 'nota' ? props.leituras.find((l) => l.chave === passo.chave) : undefined;
  if (passo.tela === 'nota' && leitura?.estado === 'lida') {
    return (
      <CompletarNota {...props} leitura={leitura} aoVoltar={() => irPara({ tela: 'lista' })} />
    );
  }
  if (passo.tela === 'revisar' && props.leituras.length) {
    return <Revisar {...props} aoVoltar={() => irPara({ tela: 'lista' })} />;
  }
  return (
    <ListaColetor
      {...props}
      aoAbrir={(chave) => irPara({ tela: 'nota', chave })}
      aoRevisar={() => irPara({ tela: 'revisar' })}
    />
  );
}

/** A · Leitura com o gatilho: o campo e as notas lidas. */
function ListaColetor({
  leituras,
  campo,
  envio,
  aoRemover,
  aoTentar,
  aoAbrir,
  aoRevisar,
}: Props & { aoAbrir: (chave: string) => void; aoRevisar: () => void }) {
  const resumo = resumir(leituras);
  return (
    <Tela
      rodape={
        <Button className="h-13 w-full text-[1rem]" disabled={!resumo.lidas} onClick={aoRevisar}>
          Revisar e lançar
        </Button>
      }
    >
      <h1 className="sr-only">Lançamento</h1>
      {campo}
      <p className="flex w-fit items-center gap-1.5 rounded-full bg-warn-bg px-3 py-1 text-[0.78rem] font-semibold text-warn">
        <Zap aria-hidden className="size-3.5" />
        Gatilho do coletor lê o DANFE
      </p>

      {leituras.length ? (
        <>
          <p className="t-label">
            {leituras.length} {leituras.length === 1 ? 'lida' : 'lidas'} · {resumo.fornecedores}{' '}
            {resumo.fornecedores === 1 ? 'fornecedor' : 'fornecedores'}
          </p>
          <ul className="flex flex-col gap-2.5" aria-label="Notas lidas">
            {leituras.map((l) => (
              <li key={l.chave}>
                <CartaoLeitura
                  leitura={l}
                  envio={envio}
                  aoAbrir={() => aoAbrir(l.chave)}
                  aoRemover={() => aoRemover(l.chave)}
                  aoTentar={() => aoTentar(l.chave)}
                />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <EstadoVazio tamanho="bloco" icone={ScanBarcode} titulo="Nenhuma nota lida">
          Aponte para o código de barras do DANFE e aperte o gatilho.
        </EstadoVazio>
      )}
    </Tela>
  );
}

function situacaoNoColetor(l: Leitura, envio: OpcoesEnvio): { tom: TomSituacao; texto: string } {
  switch (l.estado) {
    case 'consultando':
      return { tom: 'transf', texto: 'Consultando' };
    case 'ja-lancada':
      return { tom: 'cancelada', texto: 'Já lançada' };
    case 'nao-encontrada':
      return { tom: 'cancelada', texto: 'Não encontrada' };
    case 'erro':
      return { tom: 'cancelada', texto: 'Não lida' };
  }
  const falta = pendencia(l);
  if (falta) return { tom: 'venda', texto: falta };
  // A falta vai para Arquivada depois do e-mail (requisitos §8.1).
  if (tipoDaNota(l) === 'falta' && envio.enviar)
    return { tom: 'arquivada', texto: 'Será arquivada' };
  if (semFotos(l)) return { tom: 'venda', texto: 'Sem fotos' };
  return { tom: 'ok', texto: 'Pronta' };
}

function CartaoLeitura({
  leitura: l,
  envio,
  aoAbrir,
  aoRemover,
  aoTentar,
}: {
  leitura: Leitura;
  envio: OpcoesEnvio;
  aoAbrir: () => void;
  aoRemover: () => void;
  aoTentar: () => void;
}) {
  const situacao = situacaoNoColetor(l, envio);
  const dados = l.dados;
  const tipo = tipoDaNota(l);
  const fotos = l.arquivos.filter((a) => a.categoria === 'foto').length;
  const detalhe = [
    tipo && ROTULOS_TIPO_NOTA[tipo],
    dados?.nota.volumes.quantidade &&
      `${dados.nota.volumes.quantidade} ${dados.nota.volumes.especie.toLowerCase()}`,
    fotos > 0 && `${fotos} ${fotos === 1 ? 'foto' : 'fotos'}`,
    dados && !dados.fornecedor && 'fornecedor novo',
  ]
    .filter(Boolean)
    .join(' · ');
  const cabecalho = (
    <>
      <span className="flex items-start justify-between gap-2">
        <Placa>{rotuloDaNota(l)}</Placa>
        <Situacao tom={situacao.tom}>{situacao.texto}</Situacao>
      </span>
      <span className="mt-2 block truncate font-semibold text-ink">
        {dados?.fornecedor?.razaoSocial ?? dados?.nota.fornecedor.razaoSocial ?? 'Nota sem dados'}
      </span>
      <span className="mt-0.5 block text-[0.84rem] text-ink3">
        {l.estado === 'lida' ? detalhe : l.mensagem}
      </span>
    </>
  );

  if (l.estado === 'lida') {
    return (
      <button
        type="button"
        onClick={aoAbrir}
        aria-label={`Completar a nota ${rotuloDaNota(l)}`}
        className="block w-full rounded-l border-(length:--border_w) border-line bg-surface p-3.5 text-left hover:border-primary"
      >
        {cabecalho}
      </button>
    );
  }
  // Leitura com problema: não é lançada; dá para tentar de novo ou tirar da lista.
  const podeTentar = l.estado === 'nao-encontrada' || (l.estado === 'erro' && !dados);
  return (
    <div className="rounded-l border-(length:--border_w) border-line bg-surface p-3.5">
      {cabecalho}
      {l.estado !== 'consultando' && (
        <div className="mt-2.5 flex gap-2">
          {podeTentar && (
            <Button variant="secondary" className="h-11 flex-1" onClick={aoTentar}>
              <RotateCw aria-hidden />
              Tentar de novo
            </Button>
          )}
          <Button variant="ghost" className="h-11 flex-1" onClick={aoRemover}>
            <X aria-hidden />
            Tirar da lista
          </Button>
        </div>
      )}
    </div>
  );
}

/** B · Completar a nota: fotos, pallets e observações (e o tipo ou o motivo, quando faltam). */
function CompletarNota({
  leitura: l,
  aoMudar,
  aoRemover,
  aoAdicionarArquivos,
  aoRemoverArquivo,
  aoVoltar,
}: Props & { leitura: Leitura; aoVoltar: () => void }) {
  const id = useId();
  const nota = l.dados!.nota;
  const fornecedor = l.dados!.fornecedor?.razaoSocial ?? nota.fornecedor.razaoSocial;
  const tipo = tipoDaNota(l);
  const falta = pendencia(l);
  const origem = nota.nfOrigem
    ? `NF ${formatarNumeroNota(nota.nfOrigem.numero)}${
        nota.percentualDevolvido != null ? ` · ${formatarPercentual(nota.percentualDevolvido)}` : ''
      }`
    : null;
  const info = [
    origem,
    nota.volumes.quantidade && `${nota.volumes.quantidade} ${nota.volumes.especie.toLowerCase()}`,
    formatarMoeda(Math.round(nota.valorTotal * 100)),
  ]
    .filter(Boolean)
    .join(' · ');
  const mudar = (mudanca: Partial<Leitura>) => aoMudar(l.chave, mudanca);

  return (
    <Tela
      titulo={<Placa>{rotuloDaNota(l)}</Placa>}
      rotuloVoltar="Voltar para as notas lidas"
      aoVoltar={aoVoltar}
      rodape={
        <Button className="h-13 w-full text-[1rem]" onClick={aoVoltar}>
          Salvar e ler a próxima
        </Button>
      }
    >
      <div>
        <p className="flex flex-wrap items-center gap-2">
          {tipo ? <TipoDaNota tipo={tipo} /> : <span className="text-ink3">Tipo a escolher</span>}
          {semFotos(l) && <Situacao tom="venda">Sem fotos</Situacao>}
        </p>
        <h1 className="mt-1 text-[1.05rem] font-bold text-ink">{fornecedor}</h1>
        <p className="mt-0.5 text-[0.84rem] text-ink3 tabular-nums">{info}</p>
      </div>

      {!nota.tipo && nota.documento === 'nfd' && (
        <Cartao>
          <EscolhaDoTipo
            nome={`${id}-tipo`}
            valor={l.tipo}
            aoMudar={(t) => mudar({ tipo: t })}
            grande
          />
        </Cartao>
      )}
      {tipo === 'rejeicao' && (
        <Cartao>
          <MotivoRejeicao
            id={`${id}-motivo`}
            valor={l.motivo}
            aoMudar={(motivo) => mudar({ motivo })}
          />
        </Cartao>
      )}

      <Cartao>
        <FotosDaNota
          toque
          arquivos={l.arquivos}
          aoAdicionar={(arquivos) => aoAdicionarArquivos(l.chave, 'foto', arquivos)}
          aoRemover={(idLocal) => aoRemoverArquivo(l.chave, idLocal)}
        />
        <p className="text-[0.8rem] text-ink3">O carimbo com data, hora e NFD entra sozinho.</p>
      </Cartao>

      <Cartao>
        <CampoPallets
          id={`${id}-pallets`}
          valor={l.pallets}
          aoMudar={(pallets) => mudar({ pallets })}
          erro={falta === 'Pallets inválidos' ? 'Use um número inteiro.' : undefined}
        />
        <Campo id={`${id}-obs`} rotulo="Observações">
          <Entrada
            id={`${id}-obs`}
            className="h-12"
            placeholder="Opcional"
            value={l.observacoes}
            maxLength={1000}
            onChange={(e) => mudar({ observacoes: e.target.value })}
          />
        </Campo>
      </Cartao>

      <Button
        variant="ghost"
        className="h-11 self-start"
        onClick={() => {
          aoRemover(l.chave);
          aoVoltar();
        }}
      >
        <X aria-hidden />
        Tirar da lista
      </Button>
    </Tela>
  );
}

/** C · Revisar: e-mails por fornecedor, avisos, assinatura e envio com os modelos padrão. */
function Revisar({
  leituras,
  envio,
  config,
  usuario,
  lancando,
  erro,
  aoLancar,
  aoVoltar,
}: Props & { aoVoltar: () => void }) {
  const resumo = resumir(leituras);
  const grupos = agruparPorFornecedor(leituras);
  const primeiraPendente = resumo.comPendencia[0];
  const problemaEnvio = problemaDoEnvio(envio);
  const bloqueado =
    resumo.prontas === 0 ||
    resumo.comPendencia.length > 0 ||
    lancando ||
    Boolean(problemaEnvio) ||
    !config;

  return (
    <Tela
      titulo={<h1 className="t-h3 text-title">Revisar</h1>}
      rotuloVoltar="Voltar para as notas lidas"
      aoVoltar={aoVoltar}
      rodape={
        <>
          {erro && (
            <p role="alert" className="mb-2 text-[0.84rem] font-medium text-err">
              {erro}
            </p>
          )}
          <Button className="h-13 w-full text-[1rem]" disabled={bloqueado} onClick={aoLancar}>
            <Send aria-hidden />
            {lancando ? 'Lançando…' : rotuloDoBotao(resumo.prontas, resumo.fornecedores, envio)}
          </Button>
          {primeiraPendente && (
            <p className="mt-1.5 text-[0.8rem] text-ink3">{textoPendencia(primeiraPendente)}</p>
          )}
        </>
      }
    >
      <CarregandoConfigLancamento />
      {envio.enviar && grupos.length > 0 && (
        <Cartao>
          <h2 className="t-h3 text-title">
            {grupos.length} {grupos.length === 1 ? 'e-mail' : 'e-mails'}
          </h2>
          <ul className="grid grid-cols-2 gap-3">
            {grupos.map((g) => {
              const faltas = g.leituras.every((l) => tipoDaNota(l) === 'falta');
              return (
                <li key={g.cnpj} className="min-w-0 text-[0.78rem]">
                  <span className="block truncate text-ink3">{g.razaoSocial}</span>
                  <b className="text-[0.84rem] text-ink tabular-nums">
                    {g.leituras.length} {g.leituras.length === 1 ? 'nota' : 'notas'} ·{' '}
                    {faltas ? 'falta' : formatarMoeda(g.valorCentavos)}
                  </b>
                </li>
              );
            })}
          </ul>
        </Cartao>
      )}

      {grupos
        .filter((g) => !g.cadastro || g.cadastro.incompleto)
        .map((g) => (
          <Aviso key={g.cnpj} tom="alerta">
            {g.cadastro ? (
              <>
                <b>Cadastro incompleto</b> ({g.razaoSocial}): falta a filial ou os e-mails de
                contato.
              </>
            ) : (
              <>
                <b>Fornecedor novo</b> ({g.razaoSocial}): o e-mail vai só para os fixos até
                completar o cadastro.
              </>
            )}
          </Aviso>
        ))}

      {resumo.atencao > 0 && (
        <Aviso tom="alerta">
          {resumo.atencao === 1
            ? '1 leitura com problema não será lançada.'
            : `${resumo.atencao} leituras com problema não serão lançadas.`}
        </Aviso>
      )}

      <Cartao>
        <dl className="text-[0.9rem]">
          <div className="flex justify-between gap-3 border-b border-line2 pb-2">
            <dt className="text-ink2">Assinatura</dt>
            <dd className="font-bold">{usuario?.nome || usuario?.email}</dd>
          </div>
          <div className="flex justify-between gap-3 pt-2">
            <dt className="text-ink2">Envio</dt>
            <dd className="font-bold">{envio.enviar ? 'Agora' : 'Sem e-mail'}</dd>
          </div>
        </dl>
      </Cartao>

      <p className="text-[0.8rem] text-ink3">
        A prévia completa do e-mail fica no computador. No coletor dá para lançar e enviar com os
        modelos padrão.
      </p>
    </Tela>
  );
}

/** Tela do coletor: título com voltar, conteúdo e o botão principal fixo embaixo. */
function Tela({
  titulo,
  rotuloVoltar,
  aoVoltar,
  rodape,
  children,
}: {
  titulo?: ReactNode;
  rotuloVoltar?: string;
  aoVoltar?: () => void;
  rodape: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex min-h-full flex-col">
      {aoVoltar && (
        <div className="mb-3 flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label={rotuloVoltar}
            onClick={aoVoltar}
          >
            <ArrowLeft aria-hidden className="size-5!" />
          </Button>
          {titulo}
        </div>
      )}
      <div className="flex flex-1 flex-col gap-3">{children}</div>
      <div className="sticky bottom-0 -mx-4 -mb-5 mt-4 border-t-(length:--border_w) border-line bg-surface px-4 pt-3 pb-4">
        {rodape}
      </div>
    </section>
  );
}

function Cartao({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-l border-(length:--border_w) border-line bg-surface p-3.5',
        className,
      )}
    >
      {children}
    </div>
  );
}

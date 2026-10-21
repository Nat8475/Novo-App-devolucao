import {
  ArrowLeft,
  Check,
  ChevronRight,
  EllipsisVertical,
  ExternalLink,
  FileSearch,
  Keyboard,
  Mail,
  Share2,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { formatarCnpj } from '@/shared/cnpj';
import {
  formatarHora,
  formatarMoeda,
  formatarNumeroNota,
  formatarPercentual,
  formatarPeso,
} from '@/shared/formatacao';
import { SituacaoNota, TipoDaNota } from '@/client/components/situacao';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/client/components/ui/dropdown-menu';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { AbaEmails } from '@/client/features/emails/aba-emails';
import { DialogoEnviarEmail } from '@/client/features/emails/dialogo-enviar-email';
import { useEmailsDaNota } from '@/client/features/emails/usar-emails';
import { cn } from '@/client/lib/utils';
import { BlocoCampos } from '@/client/features/campos-personalizados/campos-personalizados';
import { Comentarios } from '@/client/features/comentarios/comentarios';
import { OndeEsta } from '@/client/features/transferencias/onde-esta';
import { AcoesDaNota } from './acoes-da-nota';
import type { PropsDetalheNota } from './detalhe-nota';
import { DialogoCompletarXml } from './dialogo-completar-xml';
import { dataCurta, dataLonga } from './datas-nota';
import {
  Anexos,
  CarregandoDetalheNota,
  Eventos,
  Itens,
  Miniaturas,
  NotaNaoEncontrada,
} from './partes-detalhe-nota';
import { rotuloNota } from './rotulo-nota';
import { useNota, type DetalheDaNota } from './usar-notas';

type Secao = 'resumo' | 'itens' | 'anexos' | 'emails' | 'comentarios' | 'historico';

const TITULOS: Record<Exclude<Secao, 'resumo'>, string> = {
  itens: 'Itens',
  anexos: 'Anexos',
  emails: 'E-mails',
  comentarios: 'Comentários',
  historico: 'Histórico',
};

const classeBotaoBarra =
  'grid size-11 shrink-0 place-items-center rounded-m text-white hover:bg-sidehover';

/**
 * Detalhe da nota no celular (rodada 7, `4-celular-consulta.html`, "Detalhe da nota"): barra com
 * voltar, número e "mais"; tipo, situação e fornecedor; dados em cartão, fotos e últimos eventos;
 * Itens, Anexos, E-mails e Histórico abrem por cima do resumo; ações no rodapé.
 */
export function DetalheNotaCelular({ id, aoFechar, linkPagina }: PropsDetalheNota) {
  const { data: nota, isPending, error } = useNota(id);
  const emails = useEmailsDaNota(id);
  const [secao, setSecao] = useState<Secao>('resumo');
  const [completando, setCompletando] = useState(false);
  const [enviandoEmail, setEnviandoEmail] = useState(false);
  const { data: usuario } = useSessao();
  const navigate = useNavigate();
  const podeLancar = usuario?.permissoes.some((p) => p === 'lancarNfd' || p === 'lancamentoManual');

  function irPara(nova: Secao) {
    setSecao(nova);
    document.getElementById('corpo-detalhe-celular')?.scrollTo({ top: 0 });
  }

  const voltar = secao !== 'resumo' ? () => irPara('resumo') : aoFechar;
  const titulo = secao !== 'resumo' ? TITULOS[secao] : nota ? rotuloNota(nota) : 'Nota';
  const jaEnviado = emails.data?.some((e) => e.situacao === 'enviado');
  const podeCompletar = Boolean(nota?.podeCompletar && podeLancar);
  const temMais = Boolean(linkPagina) || podeCompletar;

  return (
    <div className="flex h-full min-h-0 flex-col bg-bg">
      <header className="flex shrink-0 items-center gap-1.5 border-b-3 border-red bg-side py-1.5 pr-2 pl-1.5 text-white">
        {voltar && (
          <button
            type="button"
            onClick={voltar}
            aria-label={secao === 'resumo' ? 'Voltar' : 'Voltar ao resumo'}
            className={classeBotaoBarra}
          >
            <ArrowLeft aria-hidden className="size-5.5" />
          </button>
        )}
        <h2
          className={cn(
            'min-w-0 flex-1 truncate font-display text-[1.25rem] font-bold tracking-[0.03em] uppercase tabular-nums',
            !voltar && 'pl-2.5',
          )}
        >
          {titulo}
        </h2>
        {nota && temMais && (
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Mais opções" className={classeBotaoBarra}>
              <EllipsisVertical aria-hidden className="size-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {linkPagina && (
                <DropdownMenuItem onSelect={() => navigate(linkPagina)}>
                  <ExternalLink aria-hidden />
                  Abrir em página inteira
                </DropdownMenuItem>
              )}
              {podeCompletar && (
                <DropdownMenuItem onSelect={() => setCompletando(true)}>
                  <FileSearch aria-hidden />
                  Completar com o XML
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </header>

      <div id="corpo-detalhe-celular" className="min-h-0 flex-1 overflow-y-auto p-3.5">
        {isPending ? (
          <CarregandoDetalheNota celular />
        ) : error || !nota ? (
          <Cartao>
            <NotaNaoEncontrada
              erro={error}
              acoes={
                <Button asChild>
                  <Link to="/notas">Ver as notas</Link>
                </Button>
              }
            />
          </Cartao>
        ) : secao === 'resumo' ? (
          <Resumo
            nota={nota}
            qtdEmails={emails.data?.length ?? 0}
            podeCompletar={podeCompletar}
            aoCompletar={() => setCompletando(true)}
            aoAbrir={irPara}
          />
        ) : (
          <Cartao>
            {secao === 'itens' && <Itens nota={nota} />}
            {secao === 'anexos' && (
              <Anexos
                nota={nota}
                fotos={nota.anexos.filter((a) => a.categoria === 'foto')}
                comunicados={nota.anexos.filter((a) => a.categoria === 'comunicado')}
              />
            )}
            {secao === 'emails' && <AbaEmails notaId={nota.id} />}
            {secao === 'comentarios' && <Comentarios entidade="nota" id={nota.id} />}
            {secao === 'historico' && <Eventos eventos={nota.eventos} />}
          </Cartao>
        )}
      </div>

      {nota && secao === 'resumo' && (
        <footer className="grid shrink-0 grid-cols-2 gap-2 border-t border-line bg-surface px-3.5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {podeLancar && (
            <Button variant="secondary" className="h-12" onClick={() => setEnviandoEmail(true)}>
              <Mail aria-hidden />
              {jaEnviado ? 'Reenviar e-mail' : 'Enviar e-mail'}
            </Button>
          )}
          <BotaoCompartilhar nota={nota} className={cn(!podeLancar && 'col-span-2')} />
          <AcoesDaNota nota={nota} celular />
        </footer>
      )}

      {nota && enviandoEmail && (
        <DialogoEnviarEmail notaIds={[nota.id]} aoFechar={() => setEnviandoEmail(false)} />
      )}
      {nota && completando && (
        <DialogoCompletarXml nota={nota} aoFechar={() => setCompletando(false)} />
      )}
    </div>
  );
}

function Resumo({
  nota,
  qtdEmails,
  podeCompletar,
  aoCompletar,
  aoAbrir,
}: {
  nota: DetalheDaNota;
  qtdEmails: number;
  podeCompletar: boolean;
  aoCompletar: () => void;
  aoAbrir: (secao: Secao) => void;
}) {
  const { fornecedor } = nota;
  const ativa = nota.status === 'pendente' || nota.status === 'em-transferencia';
  const fotos = nota.anexos.filter((a) => a.categoria === 'foto');
  const filial = fornecedor.filial
    ? [fornecedor.filial.codigo, fornecedor.filial.nome].filter(Boolean).join(' – ')
    : null;
  const origem = nota.nfOrigem ? formatarNumeroNota(nota.nfOrigem.numero) : null;
  const devolvido =
    nota.percentualDevolvido != null
      ? formatarPercentual(nota.percentualDevolvido)
      : nota.documento === 'nf-venda'
        ? '100%'
        : null;
  const motivoOrigem =
    nota.tipo === 'rejeicao' ? 'do papel da nota' : nota.manual ? 'digitado' : 'da NFD';

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5 px-0.5 pt-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <TipoDaNota tipo={nota.tipo} />
          <SituacaoNota status={nota.status} />
          {nota.manual && (
            <Etiqueta tom="aviso">
              <Keyboard aria-hidden className="size-3.5" />
              Manual
            </Etiqueta>
          )}
          {ativa && (
            <span
              className={cn(
                'ml-auto text-[0.8rem] tabular-nums',
                nota.parada ? 'font-bold text-err' : 'text-ink3',
              )}
            >
              parada há {nota.dias} d
            </span>
          )}
        </div>
        <p className="t-h3 text-title">{fornecedor.razaoSocial}</p>
        <p className="text-[0.8rem] text-ink3 tabular-nums">
          {[
            formatarCnpj(fornecedor.cnpj),
            filial,
            fornecedor.comerciais.length && `Comercial: ${fornecedor.comerciais.join(', ')}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>

      {podeCompletar && (
        <Aviso>
          Nota lançada à mão, com a chave. Confira com o XML para completar os dados.{' '}
          <button type="button" onClick={aoCompletar} className="font-semibold underline">
            Completar com o XML
          </button>
        </Aviso>
      )}

      <Cartao>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-[0.875rem]">
          <Dado rotulo="Valor">{formatarMoeda(nota.valorCentavos)}</Dado>
          <Dado rotulo="NF de origem">
            {[origem, devolvido].filter(Boolean).join(' · ') || '—'}
          </Dado>
          <Dado rotulo="Volumes">
            {nota.volumes ? `${nota.volumes} ${nota.especie.toLowerCase()}`.trim() : '—'}
          </Dado>
          <Dado rotulo="Pallets">{nota.pallets ?? '—'}</Dado>
          <Dado rotulo="Entrada">
            {dataCurta(nota.entrada)} · {formatarHora(nota.entrada)}
          </Dado>
          <Dado rotulo="Prazo">{nota.prazo} dias</Dado>
          <Dado rotulo="Peso bruto">{nota.pesoBruto ? formatarPeso(nota.pesoBruto) : '—'}</Dado>
          <Dado rotulo={nota.documento === 'nf-venda' ? 'Emissão da NF' : 'Emissão da NFD'}>
            {dataLonga(nota.emissao)}
          </Dado>
        </dl>
      </Cartao>

      {(nota.motivo || nota.observacoes) && (
        <Cartao titulo="Motivo">
          {nota.motivo && (
            <p className="text-[0.9rem]">
              {nota.motivo} <span className="text-[0.78rem] text-ink3">({motivoOrigem})</span>
            </p>
          )}
          {nota.observacoes && (
            <p className="text-[0.9rem]">
              {nota.observacoes}{' '}
              <span className="text-[0.78rem] text-ink3">(observação do lançamento)</span>
            </p>
          )}
        </Cartao>
      )}

      <Cartao
        titulo={`Fotos · ${fotos.length}`}
        acao={fotos.length > 0 ? { rotulo: 'Ver', aoClicar: () => aoAbrir('anexos') } : undefined}
      >
        {fotos.length ? (
          <Miniaturas fotos={fotos.slice(0, 3)} />
        ) : (
          <p className="text-[0.84rem] text-ink3">
            {nota.tipo === 'falta' ? 'A falta não precisa de foto.' : 'Nenhuma foto nesta nota.'}
          </p>
        )}
      </Cartao>

      {/* Sem campos, o bloco não aparece e o cartão some (`empty:hidden`). */}
      <div className="rounded-[16px] border-(length:--border_w) border-line bg-surface p-3.5 empty:hidden">
        <BlocoCampos
          entidade="nota"
          id={nota.id}
          valores={nota.camposPersonalizados}
          atualizar={['notas', nota.id]}
        />
      </div>

      <OndeEsta notaId={nota.id} status={nota.status} />

      <Cartao
        titulo="Últimos eventos"
        acao={
          nota.eventos.length > 2
            ? { rotulo: 'Ver tudo', aoClicar: () => aoAbrir('historico') }
            : undefined
        }
      >
        <Eventos eventos={nota.eventos.slice(0, 2)} resumido />
      </Cartao>

      <nav
        aria-label="Mais da nota"
        className="overflow-hidden rounded-[16px] border-(length:--border_w) border-line bg-surface"
      >
        <LinhaSecao titulo="Itens" contador={nota.itens.length} aoClicar={() => aoAbrir('itens')} />
        <LinhaSecao
          titulo="Anexos"
          contador={nota.anexos.length + (nota.temXml ? 1 : 0)}
          aoClicar={() => aoAbrir('anexos')}
        />
        <LinhaSecao titulo="E-mails" contador={qtdEmails} aoClicar={() => aoAbrir('emails')} />
        <LinhaSecao titulo="Comentários" aoClicar={() => aoAbrir('comentarios')} />
        <LinhaSecao titulo="Histórico" aoClicar={() => aoAbrir('historico')} />
      </nav>
    </div>
  );
}

/** Cartão do celular (rodada 7, `.card2`): título em versalete e ação "Ver" à direita. */
function Cartao({
  titulo,
  acao,
  children,
}: {
  titulo?: string;
  acao?: { rotulo: string; aoClicar: () => void };
  children: ReactNode;
}) {
  return (
    <section className="rounded-[16px] border-(length:--border_w) border-line bg-surface p-3.5">
      {titulo && (
        <div className="mb-2.5 flex items-baseline justify-between gap-3">
          <h3 className="font-display text-[1rem] font-semibold tracking-[0.04em] text-title uppercase">
            {titulo}
          </h3>
          {acao && (
            <button
              type="button"
              onClick={acao.aoClicar}
              className="text-[0.84rem] font-semibold text-info underline"
            >
              {acao.rotulo}
            </button>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.75rem] text-ink3">{rotulo}</dt>
      <dd className="font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

function LinhaSecao({
  titulo,
  contador,
  aoClicar,
}: {
  titulo: string;
  contador?: number;
  aoClicar: () => void;
}) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      className="flex min-h-12 w-full items-center gap-3 border-b border-line2 px-3.5 text-left text-[0.9rem] font-semibold text-ink last:border-b-0 hover:bg-surface2"
    >
      <span className="flex-1">{titulo}</span>
      {contador !== undefined && (
        <span className="text-[0.84rem] font-normal text-ink3 tabular-nums">{contador}</span>
      )}
      <ChevronRight aria-hidden className="size-4 text-ink3" />
    </button>
  );
}

/**
 * Compartilhar o endereço da nota (rodada 7): pelo menu do celular quando existe; senão, copia o
 * link. Quem recebe precisa entrar no sistema para ver a nota.
 */
function BotaoCompartilhar({ nota, className }: { nota: DetalheDaNota; className?: string }) {
  const [copiado, setCopiado] = useState(false);

  async function compartilhar() {
    const url = new URL(`/notas/${nota.id}`, window.location.origin).href;
    const titulo = `Nota ${rotuloNota(nota)} · ${nota.fornecedor.razaoSocial}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: titulo, url });
      } catch {
        // Cancelado por quem ia compartilhar: nada a fazer.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      window.prompt('Copie o link da nota:', url);
    }
  }

  return (
    <Button variant="secondary" className={cn('h-12', className)} onClick={compartilhar}>
      {copiado ? <Check aria-hidden /> : <Share2 aria-hidden />}
      <span aria-live="polite">{copiado ? 'Link copiado' : 'Compartilhar'}</span>
    </Button>
  );
}

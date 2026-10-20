import { ExternalLink, FileSearch, Keyboard, Mail, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { formatarCnpj } from '@/shared/cnpj';
import {
  formatarHora,
  formatarMoeda,
  formatarNumeroNota,
  formatarPercentual,
  formatarPeso,
} from '@/shared/formatacao';
import { Placa } from '@/client/components/placa';
import { SituacaoNota, TipoDaNota } from '@/client/components/situacao';
import { Abas } from '@/client/components/ui/abas';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { AbaEmails } from '@/client/features/emails/aba-emails';
import { DialogoEnviarEmail } from '@/client/features/emails/dialogo-enviar-email';
import { useEmailsDaNota } from '@/client/features/emails/usar-emails';
import { useTelaEstreita } from '@/client/lib/usar-tela';
import { cn } from '@/client/lib/utils';
import { Comentarios } from '@/client/features/comentarios/comentarios';
import { BlocoCampos } from '@/client/features/campos-personalizados/campos-personalizados';
import { OndeEsta } from '@/client/features/transferencias/onde-esta';
import { AcoesDaNota } from './acoes-da-nota';
import { DetalheNotaCelular } from './detalhe-nota-celular';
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

type Aba = 'resumo' | 'itens' | 'anexos' | 'emails' | 'comentarios' | 'historico';

export type PropsDetalheNota = {
  id: number;
  aoFechar?: () => void;
  /** Endereço para abrir em página inteira (só no painel). */
  linkPagina?: string;
};

/**
 * Detalhe da nota. No computador, o da rodada 3a (tela 3); no celular e no coletor (abaixo de
 * 768 px), o da rodada 7 ("Detalhe da nota" no celular, `DetalheNotaCelular`).
 */
export function DetalheNota(props: PropsDetalheNota) {
  const estreita = useTelaEstreita();
  return estreita ? <DetalheNotaCelular {...props} /> : <DetalheNotaComputador {...props} />;
}

/**
 * Detalhe da nota no computador (rodada 3a, tela 3): cabeçalho, abas Resumo, Itens, Anexos,
 * E-mails e Histórico, e as ações. Usado no painel lateral e na página inteira.
 */
function DetalheNotaComputador({ id, aoFechar, linkPagina }: PropsDetalheNota) {
  const { data: nota, isPending, error } = useNota(id);
  const emails = useEmailsDaNota(id);
  const [aba, setAba] = useState<Aba>('resumo');
  const [completando, setCompletando] = useState(false);
  const [enviandoEmail, setEnviandoEmail] = useState(false);
  const { data: usuario } = useSessao();
  const podeLancar = usuario?.permissoes.some((p) => p === 'lancarNfd' || p === 'lancamentoManual');

  if (isPending) return <CarregandoDetalheNota />;
  if (error || !nota) {
    return (
      <div className="p-6">
        <NotaNaoEncontrada
          erro={error}
          acoes={
            aoFechar ? (
              <Button variant="secondary" onClick={aoFechar}>
                Fechar
              </Button>
            ) : (
              <Button asChild>
                <Link to="/notas">Ver as notas</Link>
              </Button>
            )
          }
        />
      </div>
    );
  }

  const fotos = nota.anexos.filter((a) => a.categoria === 'foto');
  const comunicados = nota.anexos.filter((a) => a.categoria === 'comunicado');
  const { fornecedor } = nota;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="px-6 pt-5">
        <div className="flex items-center gap-2.5">
          <Placa>{rotuloNota(nota)}</Placa>
          <TipoDaNota tipo={nota.tipo} />
          <SituacaoNota status={nota.status} />
          {nota.manual && (
            <Etiqueta tom="aviso">
              <Keyboard aria-hidden className="size-3.5" />
              Manual
            </Etiqueta>
          )}
          <span className="ml-auto flex items-center gap-1">
            {linkPagina && (
              <Link
                to={linkPagina}
                aria-label="Abrir em página inteira"
                title="Abrir em página inteira"
                className="grid size-ctl-s place-items-center rounded-m text-ink2 hover:bg-surface2 hover:text-ink"
              >
                <ExternalLink aria-hidden className="size-4.5" />
              </Link>
            )}
            {aoFechar && (
              <button
                type="button"
                onClick={aoFechar}
                aria-label="Fechar"
                className="grid size-ctl-s place-items-center rounded-m text-ink2 hover:bg-surface2 hover:text-ink"
              >
                <X aria-hidden className="size-4.5" />
              </button>
            )}
          </span>
        </div>
        <h2 className="t-h2 mt-4 text-title">{fornecedor.razaoSocial}</h2>
        <p className="mt-1 text-[0.84rem] text-ink3 tabular-nums">
          {[
            formatarCnpj(fornecedor.cnpj),
            fornecedor.filial?.nome,
            fornecedor.comerciais.length && `Comercial: ${fornecedor.comerciais.join(', ')}`,
            `${nota.documento === 'nf-venda' ? 'NF' : 'NFD'} emitida em ${dataLonga(nota.emissao)}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <div className="mt-4">
          <Abas
            rotulo="Detalhe da nota"
            ativa={aba}
            aoTrocar={setAba}
            abas={[
              { valor: 'resumo', titulo: 'Resumo' },
              { valor: 'itens', titulo: 'Itens', contador: nota.itens.length },
              {
                valor: 'anexos',
                titulo: 'Anexos',
                contador: nota.anexos.length + (nota.temXml ? 1 : 0),
              },
              { valor: 'emails', titulo: 'E-mails', contador: emails.data?.length ?? 0 },
              { valor: 'comentarios', titulo: 'Comentários' },
              { valor: 'historico', titulo: 'Histórico' },
            ]}
          />
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
        {nota.podeCompletar && podeLancar && (
          <Aviso className="mb-4">
            Nota lançada à mão, com a chave. Confira com o XML para completar os dados.{' '}
            <button
              type="button"
              onClick={() => setCompletando(true)}
              className="font-semibold underline"
            >
              Completar com o XML
            </button>
          </Aviso>
        )}
        {aba === 'resumo' && <Resumo nota={nota} aoVerAnexos={() => setAba('anexos')} />}
        {aba === 'itens' && <Itens nota={nota} />}
        {aba === 'anexos' && <Anexos nota={nota} fotos={fotos} comunicados={comunicados} />}
        {aba === 'emails' && <AbaEmails notaId={nota.id} />}
        {aba === 'comentarios' && <Comentarios entidade="nota" id={nota.id} />}
        {aba === 'historico' && <Eventos eventos={nota.eventos} />}
      </div>

      <footer className="flex flex-wrap gap-2.5 border-t border-line px-6 py-4 empty:hidden">
        {podeLancar && nota.podeCompletar && (
          <Button onClick={() => setCompletando(true)}>
            <FileSearch aria-hidden />
            Completar com o XML
          </Button>
        )}
        {podeLancar && (
          <Button variant="secondary" onClick={() => setEnviandoEmail(true)}>
            <Mail aria-hidden />
            {emails.data?.some((e) => e.situacao === 'enviado')
              ? 'Reenviar e-mail'
              : 'Enviar e-mail'}
          </Button>
        )}
        <AcoesDaNota nota={nota} />
      </footer>
      {enviandoEmail && (
        <DialogoEnviarEmail notaIds={[nota.id]} aoFechar={() => setEnviandoEmail(false)} />
      )}

      {completando && <DialogoCompletarXml nota={nota} aoFechar={() => setCompletando(false)} />}
    </div>
  );
}

function Resumo({ nota, aoVerAnexos }: { nota: DetalheDaNota; aoVerAnexos: () => void }) {
  const ativa = nota.status === 'pendente' || nota.status === 'em-transferencia';
  const fotos = nota.anexos.filter((a) => a.categoria === 'foto');
  const motivoOrigem =
    nota.tipo === 'rejeicao' ? 'do papel da nota' : nota.manual ? 'digitado' : 'da NFD';
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-3 overflow-hidden rounded-l border-(length:--border_w) border-line">
        <Dado rotulo="NF de origem">
          {nota.nfOrigem ? formatarNumeroNota(nota.nfOrigem.numero) : '—'}
        </Dado>
        <Dado rotulo="Devolvido">
          {nota.percentualDevolvido != null
            ? formatarPercentual(nota.percentualDevolvido)
            : nota.documento === 'nf-venda'
              ? '100%'
              : '—'}
        </Dado>
        <Dado rotulo="Valor">{formatarMoeda(nota.valorCentavos)}</Dado>
        <Dado rotulo="Entrada">
          {dataCurta(nota.entrada)} · {formatarHora(nota.entrada)}
        </Dado>
        <Dado rotulo="Parada há">
          {ativa ? (
            <span className={cn(nota.parada && 'text-err')}>
              {nota.dias} {nota.dias === 1 ? 'dia' : 'dias'}
            </span>
          ) : (
            '—'
          )}
        </Dado>
        <Dado rotulo="Prazo do fornecedor">{nota.prazo} dias</Dado>
        <Dado rotulo="Volumes">
          {nota.volumes ? `${nota.volumes} ${nota.especie.toLowerCase()}`.trim() : '—'}
        </Dado>
        <Dado rotulo="Pallets">{nota.pallets ?? '—'}</Dado>
        <Dado rotulo="Peso bruto">{nota.pesoBruto ? formatarPeso(nota.pesoBruto) : '—'}</Dado>
      </dl>

      {(nota.motivo || nota.observacoes) && (
        <section>
          <h3 className="t-label mb-1.5">Motivo</h3>
          {nota.motivo && (
            <p className="text-[0.95rem]">
              {nota.motivo} <span className="text-[0.8rem] text-ink3">({motivoOrigem})</span>
            </p>
          )}
          {nota.observacoes && (
            <p className="text-[0.95rem]">
              {nota.observacoes}{' '}
              <span className="text-[0.8rem] text-ink3">(observação do lançamento)</span>
            </p>
          )}
        </section>
      )}

      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="t-label">Fotos</h3>
          {fotos.length > 0 && (
            <button
              type="button"
              onClick={aoVerAnexos}
              className="text-[0.84rem] font-semibold text-primary underline [[data-tema=escuro]_&]:text-ink"
            >
              Ver todas
            </button>
          )}
        </div>
        {fotos.length ? (
          <Miniaturas fotos={fotos.slice(0, 3)} />
        ) : (
          <p className="text-[0.84rem] text-ink3">
            {nota.tipo === 'falta' ? 'A falta não precisa de foto.' : 'Nenhuma foto nesta nota.'}
          </p>
        )}
      </section>

      <BlocoCampos
        entidade="nota"
        id={nota.id}
        valores={nota.camposPersonalizados}
        atualizar={['notas', nota.id]}
      />

      <OndeEsta notaId={nota.id} status={nota.status} />

      <section>
        <h3 className="t-label mb-2">Últimos eventos</h3>
        <Eventos eventos={nota.eventos.slice(0, 3)} resumido />
      </section>
    </div>
  );
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="border-r border-b border-line px-3.5 py-2.5 nth-[3n]:border-r-0 nth-[n+7]:border-b-0">
      <dt className="text-[0.78rem] text-ink3">{rotulo}</dt>
      <dd className="font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

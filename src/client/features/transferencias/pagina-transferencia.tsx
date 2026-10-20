import { CalendarClock, ChevronDown, FileText, PackageCheck, Printer } from 'lucide-react';
import { useState } from 'react';
import { Aviso } from '@/client/components/ui/aviso';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { formatarCnpj } from '@/shared/cnpj';
import { enderecoDocumento } from '@/shared/documentos';
import { formatarDiaHora, formatarMoeda, formatarNumeroNota } from '@/shared/formatacao';
import { diaCurto, formatarFrota, ROTULOS_COMPROVANTE } from '@/shared/transferencias';
import { CarregandoCartoes } from '@/client/components/carregando';
import { EstadoVazio } from '@/client/components/estado-vazio';
import { Placa } from '@/client/components/placa';
import { SituacaoNota, TipoDaNota } from '@/client/components/situacao';
import { Button } from '@/client/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/client/components/ui/dropdown-menu';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { Comentarios } from '@/client/features/comentarios/comentarios';
import { CartaoLinkFilial } from '@/client/features/filial/cartao-link-filial';
import { BotaoExcluir } from '@/client/features/lixeira/botao-excluir';
import { BlocoCampos } from '@/client/features/campos-personalizados/campos-personalizados';
import { PainelCancelar, PainelEntrega, PainelReagendar } from './paineis-acoes';
import { ConferenciaTransferencia, SituacaoTransferencia } from './partes';
import { enderecoComprovante, useTransferencia } from './usar-transferencias';

type Painel = 'reagendar' | 'cancelar' | 'entrega' | null;

const classeCartao = 'rounded-l border-(length:--border_w) border-line bg-surface';

/** Detalhe da transferência (requisitos §9.3; rodada 4, tela 4). */
export function PaginaTransferencia() {
  const navigate = useNavigate();
  const id = Number(useParams().id);
  const {
    data: t,
    isPending,
    error,
  } = useTransferencia(Number.isInteger(id) && id > 0 ? id : null);
  const { data: usuario } = useSessao();
  const [painel, setPainel] = useState<Painel>(null);
  const estadoNavegacao = useLocation().state as { avisoEmail?: string } | null;
  const [avisoEmail, setAvisoEmail] = useState<string | null>(estadoNavegacao?.avisoEmail ?? null);
  const fechar = (aviso?: string | null) => {
    setPainel(null);
    if (aviso) setAvisoEmail(aviso);
  };
  const permissoes = usuario?.permissoes ?? [];
  const podeGerenciar = permissoes.includes('gerenciarTransferencias');
  const podeEntregar = permissoes.includes('registrarEntrega');

  if (isPending) return <CarregandoCartoes rotulo="Carregando a transferência…" />;
  if (error || !t) {
    return (
      <EstadoVazio
        titulo="Transferência não encontrada"
        acoes={
          <Button asChild variant="secondary">
            <Link to="/transferencias">Ver as transferências</Link>
          </Button>
        }
      >
        {error?.message}
      </EstadoVazio>
    );
  }

  const aberta = t.status === 'em-transferencia';
  const imprimir = (documento: 'comunicado' | 'carga-transferencia') =>
    window.open(enderecoDocumento({ documento, transferencia: t.id }), '_blank');
  const agendamento =
    t.agendadaPara === t.hoje ? `${diaCurto(t.agendadaPara)} · hoje` : diaCurto(t.agendadaPara);

  const dados: [string, string][] = [
    [
      t.status === 'concluida' ? 'Entregue em' : 'Agendamento',
      t.status === 'concluida' && t.entregueEm ? diaCurto(t.entregueEm) : agendamento,
    ],
    ['Filial', t.filial ? `${t.filial.codigo} · ${t.filial.cidade}` : 'Nenhuma'],
    ['Motorista', t.motorista || '—'],
    ['Frota', formatarFrota(t.frota) || '—'],
    [
      'Frete',
      `${t.tipoFrete}${t.freteCentavos != null ? ` · ${formatarMoeda(t.freteCentavos)}` : ''}`,
    ],
    ['Pallets', String(t.pallets ?? '—')],
    ['Volumes', String(t.totais.volumes)],
    ['Valor', formatarMoeda(t.totais.valorCentavos)],
  ];
  if (t.transportadora || t.pedido) {
    dados.push([
      'Transportadora',
      [t.transportadora, t.pedido && `pedido ${t.pedido}`].filter(Boolean).join(' · '),
    ]);
  }
  if (t.recebedor) dados.push(['Recebido por', t.recebedor]);

  return (
    <section>
      {avisoEmail && (
        <Aviso
          className="mb-3"
          tom={avisoEmail.startsWith('O e-mail não saiu') ? 'alerta' : undefined}
        >
          {avisoEmail}
        </Aviso>
      )}
      <nav aria-label="Caminho" className="text-[0.84rem] text-ink2">
        <Link to="/transferencias" className="hover:underline">
          Transferências
        </Link>{' '}
        › {t.codigo}
      </nav>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="t-display text-title">{t.codigo}</h1>
            <SituacaoTransferencia status={t.status} />
            {t.vencida && <span className="text-[0.88rem] font-semibold text-err">vencida</span>}
          </div>
          <p className="mt-1 text-[0.92rem] text-ink2">
            {t.fornecedor.razaoSocial} · {formatarCnpj(t.fornecedor.cnpj)} · criada por{' '}
            {t.criadaPor} em {formatarDiaHora(t.criadaEm)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary">
                <Printer aria-hidden />
                Imprimir
                <ChevronDown aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => imprimir('comunicado')}>
                <FileText />
                Comunicado de retorno
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => imprimir('carga-transferencia')}>
                <FileText />
                Documento de carga
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {aberta && podeGerenciar && (
            <>
              <Button variant="secondary" onClick={() => setPainel('reagendar')}>
                <CalendarClock aria-hidden />
                Reagendar
              </Button>
              <Button variant="ghost" onClick={() => setPainel('cancelar')}>
                Cancelar
              </Button>
            </>
          )}
          {aberta && podeEntregar && (
            <Button onClick={() => setPainel('entrega')}>
              <PackageCheck aria-hidden />
              Registrar entrega
            </Button>
          )}
          <BotaoExcluir
            entidade="transferencia"
            id={t.id}
            descricao={t.codigo}
            aoExcluir={() => navigate('/transferencias')}
          />
        </div>
      </div>

      {t.status === 'cancelada' && t.motivoCancelamento && (
        <p className="mt-3 text-[0.9rem] text-ink2">
          <strong className="text-ink">Cancelada:</strong> {t.motivoCancelamento}
        </p>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <dl className={`${classeCartao} grid grid-cols-2 sm:grid-cols-4`}>
            {dados.map(([rotulo, valor]) => (
              <div key={rotulo} className="border-b border-line2 px-3.5 py-2.5">
                <dt className="text-[0.78rem] text-ink3">{rotulo}</dt>
                <dd className="font-semibold text-ink">{valor}</dd>
              </div>
            ))}
          </dl>
          {t.observacoes && (
            <p className="text-[0.9rem] text-ink2">
              <strong className="text-ink">Observações:</strong> {t.observacoes}
            </p>
          )}
          <BlocoCampos
            entidade="transferencia"
            id={t.id}
            valores={t.camposPersonalizados}
            atualizar={['transferencias', t.id]}
          />

          <div className={`${classeCartao} overflow-x-auto`}>
            <table className="w-full min-w-150 border-collapse">
              <thead>
                <tr className="border-b-(length:--border_w) border-line">
                  {['NFD', 'Tipo', 'Vol.', 'Plts', 'Valor', 'Situação'].map((titulo) => (
                    <th
                      key={titulo}
                      scope="col"
                      className="t-label px-(--cell-x) py-3 text-left font-semibold"
                    >
                      {titulo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {t.notas.map((n) => (
                  <tr key={n.id} className="h-row border-b border-line2 last:border-0">
                    <td className="px-(--cell-x)">
                      <Link to={`/notas/${n.id}`}>
                        <Placa>{formatarNumeroNota(n.numero)}</Placa>
                      </Link>
                    </td>
                    <td className="px-(--cell-x)">
                      <TipoDaNota tipo={n.tipo} />
                    </td>
                    <td className="num px-(--cell-x) text-ink">{n.volumes}</td>
                    <td className="num px-(--cell-x) text-ink">{n.pallets ?? '—'}</td>
                    <td className="num px-(--cell-x) text-ink">{formatarMoeda(n.valorCentavos)}</td>
                    <td className="px-(--cell-x)">
                      <SituacaoNota status={n.status} />
                      {n.reabertaEm && (
                        <span className="ml-2 text-[0.8rem] text-ink3">reaberta</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="flex items-center gap-2 border-t border-line2 px-(--cell-x) py-2.5 text-[0.88rem] text-ink2">
              Conferência: <ConferenciaTransferencia situacao={t.conferencia} />
            </p>
          </div>

          {t.comprovantes.length > 0 && (
            <div className={`${classeCartao} p-4.5`}>
              <h2 className="t-h3 text-title">Comprovantes</h2>
              <ul className="mt-2 flex flex-col gap-1.5">
                {t.comprovantes.map((c) => (
                  <li key={c.id} className="text-[0.9rem]">
                    <a
                      href={enderecoComprovante(t.id, c.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-primary underline"
                    >
                      {ROTULOS_COMPROVANTE[c.tipo]}
                    </a>{' '}
                    <span className="text-ink3">
                      {c.nome}
                      {c.pelaFilial ? ' · enviado pela filial' : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Comentarios entidade="transferencia" id={t.id} />
        </div>

        <div className="flex flex-col gap-4">
          <div className={`${classeCartao} p-4.5`}>
            <h2 className="t-h3 text-title">Linha do tempo</h2>
            <ol className="mt-3 flex flex-col gap-3.5">
              {t.linhaDoTempo.map((e) => (
                <li key={e.id} className="border-l-2 border-line pl-3">
                  <p className="text-[0.9rem] font-semibold text-ink">{e.titulo}</p>
                  <p className="text-[0.82rem] text-ink2">
                    {[formatarDiaHora(e.quando), e.por, e.detalhe].filter(Boolean).join(' · ')}
                  </p>
                </li>
              ))}
            </ol>
          </div>
          <CartaoLinkFilial transferenciaId={t.id} aberta={aberta} />
        </div>
      </div>

      {painel === 'reagendar' && <PainelReagendar t={t} aoFechar={fechar} />}
      {painel === 'cancelar' && <PainelCancelar t={t} aoFechar={fechar} />}
      {painel === 'entrega' && <PainelEntrega t={t} aoFechar={fechar} />}
    </section>
  );
}

import { RotateCw, ScanBarcode } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  filtrosHistoricoSchema,
  ROTULOS_TIPO_EMAIL,
  type AbaHistoricoEmails,
} from '@/shared/emails/envio';
import { formatarHora } from '@/shared/formatacao';
import { CarregandoTabela } from '@/client/components/carregando';
import { EstadoVazio } from '@/client/components/estado-vazio';
import { Abas } from '@/client/components/ui/abas';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { DialogoVerEmail } from '@/client/features/emails/aba-emails';
import { CancelarAgendado } from '@/client/features/emails/cancelar-agendado';
import {
  rotuloSituacaoEmail,
  useHistoricoEmails,
  useTentarDeNovo,
  type EmailDoHistorico,
} from '@/client/features/emails/usar-emails';

const ROTULOS_TIPO = ROTULOS_TIPO_EMAIL;

/** "10/10 14:32": quando saiu, para quando está agendado ou quando foi criado. */
function quando(email: EmailDoHistorico) {
  const ms =
    email.situacao === 'agendado'
      ? (email.agendadoPara ?? email.criadoEm)
      : (email.enviadoEm ?? email.criadoEm);
  const dia = new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return `${dia} ${formatarHora(ms)}`;
}

/**
 * Histórico de e-mails (rodada 3c, tela 2; requisitos §10.3): tudo o que o sistema enviou ou vai
 * enviar, com as falhas (motivo e nova tentativa), os agendados e o uso do limite do dia.
 */
export function PaginaHistoricoEmails() {
  const [busca, setBusca] = useSearchParams();
  const { aba, pagina } = filtrosHistoricoSchema.parse(Object.fromEntries(busca));
  const { data, isPending, error } = useHistoricoEmails(aba, pagina);
  const [vendo, setVendo] = useState<number | null>(null);
  const tentar = useTentarDeNovo();
  const { data: usuario } = useSessao();
  const podeLancar = Boolean(usuario?.permissoes.includes('lancarNfd'));
  const podeEnviar = usuario?.permissoes.some((p) => p === 'lancarNfd' || p === 'lancamentoManual');

  const mudar = (novos: { aba?: AbaHistoricoEmails; pagina?: number }) => {
    const proximo = { aba, pagina: 1, ...novos };
    const params = new URLSearchParams();
    if (proximo.aba !== 'todos') params.set('aba', proximo.aba);
    if (proximo.pagina > 1) params.set('pagina', String(proximo.pagina));
    setBusca(params);
  };

  const total = data
    ? {
        todos: data.contadores.todos,
        falharam: data.contadores.falharam,
        agendados: data.contadores.agendados,
      }[aba]
    : 0;
  const falharam = data?.contadores.falharam ?? 0;

  return (
    <section>
      <h2 className="t-h2 text-title">Histórico de e-mails</h2>
      <p className="mt-1 text-[0.92rem] text-ink2">
        Tudo o que o sistema enviou ou vai enviar.
        {data && (
          <>
            {' '}
            <b className="text-ink">{data.enviadosHoje}</b>{' '}
            {data.enviadosHoje === 1 ? 'e-mail' : 'e-mails'} hoje, de um limite de{' '}
            {data.limiteDiario}.
          </>
        )}
      </p>

      <div className="mt-4">
        <Abas
          rotulo="Situação dos e-mails"
          ativa={aba}
          aoTrocar={(valor) => mudar({ aba: valor })}
          abas={[
            { valor: 'todos', titulo: 'Todos', contador: data?.contadores.todos },
            { valor: 'falharam', titulo: 'Falharam', contador: data?.contadores.falharam },
            { valor: 'agendados', titulo: 'Agendados', contador: data?.contadores.agendados },
          ]}
        />
      </div>

      {data?.ultimaFalha && (
        <Aviso tom="alerta" className="mt-3">
          <b>{falharam === 1 ? '1 e-mail não saiu.' : `${falharam} e-mails não saíram.`}</b>{' '}
          {falharam > 1 && 'O último: '}
          {data.ultimaFalha.assunto}
          {data.ultimaFalha.erro ? `: ${data.ultimaFalha.erro}` : '.'}
        </Aviso>
      )}
      {error && (
        <Aviso tom="alerta" className="mt-3">
          {error.message}
        </Aviso>
      )}
      {tentar.error && (
        <Aviso tom="alerta" className="mt-3">
          {tentar.error.message}
        </Aviso>
      )}

      <div className="mt-3 overflow-x-auto rounded-l border-(length:--border_w) border-line bg-surface">
        <table data-tabela className="w-full min-w-180 border-collapse text-left">
          <thead>
            <tr className="border-b-(length:--border_w) border-line">
              {['Quando', 'Tipo', 'Assunto', 'Por', 'Dest.', 'Situação'].map((titulo) => (
                <th
                  key={titulo}
                  scope="col"
                  className="t-label px-(--cell-x) py-3 font-semibold whitespace-nowrap"
                >
                  {titulo}
                </th>
              ))}
              <th scope="col">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {aba === 'agendados' &&
              data?.relatoriosAgendados.map((r) => (
                <tr key={`relatorio-${r.id}`} className="h-row border-b border-line2 last:border-0">
                  <td className="px-(--cell-x) py-2 text-[0.86rem] whitespace-nowrap tabular-nums">
                    {new Date(r.agendadoPara).toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                    })}{' '}
                    {formatarHora(r.agendadoPara)}
                  </td>
                  <td className="px-(--cell-x) py-2">
                    <Etiqueta tom="neutro">Relatório</Etiqueta>
                  </td>
                  <td className="px-(--cell-x) py-2 text-[0.88rem]">
                    <span className="font-semibold">{r.relatorio}</span>
                    <span className="mt-0.5 block text-[0.8rem] text-ink3">
                      O PDF é gerado na hora do envio.
                    </span>
                  </td>
                  <td className="px-(--cell-x) py-2 text-[0.86rem]">{r.por}</td>
                  <td className="px-(--cell-x) py-2 text-[0.86rem] tabular-nums">
                    {r.destinatarios}
                  </td>
                  <td className="px-(--cell-x) py-2">
                    <Etiqueta tom="neutro">Agendado</Etiqueta>
                  </td>
                  <td className="px-(--cell-x) py-2">
                    <span className="flex justify-end">
                      <CancelarAgendado id={r.id} relatorio />
                    </span>
                  </td>
                </tr>
              ))}
            {data?.emails.map((email) => (
              <tr key={email.id} className="h-row border-b border-line2 last:border-0">
                <td className="px-(--cell-x) py-2 text-[0.86rem] whitespace-nowrap tabular-nums">
                  {quando(email)}
                </td>
                <td className="px-(--cell-x) py-2">
                  <Etiqueta tom="neutro">{ROTULOS_TIPO[email.tipo]}</Etiqueta>
                </td>
                <td className="px-(--cell-x) py-2 text-[0.88rem]">
                  <span className="font-semibold">{email.assunto}</span>
                  {email.totalPartes > 1 && (
                    <span className="text-ink3">
                      {' '}
                      · parte {email.parte} de {email.totalPartes}
                    </span>
                  )}
                  {email.situacao === 'falhou' && email.erro && (
                    <span className="mt-0.5 block text-[0.8rem] font-medium text-err">
                      {email.erro}
                    </span>
                  )}
                  {email.situacao === 'falhou' && !email.podeTentarDeNovo && (
                    <span className="mt-0.5 block text-[0.8rem] text-ink3">
                      A mensagem guardada foi apagada. Para reenviar, use "Enviar e-mail" na nota.
                    </span>
                  )}
                </td>
                <td className="px-(--cell-x) py-2 text-[0.86rem]">{email.por}</td>
                <td className="px-(--cell-x) py-2 text-[0.86rem] tabular-nums">
                  {email.para.length + email.copia.length}
                </td>
                <td className="px-(--cell-x) py-2">
                  <Etiqueta
                    tom={
                      email.situacao === 'enviado'
                        ? 'ok'
                        : email.situacao === 'falhou'
                          ? 'aviso'
                          : 'neutro'
                    }
                  >
                    {rotuloSituacaoEmail(email)}
                  </Etiqueta>
                </td>
                <td className="px-(--cell-x) py-2">
                  <span className="flex justify-end gap-1.5">
                    {email.podeTentarDeNovo && podeEnviar && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={tentar.isPending}
                        onClick={() => tentar.mutate(email.id)}
                      >
                        <RotateCw aria-hidden />
                        Tentar de novo
                      </Button>
                    )}
                    {email.situacao === 'agendado' && email.parte === 1 && (
                      <CancelarAgendado id={email.id} />
                    )}
                    <Button variant="ghost" size="sm" onClick={() => setVendo(email.id)}>
                      Ver
                    </Button>
                  </span>
                </td>
              </tr>
            ))}
            {data &&
              !data.emails.length &&
              !(aba === 'agendados' && data.relatoriosAgendados.length) && (
                <tr>
                  <td colSpan={7}>
                    {aba === 'falharam' ? (
                      <EstadoVazio tom="ok" titulo="Nenhum e-mail falhou">
                        Todos os e-mails saíram ou estão agendados.
                      </EstadoVazio>
                    ) : aba === 'agendados' ? (
                      <EstadoVazio titulo="Nenhum e-mail agendado">
                        Os e-mails agendados ficam aqui até a hora de sair.
                      </EstadoVazio>
                    ) : (
                      <EstadoVazio
                        titulo="Nenhum e-mail enviado ainda"
                        acoes={
                          podeLancar && (
                            <Button asChild>
                              <Link to="/lancamento">
                                <ScanBarcode aria-hidden />
                                Novo lançamento
                              </Link>
                            </Button>
                          )
                        }
                      >
                        Os e-mails das NFDs aparecem aqui assim que saem, no lançamento ou pela
                        lista de notas.
                      </EstadoVazio>
                    )}
                  </td>
                </tr>
              )}
          </tbody>
        </table>
        {isPending && <CarregandoTabela rotulo="Carregando os e-mails…" colunas={6} linhas={4} />}
      </div>

      {data && total > data.porPagina && (
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.84rem] text-ink2">
          <span>
            Mostrando{' '}
            <b className="text-ink">
              {(pagina - 1) * data.porPagina + 1}–{Math.min(pagina * data.porPagina, total)}
            </b>{' '}
            de <b className="text-ink">{total}</b>
          </span>
          <span className="ml-auto flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={pagina <= 1}
              onClick={() => mudar({ pagina: pagina - 1 })}
            >
              Anterior
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={pagina * data.porPagina >= total}
              onClick={() => mudar({ pagina: pagina + 1 })}
            >
              Próxima
            </Button>
          </span>
        </div>
      )}

      {vendo != null && <DialogoVerEmail id={vendo} aoFechar={() => setVendo(null)} />}
    </section>
  );
}

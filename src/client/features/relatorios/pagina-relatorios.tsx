import { FileDown, FileSpreadsheet, FileText, Mail } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { resumoAgenda } from '@/shared/alertas-config';
import { formatarCnpj } from '@/shared/cnpj';
import { formatarDiaHora, formatarTamanho } from '@/shared/formatacao';
import {
  descreverPeriodo,
  mesDe,
  RELATORIOS,
  ROTULOS_GERADOR,
  semanaDe,
  somarDias,
  TIPOS_RELATORIO,
  type PedidoRelatorio,
  type TipoRelatorio,
} from '@/shared/relatorios';
import { CarregandoCartoes } from '@/client/components/carregando';
import { Situacao } from '@/client/components/situacao';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { RequerPermissao } from '@/client/features/acesso/requer-permissao';
import { cn } from '@/client/lib/utils';
import { PainelEnvio } from './painel-envio';
import {
  enderecoPdf,
  useExcelRelatorio,
  useGerarRelatorio,
  useRelatorioExistente,
  useRelatorios,
  type DadosRelatorios,
} from './usar-relatorios';

/** Relatórios (requisitos §12; rodada 5, tela 1): escolher, gerar ou agendar; PDFs guardados. */
export function PaginaRelatorios() {
  return (
    <RequerPermissao permissao="consultar">
      <Relatorios />
    </RequerPermissao>
  );
}

function Relatorios() {
  const { data, isPending, error } = useRelatorios();
  const [tipo, setTipo] = useState<TipoRelatorio>('mensal');

  return (
    <section>
      <h1 className="t-display text-title">Relatórios</h1>
      <p className="mt-1.5 text-[0.9rem] text-ink2">
        PDFs gerados ficam guardados: baixar de novo não gera outra conversão.
      </p>
      {isPending && <CarregandoCartoes rotulo="Carregando os relatórios…" className="mt-5" />}
      {error && (
        <Aviso tom="alerta" className="mt-5">
          {error.message}
        </Aviso>
      )}
      {data && (
        <>
          <div className="mt-5 grid items-start gap-4 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
            <nav aria-label="Tipos de relatório" className="flex flex-col gap-1.5">
              {TIPOS_RELATORIO.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={t === tipo}
                  onClick={() => setTipo(t)}
                  className={cn(
                    'rounded-m border-(length:--border_w) px-3.5 py-2.5 text-left transition-colors',
                    t === tipo
                      ? 'border-primary bg-sel'
                      : 'border-line bg-surface hover:bg-surface2',
                  )}
                >
                  <b className="block text-[0.92rem] text-ink">{RELATORIOS[t].nome}</b>
                  <span className="text-[0.82rem] text-ink3">{RELATORIOS[t].descricao}</span>
                </button>
              ))}
            </nav>
            <FormularioRelatorio key={tipo} tipo={tipo} dados={data} />
          </div>
          <Gerados gerados={data.gerados} />
        </>
      )}
    </section>
  );
}

/** Período inicial: o dia ou a semana de hoje, o mês anterior (fechamento) ou o mês até hoje. */
function periodoInicial(tipo: TipoRelatorio, hoje: string) {
  switch (RELATORIOS[tipo].periodo) {
    case 'dia':
      return { inicio: hoje, fim: hoje };
    case 'semana':
      return semanaDe(hoje);
    case 'mes':
      return mesDe(somarDias(mesDe(hoje).inicio, -1));
    case 'retrato':
      return { inicio: '', fim: '' };
    case 'intervalo':
      return { inicio: mesDe(hoje).inicio, fim: hoje };
  }
}

function FormularioRelatorio({ tipo, dados }: { tipo: TipoRelatorio; dados: DadosRelatorios }) {
  const info = RELATORIOS[tipo];
  const [periodo, setPeriodo] = useState(() => periodoInicial(tipo, dados.hoje));
  const [alvo, setAlvo] = useState('');
  const [filialId, setFilialId] = useState('');
  const [enviando, setEnviando] = useState(false);
  const gerar = useGerarRelatorio();
  const excel = useExcelRelatorio();

  const pedido: PedidoRelatorio = {
    tipo,
    ...(info.periodo === 'retrato' ? {} : periodo),
    fornecedorId: alvo.startsWith('f:') ? Number(alvo.slice(2)) : null,
    raizCnpj: alvo.startsWith('r:') ? alvo.slice(2) : null,
    filialId: filialId ? Number(filialId) : null,
  };
  const periodoValido =
    info.periodo === 'retrato' ||
    Boolean(periodo.inicio && periodo.fim && periodo.inicio <= periodo.fim);
  const existente = useRelatorioExistente(periodoValido ? pedido : null).data;

  // Empresas com mais de um CNPJ podem ser escolhidas agrupadas (raiz do CNPJ).
  const raizes = new Map<string, { nome: string; total: number }>();
  for (const f of dados.opcoes.fornecedores) {
    const r = raizes.get(f.raizCnpj);
    raizes.set(f.raizCnpj, { nome: r?.nome ?? f.razaoSocial, total: (r?.total ?? 0) + 1 });
  }
  const empresas = [...raizes].filter(([, r]) => r.total > 1);
  const pronto = gerar.data?.relatorio;
  const agendamento = dados.agendamentos[tipo];
  const erro = gerar.error ?? excel.error;

  return (
    <div className="flex flex-col gap-4 rounded-l border-(length:--border_w) border-line bg-surface p-4.5">
      <h2 className="t-h2 text-title">Relatório {info.nome.toLowerCase()}</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {info.periodo === 'mes' && (
          <Campo id="rel-mes" rotulo="Mês">
            <Entrada
              id="rel-mes"
              type="month"
              value={periodo.inicio.slice(0, 7)}
              onChange={(e) =>
                setPeriodo(e.target.value ? mesDe(`${e.target.value}-01`) : { inicio: '', fim: '' })
              }
            />
          </Campo>
        )}
        {(info.periodo === 'dia' || info.periodo === 'semana') && (
          <Campo
            id="rel-dia"
            rotulo={info.periodo === 'dia' ? 'Dia' : 'Semana (segunda a domingo)'}
            dica={
              info.periodo === 'semana'
                ? descreverPeriodo(tipo, periodo.inicio, periodo.fim)
                : undefined
            }
          >
            <Entrada
              id="rel-dia"
              type="date"
              value={periodo.inicio}
              onChange={(e) => {
                const d = e.target.value;
                if (!d) setPeriodo({ inicio: '', fim: '' });
                else setPeriodo(info.periodo === 'dia' ? { inicio: d, fim: d } : semanaDe(d));
              }}
            />
          </Campo>
        )}
        {info.periodo === 'intervalo' && (
          <>
            <Campo id="rel-inicio" rotulo="De">
              <Entrada
                id="rel-inicio"
                type="date"
                value={periodo.inicio}
                onChange={(e) => setPeriodo((p) => ({ ...p, inicio: e.target.value }))}
              />
            </Campo>
            <Campo id="rel-fim" rotulo="Até">
              <Entrada
                id="rel-fim"
                type="date"
                value={periodo.fim}
                onChange={(e) => setPeriodo((p) => ({ ...p, fim: e.target.value }))}
              />
            </Campo>
          </>
        )}
        <Campo id="rel-fornecedor" rotulo="Fornecedor ou empresa">
          <Selecao id="rel-fornecedor" value={alvo} onChange={(e) => setAlvo(e.target.value)}>
            <option value="">Todos</option>
            {empresas.length > 0 && (
              <optgroup label="Empresa (todos os CNPJs)">
                {empresas.map(([raiz, r]) => (
                  <option key={raiz} value={`r:${raiz}`}>
                    {r.nome} · {r.total} CNPJs
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Fornecedor (por CNPJ)">
              {dados.opcoes.fornecedores.map((f) => (
                <option key={f.id} value={`f:${f.id}`}>
                  {f.razaoSocial} · {formatarCnpj(f.cnpj)}
                </option>
              ))}
            </optgroup>
          </Selecao>
        </Campo>
        <Campo id="rel-filial" rotulo="Filial">
          <Selecao id="rel-filial" value={filialId} onChange={(e) => setFilialId(e.target.value)}>
            <option value="">Todas</option>
            {dados.opcoes.filiais.map((f) => (
              <option key={f.id} value={f.id}>
                {f.codigo} – {f.nome}
              </option>
            ))}
          </Selecao>
        </Campo>
      </div>

      {dados.modo === 'simulado' && (
        <p className="text-[0.82rem] text-ink3">
          Modo simulado: sem o gerador de PDF neste ambiente, o PDF sai só com o texto.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {dados.podeGerar && (
          <Button
            disabled={!periodoValido || gerar.isPending}
            onClick={() => gerar.mutate({ ...pedido, forcar: Boolean(existente) })}
          >
            <FileText aria-hidden />
            {gerar.isPending ? 'Gerando…' : existente ? 'Gerar de novo' : 'Gerar PDF'}
          </Button>
        )}
        {dados.podeExportar && (
          <Button
            variant="secondary"
            disabled={!periodoValido || excel.isPending}
            onClick={() => excel.mutate(pedido)}
          >
            <FileSpreadsheet aria-hidden />
            Excel
          </Button>
        )}
        {dados.podeGerar && (
          <Button variant="ghost" disabled={!periodoValido} onClick={() => setEnviando(true)}>
            <Mail aria-hidden />
            Enviar por e-mail
          </Button>
        )}
      </div>

      <p className="text-[0.84rem] text-ink2">
        {agendamento.ligado
          ? `Envio recorrente: ${resumoAgenda(`relatorio-${tipo}`, agendamento)}.`
          : 'Sem envio recorrente.'}
        {dados.podeAgendar && (
          <>
            {' '}
            <Link
              to="/painel-admin/prazos-e-alertas"
              className="font-semibold text-primary hover:underline"
            >
              Configurar em Prazos e alertas
            </Link>
          </>
        )}
      </p>
      {pronto ? (
        <Aviso>
          {gerar.data?.reaproveitado ? 'PDF já guardado' : 'PDF gerado'}: {pronto.titulo}.{' '}
          <a
            className="font-semibold underline"
            href={enderecoPdf(pronto.id)}
            target="_blank"
            rel="noreferrer"
          >
            Abrir
          </a>
        </Aviso>
      ) : (
        existente && (
          <Aviso>
            Já existe um PDF deste período, gerado em {formatarDiaHora(existente.criadoEm)}.{' '}
            <a
              className="font-semibold underline"
              href={enderecoPdf(existente.id)}
              target="_blank"
              rel="noreferrer"
            >
              Abrir
            </a>
          </Aviso>
        )
      )}
      {erro && <Aviso tom="alerta">{erro.message}</Aviso>}

      {enviando && (
        <PainelEnvio
          titulo={`Relatório ${info.nome}`}
          pedido={pedido}
          opcoes={dados.destinatarios}
          aoFechar={() => setEnviando(false)}
        />
      )}
    </div>
  );
}

function Gerados({ gerados }: { gerados: DadosRelatorios['gerados'] }) {
  return (
    <section className="mt-6" aria-labelledby="titulo-gerados">
      <h2 id="titulo-gerados" className="t-h2 text-title">
        Gerados
      </h2>
      {gerados.length === 0 ? (
        <p className="mt-2 text-[0.9rem] text-ink3">Nenhum relatório gerado ainda.</p>
      ) : (
        <div className="mt-2 overflow-x-auto rounded-l border-(length:--border_w) border-line bg-surface">
          <table className="w-full text-[0.9rem]">
            <thead>
              <tr className="border-b border-line text-left text-ink2">
                <th className="t-label px-3 py-2.5 font-semibold">Relatório</th>
                <th className="t-label px-3 py-2.5 text-right font-semibold">Tamanho</th>
                <th className="t-label px-3 py-2.5 font-semibold">Gerador</th>
                <th className="px-3 py-2.5">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {gerados.map((r) => (
                <tr key={r.id} className="border-b border-line2 last:border-0">
                  <td className="px-3 py-2.5">
                    <b className="block text-ink">{r.titulo}</b>
                    <span className="text-[0.82rem] text-ink3">
                      {formatarDiaHora(r.criadoEm)} ·{' '}
                      {r.origem === 'agendado' ? 'Agendado' : (r.por ?? '—')}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {r.tamanho ? formatarTamanho(r.tamanho) : '—'}
                  </td>
                  <td className="px-3 py-2.5">
                    {r.situacao === 'falhou' ? (
                      <span title={r.erro ?? undefined}>
                        <Situacao tom="cancelada">Falhou</Situacao>
                      </span>
                    ) : r.situacao === 'gerando' ? (
                      <Situacao tom="pendente">Gerando</Situacao>
                    ) : r.gerador ? (
                      ROTULOS_GERADOR[r.gerador]
                    ) : (
                      'Simulado'
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {r.situacao === 'pronto' && !r.arquivoApagadoEm ? (
                      <Button variant="ghost" size="sm" asChild>
                        <a href={enderecoPdf(r.id, true)} aria-label={`Baixar ${r.titulo}`}>
                          <FileDown aria-hidden />
                          Baixar
                        </a>
                      </Button>
                    ) : (
                      r.arquivoApagadoEm && (
                        <span className="text-[0.82rem] text-ink3">
                          Apagado pelo prazo de guarda
                        </span>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-2 text-[0.82rem] text-ink3">
        “Reserva” = gerado pelo PDFShift quando o principal falhou. O resultado é o mesmo.
      </p>
    </section>
  );
}

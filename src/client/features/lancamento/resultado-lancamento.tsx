import { Check, Printer, RotateCw, ScanBarcode } from 'lucide-react';
import { Link } from 'react-router';
import { enderecoDocumento } from '@/shared/documentos';
import {
  formatarDiaHora,
  formatarHora,
  formatarMoeda,
  formatarNumeroNota,
} from '@/shared/formatacao';
import { Placa } from '@/client/components/placa';
import { SituacaoNota, TipoDaNota } from '@/client/components/situacao';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import type { EstadoEmail } from '@/client/features/emails/enviar-emails';
import { EstadoDoEmail } from '@/client/features/emails/estado-do-email';
import { useEnvioDoLancamento } from '@/client/features/emails/usar-envio';
import { rotuloDaNota, type Leitura } from './leituras';
import type { ResultadoDoLancamento } from './usar-lancamento';

const classeTh = 't-label px-3.5 py-3 text-left font-semibold whitespace-nowrap';

type Concluido = Extract<EstadoEmail, { etapa: 'concluido' }>;

/** "2 e-mails enviados às 14:32", "1 e-mail agendado para 13/10 às 08:00"… */
function textoDoEnvio(
  envio: { agendadoPara: number | null } | null,
  terminou: boolean,
  concluidos: Concluido[],
): string {
  if (!envio) return 'sem e-mail';
  if (!terminou) return 'enviando os e-mails…';
  const contar = (n: number, texto: string) =>
    `${n} ${n === 1 ? 'e-mail' : 'e-mails'} ${n === 1 ? texto : `${texto}s`}`;
  const enviados = concluidos.filter((e) => e.situacao === 'enviado');
  const agendados = concluidos.filter((e) => e.situacao === 'agendado');
  const falhas = concluidos.filter((e) => e.situacao === 'falhou');
  const simulado = enviados.length > 0 && enviados.every((e) => e.modo === 'simulado');
  const partes = [
    enviados.length &&
      `${contar(enviados.length, simulado ? 'simulado' : 'enviado')} às ${formatarHora(enviados[0].enviadoEm ?? Date.now())}`,
    agendados.length &&
      `${contar(agendados.length, 'agendado')} para ${formatarDiaHora(agendados[0].agendadoPara ?? Date.now())}`,
    falhas.length && contar(falhas.length, 'não enviado'),
  ];
  return partes.filter(Boolean).join(' · ') || 'sem e-mail';
}

/** Resultado do lançamento (rodada 3a, tela 4), com o envio dos e-mails de cada fornecedor. */
export function ResultadoLancamento({
  lancamento,
  deFora,
  envio,
  aoNovo,
  textoNovo = 'Novo lançamento',
}: {
  lancamento: ResultadoDoLancamento;
  deFora: Leitura[];
  /** null = lançado sem e-mail. */
  envio: { agendadoPara: number | null } | null;
  aoNovo: () => void;
  textoNovo?: string;
}) {
  const { estados, erroGeral, terminou, tentarNovamente } = useEnvioDoLancamento(
    lancamento.lancamentoId,
    envio,
  );
  const n = lancamento.notas.length;
  const fornecedores = [
    ...new Map(lancamento.notas.map((x) => [x.fornecedor.id, x.fornecedor])).values(),
  ];
  const concluidos = fornecedores
    .map((f) => ({ fornecedor: f, estado: estados.get(f.id) }))
    .filter(
      (
        x,
      ): x is {
        fornecedor: typeof x.fornecedor;
        estado: Extract<EstadoEmail, { etapa: 'concluido' }>;
      } => x.estado?.etapa === 'concluido',
    );
  const arquivadas = concluidos.reduce((s, x) => s + x.estado.faltasArquivadas, 0);
  const statusDaNota = (nota: ResultadoDoLancamento['notas'][number]) => {
    const estado = estados.get(nota.fornecedor.id);
    return nota.tipo === 'falta' &&
      estado?.etapa === 'concluido' &&
      estado.situacao === 'enviado' &&
      estado.faltasArquivadas > 0
      ? 'arquivada'
      : nota.status;
  };
  const incompletos = [
    ...new Map(
      lancamento.notas
        .filter((x) => x.fornecedor.incompleto)
        .map((x) => [x.fornecedor.id, x.fornecedor]),
    ).values(),
  ];

  const semFotos = lancamento.notas
    .filter((x) => x.tipo !== 'falta' && x.fotos === 0)
    .map((x) => `${x.documento === 'nf-venda' ? 'NF ' : ''}${formatarNumeroNota(x.numero)}`);

  return (
    <section className="mx-auto mt-2.5 max-w-220">
      <div className="flex items-center gap-4">
        <span className="grid size-13 shrink-0 place-items-center rounded-full bg-ok-bg text-ok">
          <Check aria-hidden className="size-6" />
        </span>
        <div>
          <h1 className="t-display text-title">
            {n} {n === 1 ? 'nota lançada' : 'notas lançadas'}
          </h1>
          <p className="mt-1.5 text-[0.95rem] text-ink2" aria-live="polite">
            {[
              lancamento.codigo,
              textoDoEnvio(
                envio,
                terminou,
                concluidos.map((x) => x.estado),
              ),
              arquivadas > 0 &&
                (arquivadas === 1
                  ? '1 NFD de falta arquivada'
                  : `${arquivadas} NFDs de falta arquivadas`),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3.5">
        <div className="overflow-x-auto rounded-l border-(length:--border_w) border-line bg-surface">
          <table className="w-full border-collapse text-[0.875rem]">
            <thead>
              <tr className="border-b border-line">
                <th className={classeTh}>NFD</th>
                <th className={classeTh}>Tipo</th>
                <th className={classeTh}>Fornecedor</th>
                <th className={`${classeTh} text-right`}>Valor</th>
                <th className={classeTh}>Situação</th>
                <th className={classeTh}>E-mail</th>
              </tr>
            </thead>
            <tbody>
              {lancamento.notas.map((nota) => (
                <tr key={nota.id} className="border-b border-line2 last:border-0">
                  <td className="px-3.5 py-3">
                    <Placa>
                      {nota.documento === 'nf-venda' ? 'NF ' : ''}
                      {formatarNumeroNota(nota.numero)}
                    </Placa>
                  </td>
                  <td className="px-3.5">
                    <TipoDaNota tipo={nota.tipo} />
                  </td>
                  <td className="px-3.5 font-semibold">{nota.fornecedor.razaoSocial}</td>
                  <td className="num px-3.5">{formatarMoeda(nota.valorCentavos)}</td>
                  <td className="px-3.5">
                    <SituacaoNota status={statusDaNota(nota)} />
                  </td>
                  <td className="px-3.5 whitespace-nowrap">
                    <EstadoDoEmail estado={envio ? estados.get(nota.fornecedor.id) : undefined} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {erroGeral && <Aviso tom="alerta">{erroGeral}</Aviso>}

        {concluidos
          .filter((x) => x.estado.situacao === 'falhou')
          .map(({ fornecedor, estado }) => (
            <Aviso key={fornecedor.id} tom="alerta">
              <b>E-mail de {fornecedor.razaoSocial} não enviado.</b> {estado.erro}{' '}
              {estado.emailId && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="ml-1"
                  onClick={() => void tentarNovamente(fornecedor.id)}
                >
                  <RotateCw aria-hidden />
                  Tentar de novo
                </Button>
              )}
            </Aviso>
          ))}

        {concluidos
          .filter((x) => x.estado.anexosDeFora.length)
          .map(({ fornecedor, estado }) => (
            <Aviso key={`fora-${fornecedor.id}`} tom="alerta">
              No e-mail de {fornecedor.razaoSocial} ficaram de fora:{' '}
              {estado.anexosDeFora.join(', ')}.
            </Aviso>
          ))}

        {deFora.length > 0 && (
          <Aviso tom="alerta">
            <b>
              {deFora.length === 1
                ? '1 leitura ficou de fora.'
                : `${deFora.length} leituras ficaram de fora.`}
            </b>{' '}
            {deFora
              .map(
                (l) =>
                  `${l.dados ? `Nota ${rotuloDaNota(l)}` : 'Uma chave'}: ${l.mensagem.replace(/\.$/, '')}`,
              )
              .join('; ')}
            .
          </Aviso>
        )}

        {semFotos.length > 0 && (
          <Aviso tom="alerta">
            {semFotos.length === 1
              ? `A nota ${semFotos[0]} foi lançada sem fotos.`
              : `${semFotos.length} notas foram lançadas sem fotos: ${semFotos.join(', ')}.`}{' '}
            Avaria e rejeição precisam de fotos para o fornecedor.
          </Aviso>
        )}

        {incompletos.map((f) => (
          <Aviso key={f.id}>
            {f.razaoSocial} {f.novo ? 'foi cadastrado' : 'continua'} com <b>cadastro incompleto</b>.{' '}
            <Link to={`/fornecedores/${f.id}`} className="font-semibold underline">
              Completar agora
            </Link>
          </Aviso>
        ))}

        <div className="mt-1.5 flex flex-wrap gap-2.5">
          <Button onClick={aoNovo}>
            <ScanBarcode aria-hidden />
            {textoNovo}
          </Button>
          <Button variant="secondary" asChild>
            <a
              href={enderecoDocumento({
                documento: 'ficha-002',
                notas: lancamento.notas.map((x) => x.id),
              })}
              target="_blank"
              rel="noopener"
            >
              <Printer aria-hidden />
              Imprimir Ficha 002
            </a>
          </Button>
          <Button variant="secondary" asChild>
            <Link to="/notas">Ver notas lançadas</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

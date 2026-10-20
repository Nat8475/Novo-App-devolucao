import type { ReactNode } from 'react';
import { ROTULOS_TIPO_NOTA } from '@/shared/alertas';
import { formatarCnpj } from '@/shared/cnpj';
import {
  diasArmazenagem,
  formatarData,
  formatarDiaMes,
  formatarDataHora,
  linhasProtocolo,
  localEData,
} from '@/shared/documentos-regras';
import { formatarMoeda } from '@/shared/formatacao';
import { formatarFrota } from '@/shared/transferencias';
import { CodigoBarras } from './codigos';
import type { DadosDocumento, NotaDoDocumento } from './usar-documento';

type Empresa = DadosDocumento<'protocolo'>['empresas']['timbrado'];

/** Folha A4 no visual "Resumo em destaque" (rodada 6): logo, bloco azul, conteúdo e rodapé. */
function FolhaResumo({
  chip,
  rotulo,
  titulo,
  subtitulo,
  lado,
  empresa,
  children,
}: {
  chip?: string;
  rotulo: string;
  titulo: string;
  subtitulo: string;
  lado?: ReactNode;
  empresa: Empresa;
  children: ReactNode;
}) {
  return (
    <section className="doc-folha doc-a4">
      <div className="doc-topo">
        <img src="/marca/logo.png" alt="Transben" />
        {chip && <span className="doc-chip">{chip}</span>}
      </div>
      <div className="doc-destaque">
        <div className="doc-hero">
          <span className="doc-rotulo">{rotulo}</span>
          <h1>{titulo}</h1>
          <p>{subtitulo}</p>
        </div>
        {lado}
      </div>
      {children}
      <div className="doc-rodape">
        <span>
          {empresa &&
            [
              empresa.razaoSocial,
              `CNPJ ${formatarCnpj(empresa.cnpj)}`,
              empresa.cidade,
              empresa.uf,
            ].join(' · ')}
        </span>
        <span className="doc-chip">Página 1 de 1</span>
      </div>
    </section>
  );
}

function Cartao({ rotulo, valor }: { rotulo: string; valor: ReactNode }) {
  return (
    <div className="doc-cartao">
      <span>{rotulo}</span>
      <b>{valor || '—'}</b>
    </div>
  );
}

const somar = (
  notas: NotaDoDocumento[],
  campo: 'volumes' | 'pallets' | 'valorCentavos' | 'pesoBruto',
) => notas.reduce((s, n) => s + (n[campo] ?? 0), 0);

const quantasNotas = (n: number) => (n === 1 ? '1 nota' : `${n} notas`);

export function CargaTransferencia({ dados }: { dados: DadosDocumento<'carga-transferencia'> }) {
  const t = dados.transferencia;
  const c = dados.conferencia;
  return (
    <FolhaResumo
      chip={`emitido em ${formatarDataHora(dados.emitidoEm)} por ${dados.emitidoPor}`}
      rotulo="Documento de carga"
      titulo="Transferência"
      subtitulo={`${t.codigo} · ${t.fornecedor} · ${formatarCnpj(t.cnpjFornecedor)}`}
      lado={<CodigoBarras texto={t.codigo} larguraMm={42} alturaMm={14} />}
      empresa={dados.empresas.timbrado}
    >
      <div className="doc-cartoes">
        <Cartao rotulo="Agendamento" valor={formatarData(t.agendadaPara)} />
        <Cartao rotulo="Filial" valor={t.filial ?? 'Nenhuma'} />
        <Cartao rotulo="Motorista" valor={t.motorista} />
        <Cartao
          rotulo="Frota"
          valor={<span className="doc-sem-quebra">{formatarFrota(t.frota)}</span>}
        />
        <Cartao rotulo="Transportadora" valor={t.transportadora} />
        <Cartao
          rotulo="Frete"
          valor={
            t.freteCentavos != null
              ? `${t.tipoFrete} · ${formatarMoeda(t.freteCentavos)}`
              : t.tipoFrete
          }
        />
        <Cartao rotulo="Pallets" valor={t.pallets ?? ''} />
        <Cartao
          rotulo="Conferência"
          valor={
            !c
              ? 'Não conferida'
              : c.status !== 'concluida'
                ? 'Em andamento'
                : c.divergente
                  ? 'Com divergência'
                  : 'Sem divergência'
          }
        />
      </div>
      <table className="doc-tabela">
        <thead>
          <tr>
            <th>NFD</th>
            <th>Tipo</th>
            <th>NF origem</th>
            <th className="num">Volumes</th>
            <th className="num">Plts</th>
            <th className="num">Peso kg</th>
            <th className="num">Valor</th>
          </tr>
        </thead>
        <tbody>
          {t.notas.map((n) => (
            <tr key={n.id}>
              <td>{n.numero}</td>
              <td>{ROTULOS_TIPO_NOTA[n.tipo]}</td>
              <td>{n.nfOrigem?.toLocaleString('pt-BR') ?? '—'}</td>
              <td className="num">{n.volumes}</td>
              <td className="num">{n.pallets ?? '—'}</td>
              <td className="num">
                {n.pesoBruto.toLocaleString('pt-BR', {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}
              </td>
              <td className="num">{formatarMoeda(n.valorCentavos)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>{quantasNotas(t.notas.length)}</td>
            <td className="num">{somar(t.notas, 'volumes')}</td>
            <td className="num">{somar(t.notas, 'pallets')}</td>
            <td className="num">
              {somar(t.notas, 'pesoBruto').toLocaleString('pt-BR', {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}
            </td>
            <td className="num">{formatarMoeda(somar(t.notas, 'valorCentavos'))}</td>
          </tr>
        </tfoot>
      </table>
      {c?.divergente && (
        <p className="doc-aviso">
          <b>Divergência na conferência:</b> veja o resultado na transferência {t.codigo}.
        </p>
      )}
      {t.observacoes && <p className="doc-aviso">{t.observacoes}</p>}
      <div className="doc-assinaturas">
        <div>Expedição{dados.empresas.local ? ` · ${dados.empresas.local.cidade}` : ''}</div>
        <div>Motorista{t.motorista ? ` · ${t.motorista}` : ''}</div>
      </div>
    </FolhaResumo>
  );
}

export function CargaVenda({ dados }: { dados: DadosDocumento<'carga-venda'> }) {
  const v = dados.venda;
  const fornecedores = [...new Map(v.notas.map((n) => [n.fornecedorId, n])).values()];
  return (
    <FolhaResumo
      chip={`emitido em ${formatarDataHora(dados.emitidoEm)} por ${dados.emitidoPor}`}
      rotulo="Documento de carga"
      titulo="Venda"
      subtitulo={fornecedores
        .map((n) => `${n.fornecedor} · ${formatarCnpj(n.cnpjFornecedor)}`)
        .join(' / ')}
      empresa={dados.empresas.timbrado}
    >
      <div className="doc-cartoes">
        <Cartao rotulo="Data da venda" valor={formatarData(v.data)} />
        <Cartao rotulo="Documento" valor={`NF ${v.numeroDocumento}`} />
        <Cartao rotulo="Valor da venda" valor={formatarMoeda(v.valorCentavos)} />
        <Cartao rotulo="Motivo" valor={v.motivo} />
      </div>
      <table className="doc-tabela">
        <thead>
          <tr>
            <th>NFD</th>
            <th>Tipo</th>
            <th className="num">Volumes</th>
            <th className="num">Plts</th>
            <th className="num">Valor da nota</th>
          </tr>
        </thead>
        <tbody>
          {v.notas.map((n) => (
            <tr key={n.id}>
              <td>{n.numero}</td>
              <td>{ROTULOS_TIPO_NOTA[n.tipo]}</td>
              <td className="num">{n.volumes}</td>
              <td className="num">{n.pallets ?? '—'}</td>
              <td className="num">{formatarMoeda(n.valorCentavos)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={2}>{quantasNotas(v.notas.length)}</td>
            <td className="num">{somar(v.notas, 'volumes')}</td>
            <td className="num">{somar(v.notas, 'pallets')}</td>
            <td className="num">{formatarMoeda(somar(v.notas, 'valorCentavos'))}</td>
          </tr>
        </tfoot>
      </table>
      {v.observacoes && <p className="doc-aviso">{v.observacoes}</p>}
      <div className="doc-assinaturas">
        <div>Expedição{dados.empresas.local ? ` · ${dados.empresas.local.cidade}` : ''}</div>
        <div>Retirado por (nome e documento)</div>
      </div>
    </FolhaResumo>
  );
}

export function Protocolo({ dados }: { dados: DadosDocumento<'protocolo'> }) {
  const linhas = linhasProtocolo(dados.transferencias);
  return (
    <FolhaResumo
      chip={dados.transferencias.map((t) => t.codigo).join(' · ')}
      rotulo="Documento"
      titulo="Protocolo de notas entregues"
      subtitulo={localEData(dados.empresas.local?.cidade ?? '', dados.emitidoEm)}
      empresa={dados.empresas.timbrado}
    >
      <table className="doc-tabela">
        <thead>
          <tr>
            <th>Frota</th>
            <th>Motorista</th>
            <th>Cliente: NFDs</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={`${l.frota}|${l.motorista}`}>
              <td className="doc-sem-quebra">{l.frota || '—'}</td>
              <td>{l.motorista || '—'}</td>
              <td>
                {l.clientes.map((cliente) => (
                  <div key={cliente}>{cliente}</div>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="doc-assinaturas">
        <div>Local e data · ______________, ____/____/______</div>
        <div>Recebedor</div>
      </div>
    </FolhaResumo>
  );
}

export function RelacaoNotas({ dados }: { dados: DadosDocumento<'relacao-notas'> }) {
  const notas = dados.notas;
  return (
    <FolhaResumo
      rotulo="Documento"
      titulo="Relação de notas"
      subtitulo={`${quantasNotas(notas.length)} · gerada em ${formatarDataHora(dados.emitidoEm)} por ${dados.emitidoPor}`}
      empresa={dados.empresas.timbrado}
    >
      <table className="doc-tabela">
        <thead>
          <tr>
            <th>NFD</th>
            <th>Tipo</th>
            <th>Fornecedor</th>
            <th>Entrada</th>
            <th className="num">Dias</th>
            <th className="num">Vol.</th>
            <th className="num">Plts</th>
            <th className="num">Valor</th>
          </tr>
        </thead>
        <tbody>
          {notas.map((n) => (
            <tr key={n.id}>
              <td>{n.numero}</td>
              <td>{ROTULOS_TIPO_NOTA[n.tipo]}</td>
              <td>{n.fornecedor}</td>
              <td>{formatarDiaMes(n.entradaEm)}</td>
              <td className="num">{diasArmazenagem(n.entradaEm, n.saidaEm, dados.emitidoEm)}</td>
              <td className="num">{n.volumes}</td>
              <td className="num">{n.pallets ?? '—'}</td>
              <td className="num">{formatarMoeda(n.valorCentavos)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={5}>{quantasNotas(notas.length)}</td>
            <td className="num">{somar(notas, 'volumes')}</td>
            <td className="num">{somar(notas, 'pallets')}</td>
            <td className="num">{formatarMoeda(somar(notas, 'valorCentavos'))}</td>
          </tr>
        </tfoot>
      </table>
    </FolhaResumo>
  );
}

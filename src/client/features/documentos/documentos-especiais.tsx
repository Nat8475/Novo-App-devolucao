import { Fragment } from 'react';
import { ROTULOS_TIPO_NOTA } from '@/shared/alertas';
import { formatarCnpj } from '@/shared/cnpj';
import type { DocumentosConfig, FormatoEtiqueta } from '@/shared/documentos-config';
import {
  emPaginas,
  ETIQUETAS_POR_FOLHA_A4,
  formatarData,
  localEDataPorExtenso,
  marcaDaFicha,
  volumesDaNota,
} from '@/shared/documentos-regras';
import { CodigoBarras, CodigoQr } from './codigos';
import type { DadosDocumento, NotaDoDocumento } from './usar-documento';

/**
 * Comunicado de retorno (requisitos §12): igual ao modelo da Transben, com o papel timbrado de
 * fundo e o texto do Admin por cima. Vai com o motorista e volta assinado e carimbado.
 */
export function Comunicado({
  dados,
  timbradoUrl,
}: {
  dados: Pick<DadosDocumento<'comunicado'>, 'empresas' | 'comunicado' | 'emitidoEm'> & {
    transferencia: { fornecedor: string; nfds: number[] };
  };
  /** Endereço da imagem do timbrado (null = sem fundo). */
  timbradoUrl: string | null;
}) {
  const { comunicado: modelo, empresas } = dados;
  const carimbo = empresas.carimbo;
  return (
    <section className="doc-folha doc-a4 doc-comunicado">
      {timbradoUrl && <img className="doc-timbrado" src={timbradoUrl} alt="" />}
      <div
        className="doc-texto"
        style={{
          marginTop: `${modelo.inicioTextoMm - 14}mm`,
          marginLeft: `${modelo.margemLateralMm - 15}mm`,
          marginRight: `${modelo.margemLateralMm - 15}mm`,
        }}
      >
        <p>
          <b>{localEDataPorExtenso(empresas.local?.cidade ?? '', dados.emitidoEm)}</b>
        </p>
        <p style={{ marginTop: '10mm' }}>{dados.transferencia.fornecedor.toUpperCase()}</p>
        <p>
          <b>COMUNICADO DE RETORNO DE PRODUTOS</b>
        </p>
        <p style={{ whiteSpace: 'pre-line' }}>{modelo.textoAntes}</p>
        <p>
          <b>NFDs: {dados.transferencia.nfds.join(', ')}</b>
        </p>
        <p style={{ whiteSpace: 'pre-line' }}>{modelo.textoDepois}</p>
        <p style={{ marginTop: '6mm' }}>Atenciosamente</p>
        {carimbo && (
          <div className="doc-carimbo">
            <div>{carimbo.razaoSocial}</div>
            {carimbo.endereco && <div>{carimbo.endereco}</div>}
            <div>
              {carimbo.cidade} - {carimbo.uf}
            </div>
            {carimbo.telefone && <div>Telefone {carimbo.telefone}</div>}
            {carimbo.inscricaoEstadual && <div>Inscrição estadual {carimbo.inscricaoEstadual}</div>}
            <div>CNPJ {formatarCnpj(carimbo.cnpj)}</div>
          </div>
        )}
        <p style={{ marginTop: '12mm' }}>____________________, _____/______/______</p>
        <p>Local e Data</p>
        <p style={{ marginTop: '6mm' }}>_______________________________________________</p>
        <p>Nome, Assinatura e RG do Recebedor</p>
        {modelo.aviso && <p className="doc-recado">*{modelo.aviso}</p>}
      </div>
    </section>
  );
}

/** Ficha 002 – Depósito (A4 paisagem): uma por nota, marcando Devolução ou Venda; Sobra em branco. */
export function Ficha002({ nota }: { nota: NotaDoDocumento }) {
  const marca = marcaDaFicha(nota);
  const opcoes = [
    ['sobra', 'Sobra'],
    ['devolucao', 'Devolução'],
    ['venda', 'Venda'],
  ] as const;
  return (
    <section className="doc-folha doc-a4-paisagem">
      <div className="doc-ficha">
        <div className="doc-ficha-topo">
          <span>FICHA 002 – DEPÓSITO</span>
          <img src="/marca/logo.png" alt="Transben" />
        </div>
        <div className="doc-ficha-linha">
          <div style={{ flex: 2 }}>
            <small>Fornecedor</small>
            <strong>{nota.fornecedor.toUpperCase()}</strong>
          </div>
          <div style={{ flex: 1 }}>
            <small>Chegada no depósito</small>
            <strong>{formatarData(nota.entradaEm)}</strong>
          </div>
        </div>
        <div className="doc-ficha-linha">
          <div className="doc-ficha-marcas" style={{ flex: 1 }}>
            {opcoes.map(([valor, rotulo]) => (
              <span key={valor} className={marca === valor ? 'marcada' : undefined}>
                <span className="doc-caixa">{marca === valor ? '✕' : ''}</span>
                {rotulo.toUpperCase()}
              </span>
            ))}
          </div>
          <div style={{ fontSize: '8pt', fontFamily: 'Barlow, sans-serif', alignSelf: 'center' }}>
            {ROTULOS_TIPO_NOTA[nota.tipo]}
            {nota.nfOrigem ? ` · NF de origem ${nota.nfOrigem.toLocaleString('pt-BR')}` : ''}
          </div>
        </div>
        <div className="doc-ficha-numeros">
          <div>
            <small>{nota.documento === 'nf-venda' ? 'NF' : 'NFD'}</small>
            <strong>{nota.numero}</strong>
            <div style={{ marginTop: '3mm' }}>
              <CodigoBarras texto={String(nota.numero)} larguraMm={60} alturaMm={18} />
            </div>
          </div>
          <div>
            <small>Qnt. volumes</small>
            <strong>{nota.volumes}</strong>
          </div>
          <div>
            <small>Qnt. paletes</small>
            <strong>{nota.pallets ?? ''}</strong>
          </div>
        </div>
        <div className="doc-ficha-base">{marca === 'venda' ? 'VENDA' : 'DEVOLUÇÃO'}</div>
      </div>
    </section>
  );
}

type ConfigEtiquetas = DocumentosConfig['etiquetas'];

type Etiqueta =
  | { tipo: 'caixa'; nota: NotaDoDocumento; volume: number; total: number }
  | { tipo: 'nf'; nota: NotaDoDocumento };

export function ConteudoEtiqueta({
  etiqueta,
  config,
  larguraMm,
  alturaMm,
}: {
  etiqueta: Etiqueta;
  config: ConfigEtiquetas;
  larguraMm: number;
  alturaMm: number;
}) {
  const { nota } = etiqueta;
  const ver = config.conteudo;
  const util = larguraMm - 2 * config.margemMm;
  const baseFonte = Math.min(larguraMm / 100, alturaMm / 50);
  return (
    <div
      className="doc-etiqueta"
      style={{
        width: `${larguraMm}mm`,
        height: `${alturaMm}mm`,
        padding: `${config.margemMm + 1}mm`,
      }}
    >
      <div className="doc-etiqueta-topo" style={{ fontSize: `${12 * baseFonte}pt` }}>
        {ver.logo ? <img src="/marca/logo.png" alt="Transben" /> : <span>TRANSBEN</span>}
        <span>
          {etiqueta.tipo === 'caixa'
            ? ver.volume && `VOL. ${etiqueta.volume}/${etiqueta.total}`
            : nota.documento === 'nf-venda'
              ? 'NF'
              : 'NFD'}
        </span>
      </div>
      {etiqueta.tipo === 'caixa' ? (
        <>
          {ver.nfdGrande && (
            <div className="doc-etiqueta-nfd" style={{ fontSize: `${22 * baseFonte}pt` }}>
              {nota.documento === 'nf-venda' ? 'NF' : 'NFD'} {nota.numero}
            </div>
          )}
          {ver.fornecedor && (
            <b style={{ fontSize: `${8 * baseFonte}pt` }}>{nota.fornecedor.toUpperCase()}</b>
          )}
          <div style={{ fontSize: `${7 * baseFonte}pt` }}>
            {[
              ROTULOS_TIPO_NOTA[nota.tipo].toUpperCase(),
              `entrada ${formatarData(nota.entradaEm)}`,
              ver.filialDestino && nota.filialDestino,
            ]
              .filter(Boolean)
              .join(' · ')}
          </div>
          {ver.codigoBarras && (
            <div className="doc-etiqueta-barras">
              <CodigoBarras
                texto={String(nota.numero)}
                larguraMm={util * 0.6}
                alturaMm={alturaMm * 0.2}
                dpi={config.dpi}
              />
              <div>{nota.numero}</div>
            </div>
          )}
        </>
      ) : (
        <>
          <div style={{ display: 'flex', gap: '2mm', marginTop: '1.5mm' }}>
            {ver.qr && (
              <CodigoQr texto={nota.chave ?? String(nota.numero)} ladoMm={alturaMm * 0.5} />
            )}
            <div>
              {ver.nfdGrande && (
                <div className="doc-etiqueta-nfd" style={{ fontSize: `${18 * baseFonte}pt` }}>
                  {nota.numero}
                </div>
              )}
              {ver.fornecedor && (
                <b style={{ fontSize: `${8 * baseFonte}pt` }}>{nota.fornecedor.toUpperCase()}</b>
              )}
              <div style={{ fontSize: `${7 * baseFonte}pt` }}>
                {nota.nfOrigem && <div>NF de origem {nota.nfOrigem.toLocaleString('pt-BR')}</div>}
                <div>
                  {nota.volumes} volumes · {ROTULOS_TIPO_NOTA[nota.tipo].toLowerCase()}
                </div>
                {ver.filialDestino && nota.filialDestino && <div>{nota.filialDestino}</div>}
              </div>
            </div>
          </div>
          {nota.chave && (
            <div style={{ marginTop: 'auto', fontSize: `${5.5 * baseFonte}pt` }}>
              {nota.chave.replace(/(\d{4})(?=\d)/g, '$1 ')}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Etiquetas de caixa (uma por volume) ou da NF com QR (uma por nota). Zebra: uma por página do
 * tamanho da etiqueta; A4: 10 por folha, com linhas de corte.
 */
export function Etiquetas({
  dados,
  formato,
}: {
  dados: DadosDocumento<'etiquetas'>;
  formato: FormatoEtiqueta;
}) {
  const config = dados.etiquetas;
  const etiquetas = dados.notas.flatMap((nota): Etiqueta[] =>
    dados.modelo === 'caixa'
      ? volumesDaNota(nota.volumes).map((v) => ({ tipo: 'caixa' as const, nota, ...v }))
      : [{ tipo: 'nf' as const, nota }],
  );
  if (formato === 'zebra') {
    return (
      <>
        {etiquetas.map((etiqueta, i) => (
          <section key={i} className="doc-folha">
            <ConteudoEtiqueta
              etiqueta={etiqueta}
              config={config}
              larguraMm={config.larguraMm}
              alturaMm={config.alturaMm}
            />
          </section>
        ))}
      </>
    );
  }
  return (
    <>
      {emPaginas(etiquetas, ETIQUETAS_POR_FOLHA_A4).map((pagina, p) => (
        <section key={p} className="doc-folha doc-a4" style={{ padding: '10mm' }}>
          <div className="doc-folha-etiquetas" style={{ width: '190mm', height: '277mm' }}>
            {pagina.map((etiqueta, i) => (
              <Fragment key={i}>
                <ConteudoEtiqueta
                  etiqueta={etiqueta}
                  config={config}
                  larguraMm={95}
                  alturaMm={55.4}
                />
              </Fragment>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

import { Printer } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { TITULOS_DOCUMENTO, type Documento } from '@/shared/documentos';
import { ROTULOS_FORMATO_ETIQUETA, type FormatoEtiqueta } from '@/shared/documentos-config';
import { lerPedidoDocumento } from '@/shared/documentos-regras';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Selecao } from '@/client/components/ui/campo';
import { CargaTransferencia, CargaVenda, Protocolo, RelacaoNotas } from './documentos-a4';
import { Comunicado, Etiquetas, Ficha002 } from './documentos-especiais';
import { useDocumento, type DadosDocumento } from './usar-documento';
import './imprimir.css';

/** Tamanho da folha de cada documento (CSS `@page`). */
function tamanhoDaFolha(
  documento: Documento,
  etiqueta?: { formato: FormatoEtiqueta; larguraMm: number; alturaMm: number },
) {
  if (documento === 'ficha-002') return 'A4 landscape';
  if (documento === 'etiquetas' && etiqueta?.formato === 'zebra') {
    return `${etiqueta.larguraMm}mm ${etiqueta.alturaMm}mm`;
  }
  return 'A4 portrait';
}

/**
 * Documentos impressos gerados no navegador (requisitos §12; rodada 4, 4-documentos-impressos.html):
 * abre fora do menu, no tamanho da folha, e chama a impressão do navegador ("Salvar como PDF").
 */
export function PaginaImprimir() {
  const { documento = '' } = useParams();
  const [parametros] = useSearchParams();
  const pedido = lerPedidoDocumento(documento, parametros);
  if (!pedido) {
    return (
      <div className="mx-auto max-w-140 p-6">
        <Aviso tom="alerta">
          Endereço do documento incompleto. Volte à tela e abra o documento de novo.
        </Aviso>
      </div>
    );
  }
  return <Documento documento={pedido.documento} parametros={parametros} />;
}

function Documento({
  documento,
  parametros,
}: {
  documento: Documento;
  parametros: URLSearchParams;
}) {
  const consulta = useDocumento(documento, parametros);
  const [formato, setFormato] = useState<FormatoEtiqueta | null>(null);
  const dados = consulta.data;
  const etiquetas =
    documento === 'etiquetas' && dados
      ? (dados as DadosDocumento<'etiquetas'>).etiquetas
      : undefined;
  const formatoEtiqueta = formato ?? etiquetas?.formato ?? 'zebra';

  useEffect(() => {
    document.title = `${TITULOS_DOCUMENTO[documento]} · RMS Transben`;
  }, [documento]);

  const folha = tamanhoDaFolha(documento, etiquetas && { ...etiquetas, formato: formatoEtiqueta });

  let conteudo: ReactNode = null;
  if (dados) {
    switch (documento) {
      case 'comunicado': {
        const d = dados as DadosDocumento<'comunicado'>;
        const chave = d.comunicado.timbrado;
        conteudo = (
          <Comunicado
            dados={d}
            timbradoUrl={chave ? `/api/documentos/timbrado?v=${encodeURIComponent(chave)}` : null}
          />
        );
        break;
      }
      case 'carga-transferencia':
        conteudo = <CargaTransferencia dados={dados as DadosDocumento<'carga-transferencia'>} />;
        break;
      case 'carga-venda':
        conteudo = <CargaVenda dados={dados as DadosDocumento<'carga-venda'>} />;
        break;
      case 'protocolo':
        conteudo = <Protocolo dados={dados as DadosDocumento<'protocolo'>} />;
        break;
      case 'ficha-002':
        conteudo = (dados as DadosDocumento<'ficha-002'>).notas.map((nota) => (
          <Ficha002 key={nota.id} nota={nota} />
        ));
        break;
      case 'relacao-notas':
        conteudo = <RelacaoNotas dados={dados as DadosDocumento<'relacao-notas'>} />;
        break;
      case 'etiquetas':
        conteudo = (
          <Etiquetas dados={dados as DadosDocumento<'etiquetas'>} formato={formatoEtiqueta} />
        );
        break;
    }
  }

  return (
    <div className="doc-raiz-fundo min-h-dvh bg-surface2 pb-8">
      <style>{`@page { size: ${folha}; margin: 0; }`}</style>
      <header className="doc-sem-impressao sticky top-0 z-10 mb-6 flex flex-wrap items-center gap-3 border-b border-line bg-surface px-5 py-3">
        <Printer aria-hidden className="size-5 text-ink2" />
        <h1 className="font-semibold text-ink">{TITULOS_DOCUMENTO[documento]}</h1>
        <span className="text-[0.84rem] text-ink3">
          No Imprimir, escolha a impressora ou "Salvar como PDF".
        </span>
        <span className="flex-1" />
        {etiquetas && (
          <label className="flex items-center gap-2 text-[0.84rem] text-ink2">
            Formato
            <Selecao
              aria-label="Formato das etiquetas"
              className="w-auto"
              value={formatoEtiqueta}
              onChange={(e) => setFormato(e.target.value as FormatoEtiqueta)}
            >
              {(['zebra', 'a4'] as const).map((f) => (
                <option key={f} value={f}>
                  {ROTULOS_FORMATO_ETIQUETA[f]}
                </option>
              ))}
            </Selecao>
          </label>
        )}
        <Button onClick={() => window.print()} disabled={!dados}>
          <Printer aria-hidden />
          Imprimir
        </Button>
      </header>
      {consulta.isPending && (
        <p className="doc-sem-impressao p-6 text-center text-ink2">Montando o documento…</p>
      )}
      {consulta.isError && (
        <div className="doc-sem-impressao mx-auto max-w-140 px-6">
          <Aviso tom="alerta">{consulta.error.message}</Aviso>
        </div>
      )}
      <main className="doc-raiz">{conteudo}</main>
    </div>
  );
}

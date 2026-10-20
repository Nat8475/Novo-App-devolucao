import { FileDown, ImageUp, Printer } from 'lucide-react';
import { useState } from 'react';
import { configuracoesSchema, type Configuracao } from '@/shared/configuracoes';
import {
  CONTEUDOS_ETIQUETA,
  conferirTimbrado,
  FORMATOS_ETIQUETA,
  RESOLUCOES_ZEBRA,
  ROTULOS_CONTEUDO_ETIQUETA,
  ROTULOS_FORMATO_ETIQUETA,
} from '@/shared/documentos-config';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import {
  Comunicado,
  ConteudoEtiqueta,
  Etiquetas,
} from '@/client/features/documentos/documentos-especiais';
import { notaDeExemplo, tamanhoDaFolha } from '@/client/features/documentos/folha-impressao';
import { ImpressaoTeste } from '@/client/features/documentos/impressao-teste';
import '@/client/features/documentos/imprimir.css';
import { api, lerResposta } from '@/client/lib/api';
import { CartaoVisualRelatorios } from './cartao-visual-relatorios';
import {
  useConfiguracao,
  useEmpresasEmissoras,
  useSalvarConfiguracao,
  useUsoEmpresas,
} from './usar-admin';

type Config = Configuracao<'documentos'>;

const classeCartao = 'mt-5 rounded-l border-(length:--border_w) border-line bg-surface p-5';

/**
 * Visual dos documentos (requisitos §12 e §17; rodada 7): papel timbrado e texto do comunicado,
 * e as etiquetas (Zebra ou A4, tamanho, resolução e conteúdo).
 */
export function PaginaDocumentos() {
  const config = useConfiguracao('documentos');
  const salvar = useSalvarConfiguracao('documentos');
  const uso = useUsoEmpresas();
  const empresas = useEmpresasEmissoras();
  const [rascunho, setRascunho] = useState<Config | null>(null);
  const [previaLocal, setPreviaLocal] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [agora] = useState(() => Date.now());
  const [teste, setTeste] = useState<'comunicado' | 'etiquetas' | null>(null);

  if (config.error) {
    return (
      <p role="alert" className="text-[0.9rem] font-medium text-err">
        {config.error.message}
      </p>
    );
  }
  if (!config.data) return <div className="h-80 animate-pulse rounded-l bg-surface" />;

  const valores = rascunho ?? config.data;
  const validado = configuracoesSchema.documentos.safeParse(valores);
  const erro = validado.error?.issues[0]?.message;
  const com = valores.comunicado;
  const et = valores.etiquetas;

  const mudarComunicado = (m: Partial<Config['comunicado']>) =>
    setRascunho({ ...valores, comunicado: { ...com, ...m } });
  const mudarEtiquetas = (m: Partial<Config['etiquetas']>) =>
    setRascunho({ ...valores, etiquetas: { ...et, ...m } });

  async function enviarTimbrado(arquivo: File) {
    setErroEnvio(null);
    const problema = conferirTimbrado(arquivo);
    if (problema) return setErroEnvio(problema);
    setEnviando(true);
    try {
      const { chave } = await lerResposta(
        await api.documentos.timbrado.$post({ form: { arquivo } }),
      );
      setPreviaLocal(URL.createObjectURL(arquivo));
      mudarComunicado({ timbrado: chave });
    } catch (e) {
      setErroEnvio((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  const acharEmpresa = (id: number | null | undefined) => {
    const e = empresas.data?.find((x) => x.id === id);
    return e
      ? {
          razaoSocial: e.razaoSocial,
          cnpj: e.cnpj,
          inscricaoEstadual: e.inscricaoEstadual,
          endereco: e.endereco,
          cidade: e.cidade,
          uf: e.uf,
          telefone: e.telefone,
          email: e.email,
        }
      : null;
  };
  const usoComunicado = uso.data?.comunicado;
  const timbradoUrl = com.timbrado
    ? (previaLocal ?? `/api/documentos/timbrado?v=${encodeURIComponent(com.timbrado)}`)
    : null;

  const numero = (texto: string) => (texto === '' ? Number.NaN : Number(texto));

  const comunicado = (
    <Comunicado
      dados={{
        emitidoEm: agora,
        comunicado: {
          ...com,
          margemLateralMm: com.margemLateralMm || 25,
          inicioTextoMm: com.inicioTextoMm || 50,
        },
        empresas: {
          timbrado: acharEmpresa(usoComunicado?.timbrado),
          carimbo: acharEmpresa(usoComunicado?.carimbo),
          local: acharEmpresa(usoComunicado?.local),
        },
        transferencia: { fornecedor: 'Fiação Itajaí S.A.', nfds: [3191402, 3202880] },
      }}
      timbradoUrl={timbradoUrl}
    />
  );
  // Tamanhos inválidos (campo vazio) não desenham a etiqueta.
  const etiquetaValida = configuracoesSchema.documentos.shape.etiquetas.safeParse(et).success;

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="t-h2 text-title">Visual dos documentos</h2>
          <p className="mt-1 text-[0.92rem] text-ink2">
            Papel timbrado e texto do comunicado de retorno, as etiquetas de caixa e da NF e o PDF
            dos relatórios.
          </p>
        </div>
        <div className="flex gap-2">
          {rascunho && (
            <Button
              variant="ghost"
              onClick={() => {
                setRascunho(null);
                setPreviaLocal(null);
              }}
            >
              Desfazer
            </Button>
          )}
          <Button
            disabled={!rascunho || !validado.success || salvar.isPending}
            onClick={() =>
              validado.success &&
              salvar.mutate(validado.data, { onSuccess: () => setRascunho(null) })
            }
          >
            {salvar.isPending ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      </div>
      {(erro || salvar.error) && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {erro ?? salvar.error?.message}
        </p>
      )}

      <div className={classeCartao}>
        <h3 className="t-h3 text-title">Comunicado de retorno de produtos</h3>
        <p className="mt-1 text-[0.86rem] text-ink3">
          Modelo da Transben: o papel timbrado vai de fundo e o texto por cima. Carimbo e local e
          data vêm de Empresas emissoras.
        </p>
        <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_auto]">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="secondary" asChild disabled={enviando}>
                <label className="cursor-pointer">
                  <ImageUp aria-hidden />
                  {enviando
                    ? 'Enviando…'
                    : com.timbrado
                      ? 'Trocar papel timbrado'
                      : 'Enviar papel timbrado'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    aria-label="Papel timbrado"
                    onChange={(e) => {
                      const arquivo = e.target.files?.[0];
                      e.target.value = '';
                      if (arquivo) void enviarTimbrado(arquivo);
                    }}
                  />
                </label>
              </Button>
              {com.timbrado && (
                <Button variant="ghost" onClick={() => mudarComunicado({ timbrado: null })}>
                  Tirar o papel timbrado
                </Button>
              )}
              <span className="text-[0.8rem] text-ink3">
                PNG, JPG ou WebP em A4 (210 × 297 mm), até 5 MB.
              </span>
            </div>
            {erroEnvio && (
              <p role="alert" className="text-[0.85rem] font-medium text-err">
                {erroEnvio}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Campo id="margem-lateral" rotulo="Margens laterais (mm)">
                <Entrada
                  id="margem-lateral"
                  type="number"
                  value={Number.isNaN(com.margemLateralMm) ? '' : com.margemLateralMm}
                  onChange={(e) => mudarComunicado({ margemLateralMm: numero(e.target.value) })}
                />
              </Campo>
              <Campo id="inicio-texto" rotulo="Início do texto, do topo (mm)">
                <Entrada
                  id="inicio-texto"
                  type="number"
                  value={Number.isNaN(com.inicioTextoMm) ? '' : com.inicioTextoMm}
                  onChange={(e) => mudarComunicado({ inicioTextoMm: numero(e.target.value) })}
                />
              </Campo>
            </div>
            <Campo id="texto-antes" rotulo="Texto antes das NFDs">
              <textarea
                id="texto-antes"
                rows={3}
                className="w-full rounded-m border-(length:--border_w) border-line bg-surface p-3 text-ink"
                value={com.textoAntes}
                onChange={(e) => mudarComunicado({ textoAntes: e.target.value })}
              />
            </Campo>
            <Campo id="texto-depois" rotulo="Texto depois das NFDs">
              <textarea
                id="texto-depois"
                rows={4}
                className="w-full rounded-m border-(length:--border_w) border-line bg-surface p-3 text-ink"
                value={com.textoDepois}
                onChange={(e) => mudarComunicado({ textoDepois: e.target.value })}
              />
            </Campo>
            <Campo
              id="recado"
              rotulo="Recado ao motorista"
              dica="Sai em vermelho no fim. Vazio = sem recado."
            >
              <Entrada
                id="recado"
                value={com.aviso}
                onChange={(e) => mudarComunicado({ aviso: e.target.value })}
              />
            </Campo>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setTeste('comunicado')}>
                <FileDown aria-hidden />
                Gerar PDF de teste
              </Button>
              <Button
                variant="ghost"
                onClick={() =>
                  mudarComunicado({
                    ...configuracoesSchema.documentos.parse({}).comunicado,
                    timbrado: com.timbrado,
                  })
                }
              >
                Voltar ao texto aprovado
              </Button>
            </div>
          </div>
          <div
            aria-label="Prévia do comunicado"
            className="doc-raiz h-[297mm] w-[210mm] origin-top-left scale-[0.42] overflow-hidden lg:-mr-[121mm] lg:-mb-[172mm]"
          >
            {comunicado}
          </div>
        </div>
      </div>

      <div className={classeCartao}>
        <h3 className="t-h3 text-title">Etiquetas de caixa e da NF</h3>
        <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_auto]">
          <div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo
                id="formato"
                rotulo="Formato padrão"
                dica="Dá para trocar na hora de imprimir (ex.: a Zebra está sem rolo)."
              >
                <Selecao
                  id="formato"
                  value={et.formato}
                  onChange={(e) =>
                    mudarEtiquetas({ formato: e.target.value as Config['etiquetas']['formato'] })
                  }
                >
                  {FORMATOS_ETIQUETA.map((f) => (
                    <option key={f} value={f}>
                      {f === 'zebra'
                        ? `${ROTULOS_FORMATO_ETIQUETA[f]} · uma por página`
                        : `${ROTULOS_FORMATO_ETIQUETA[f]} · 10 por folha`}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo id="dpi" rotulo="Resolução da Zebra">
                <Selecao
                  id="dpi"
                  value={et.dpi}
                  onChange={(e) => mudarEtiquetas({ dpi: Number(e.target.value) as 203 | 300 })}
                >
                  {RESOLUCOES_ZEBRA.map((d) => (
                    <option key={d} value={d}>
                      {d} dpi
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo id="largura" rotulo="Largura do rolo (mm)">
                <Entrada
                  id="largura"
                  type="number"
                  value={Number.isNaN(et.larguraMm) ? '' : et.larguraMm}
                  onChange={(e) => mudarEtiquetas({ larguraMm: numero(e.target.value) })}
                />
              </Campo>
              <Campo id="altura" rotulo="Altura da etiqueta (mm)">
                <Entrada
                  id="altura"
                  type="number"
                  value={Number.isNaN(et.alturaMm) ? '' : et.alturaMm}
                  onChange={(e) => mudarEtiquetas({ alturaMm: numero(e.target.value) })}
                />
              </Campo>
              <Campo id="margem" rotulo="Margem de segurança (mm)">
                <Entrada
                  id="margem"
                  type="number"
                  value={Number.isNaN(et.margemMm) ? '' : et.margemMm}
                  onChange={(e) => mudarEtiquetas({ margemMm: numero(e.target.value) })}
                />
              </Campo>
            </div>
            <p className="mt-5 text-[0.84rem] font-semibold text-ink2">O que vai na etiqueta</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {CONTEUDOS_ETIQUETA.map((c) => (
                <label key={c} className="flex items-center gap-3 text-[0.9rem] text-ink">
                  <Interruptor
                    checked={et.conteudo[c]}
                    onCheckedChange={(v) =>
                      mudarEtiquetas({ conteudo: { ...et.conteudo, [c]: v } })
                    }
                  />
                  {ROTULOS_CONTEUDO_ETIQUETA[c]}
                </label>
              ))}
            </div>
            <p className="mt-4 flex items-center gap-2 text-[0.84rem] text-ink3">
              <Printer aria-hidden className="size-4" />A Zebra imprime só em preto. Barras e QR
              saem no tamanho exato dos pontos da impressora.
            </p>
            <Button
              variant="secondary"
              className="mt-4"
              disabled={!etiquetaValida}
              onClick={() => setTeste('etiquetas')}
            >
              <Printer aria-hidden />
              Imprimir etiqueta de teste
            </Button>
          </div>
          <div aria-label="Prévia da etiqueta">
            <p className="t-label text-ink3">
              Prévia · {et.larguraMm} × {et.alturaMm} mm
            </p>
            {etiquetaValida ? (
              <div className="doc-raiz mt-2 w-fit border-(length:--border_w) border-line">
                <ConteudoEtiqueta
                  etiqueta={{ tipo: 'caixa', nota: notaDeExemplo(12, agora), volume: 3, total: 12 }}
                  config={et}
                  larguraMm={et.larguraMm}
                  alturaMm={et.alturaMm}
                />
              </div>
            ) : (
              <p className="mt-2 text-[0.84rem] text-ink3">Preencha o tamanho para ver a prévia.</p>
            )}
            <p className="mt-2 max-w-60 text-[0.8rem] text-ink3">
              Tamanho real ao imprimir. A prévia segue o tamanho e o conteúdo escolhidos.
            </p>
          </div>
        </div>
      </div>

      <CartaoVisualRelatorios />

      {teste === 'comunicado' && (
        <ImpressaoTeste folha={tamanhoDaFolha('comunicado')} aoTerminar={() => setTeste(null)}>
          {comunicado}
        </ImpressaoTeste>
      )}
      {teste === 'etiquetas' && (
        <ImpressaoTeste folha={tamanhoDaFolha('etiquetas', et)} aoTerminar={() => setTeste(null)}>
          <Etiquetas
            dados={{
              emitidoEm: agora,
              emitidoPor: '',
              modelo: 'caixa',
              etiquetas: et,
              // Zebra: uma etiqueta; A4: a folha inteira (10).
              notas: [notaDeExemplo(et.formato === 'zebra' ? 1 : 10, agora)],
            }}
            formato={et.formato}
          />
        </ImpressaoTeste>
      )}
    </section>
  );
}

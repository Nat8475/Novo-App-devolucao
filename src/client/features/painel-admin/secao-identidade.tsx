import { ImageUp } from 'lucide-react';
import { useState } from 'react';
import { formatarData, formatarPeso } from '@/shared/formatacao';
import {
  conferirImagemIdentidade,
  FORMATOS_DATA,
  identidadeSchema,
  TIPOS_IMAGEM_IDENTIDADE,
  type Identidade,
  type ImagemIdentidade,
} from '@/shared/identidade';
import { CarregandoFormulario } from '@/client/components/carregando';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { api, lerResposta } from '@/client/lib/api';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

const classeCartao = 'mt-5 rounded-l border-(length:--border_w) border-line bg-surface p-4.5';

/** Imagem padrão quando o Admin não enviou nenhuma. */
const PADRAO: Record<ImagemIdentidade, string | null> = {
  logo: '/marca/logo.png',
  icone: '/icones/favicon-48.png',
  imagemLogin: null,
};

const TEXTOS: Record<ImagemIdentidade, { titulo: string; dica: string }> = {
  logo: { titulo: 'logo', dica: 'SVG ou PNG transparente, até 1 MB.' },
  icone: { titulo: 'ícone da aba', dica: 'PNG ou SVG quadrado, até 256 KB.' },
  imagemLogin: {
    titulo: 'imagem da tela de login',
    dica: 'Fundo do painel azul do login. PNG, JPG ou WebP, até 5 MB.',
  },
};

/** Endereço da imagem gravada (o mesmo que `/api/sistema/publico` devolve). */
function urlGravada(caminho: string | null, tipo: ImagemIdentidade) {
  if (!caminho) return PADRAO[tipo];
  const versao = caminho.slice(caminho.lastIndexOf('/') + 1, caminho.lastIndexOf('.'));
  return `/api/sistema/publico/imagem/${tipo}?v=${versao}`;
}

/**
 * Identidade do sistema e formato de dados (requisitos §17; rodada 3c, "Identidade e padrões"):
 * logo, nome, ícone da aba e imagem do login; casas decimais do peso e formato de data.
 */
export function SecaoIdentidade() {
  const { data: salvo, error } = useConfiguracao('identidade');
  const salvar = useSalvarConfiguracao('identidade');
  const [rascunho, setRascunho] = useState<Identidade | null>(null);
  const [previas, setPrevias] = useState<Partial<Record<ImagemIdentidade, string>>>({});
  const [enviando, setEnviando] = useState<ImagemIdentidade | null>(null);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);

  if (error) {
    return (
      <p role="alert" className="mt-5 text-[0.9rem] font-medium text-err">
        {error.message}
      </p>
    );
  }
  if (!salvo) {
    return <CarregandoFormulario rotulo="Carregando a identidade…" campos={3} className="mt-5" />;
  }

  const v = rascunho ?? salvo;
  const validado = identidadeSchema.safeParse(v);
  const erro = validado.error?.issues[0]?.message;
  const mudar = (parte: Partial<Identidade>) => setRascunho({ ...v, ...parte });

  async function enviar(tipo: ImagemIdentidade, arquivo: File) {
    setErroEnvio(null);
    const problema = conferirImagemIdentidade(tipo, arquivo);
    if (problema) return setErroEnvio(problema);
    setEnviando(tipo);
    try {
      const { chave } = await lerResposta(
        await api.sistema.imagens[':tipo'].$post({ param: { tipo }, form: { arquivo } }),
      );
      setPrevias((p) => ({ ...p, [tipo]: URL.createObjectURL(arquivo) }));
      mudar({ [tipo]: chave });
    } catch (e) {
      setErroEnvio((e as Error).message);
    } finally {
      setEnviando(null);
    }
  }

  function gravar() {
    if (!validado.success) return;
    salvar.mutate(validado.data, {
      onSuccess: () => {
        setRascunho(null);
        setPrevias({});
      },
    });
  }

  const previa = (tipo: ImagemIdentidade) =>
    v[tipo] === salvo[tipo] ? urlGravada(v[tipo], tipo) : (previas[tipo] ?? null);

  const botoes = (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <Button disabled={!rascunho || !validado.success || salvar.isPending} onClick={gravar}>
        {salvar.isPending ? 'Salvando…' : 'Salvar identidade'}
      </Button>
      {rascunho && (
        <Button
          variant="ghost"
          onClick={() => {
            setRascunho(null);
            setPrevias({});
          }}
        >
          Desfazer
        </Button>
      )}
      {(erro || salvar.error) && (
        <p role="alert" className="text-[0.88rem] font-medium text-err">
          {erro ?? salvar.error?.message}
        </p>
      )}
    </div>
  );

  const exemplo = new Date(2026, 9, 7, 12, 0);
  return (
    <>
      <section className={classeCartao}>
        <h3 className="t-h3 text-title">Identidade</h3>
        <div className="mt-3 grid gap-5 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <EnvioImagem
              tipo="logo"
              previa={previa('logo')}
              enviando={enviando === 'logo'}
              personalizada={!!v.logo}
              aoEnviar={(a) => void enviar('logo', a)}
              aoTirar={() => mudar({ logo: null })}
            />
            <Campo
              id="identidade-nome"
              rotulo="Nome do sistema"
              dica="Aparece no título da aba, na tela de entrar e na de manutenção."
            >
              <Entrada
                id="identidade-nome"
                value={v.nome}
                maxLength={60}
                onChange={(e) => mudar({ nome: e.target.value })}
              />
            </Campo>
          </div>
          <div className="flex flex-col gap-4">
            <EnvioImagem
              tipo="icone"
              previa={previa('icone')}
              enviando={enviando === 'icone'}
              personalizada={!!v.icone}
              aoEnviar={(a) => void enviar('icone', a)}
              aoTirar={() => mudar({ icone: null })}
            />
            <EnvioImagem
              tipo="imagemLogin"
              previa={previa('imagemLogin')}
              enviando={enviando === 'imagemLogin'}
              personalizada={!!v.imagemLogin}
              aoEnviar={(a) => void enviar('imagemLogin', a)}
              aoTirar={() => mudar({ imagemLogin: null })}
            />
          </div>
        </div>
        {erroEnvio && (
          <p role="alert" className="mt-3 text-[0.85rem] font-medium text-err">
            {erroEnvio}
          </p>
        )}
        {botoes}
      </section>

      <section className={classeCartao}>
        <h3 className="t-h3 text-title">Formato de dados</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:max-w-170">
          <Campo
            id="formato-casas-peso"
            rotulo="Casas decimais de peso"
            dica={`Ex.: ${formatarPeso(234.5, v.formato.casasPeso)}`}
          >
            <Selecao
              id="formato-casas-peso"
              value={v.formato.casasPeso}
              onChange={(e) =>
                mudar({ formato: { ...v.formato, casasPeso: Number(e.target.value) } })
              }
            >
              {[0, 1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Selecao>
          </Campo>
          <Campo
            id="formato-data"
            rotulo="Formato de data"
            dica={`Ex.: ${formatarData(exemplo, { formato: v.formato.formatoData })}`}
          >
            <Selecao
              id="formato-data"
              value={v.formato.formatoData}
              onChange={(e) =>
                mudar({
                  formato: {
                    ...v.formato,
                    formatoData: e.target.value as Identidade['formato']['formatoData'],
                  },
                })
              }
            >
              {FORMATOS_DATA.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </Selecao>
          </Campo>
        </div>
        <p className="mt-3 text-[0.84rem] text-ink3">
          Vale para os pesos e as datas completas das telas, dos documentos e dos e-mails.
        </p>
        {botoes}
      </section>
    </>
  );
}

function EnvioImagem({
  tipo,
  previa,
  enviando,
  personalizada,
  aoEnviar,
  aoTirar,
}: {
  tipo: ImagemIdentidade;
  previa: string | null;
  enviando: boolean;
  personalizada: boolean;
  aoEnviar: (arquivo: File) => void;
  aoTirar: () => void;
}) {
  const { titulo, dica } = TEXTOS[tipo];
  const tamanho = tipo === 'icone' ? 'size-12' : tipo === 'logo' ? 'h-15 min-w-30' : 'h-20 w-34';
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[0.84rem] font-semibold text-ink2 first-letter:uppercase">
        {titulo}
      </span>
      <div className="flex flex-wrap items-center gap-4">
        <div
          className={`grid shrink-0 place-items-center overflow-hidden rounded-l border border-dashed border-line ${tipo === 'imagemLogin' ? 'bg-navy' : 'bg-white'} ${tamanho} ${tipo === 'logo' ? 'px-4 py-3' : ''}`}
        >
          {previa ? (
            <img
              src={previa}
              alt={`Prévia do ${titulo}`}
              className={
                tipo === 'imagemLogin' ? 'size-full object-cover' : 'max-h-full max-w-full'
              }
            />
          ) : (
            <span className="px-2 text-center text-[0.75rem] text-sidemut">Sem imagem</span>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" asChild disabled={enviando}>
              <label className="cursor-pointer">
                <ImageUp aria-hidden />
                {enviando ? 'Enviando…' : `Trocar ${titulo}`}
                <input
                  type="file"
                  accept={Object.keys(TIPOS_IMAGEM_IDENTIDADE[tipo]).join(',')}
                  className="sr-only"
                  aria-label={`Enviar ${titulo}`}
                  onChange={(e) => {
                    const arquivo = e.target.files?.[0];
                    e.target.value = '';
                    if (arquivo) aoEnviar(arquivo);
                  }}
                />
              </label>
            </Button>
            {personalizada && (
              <Button variant="ghost" size="sm" onClick={aoTirar}>
                {tipo === 'imagemLogin' ? 'Tirar' : 'Voltar ao padrão'}
              </Button>
            )}
          </div>
          <span className="text-[0.8rem] text-ink3">{dica}</span>
        </div>
      </div>
    </div>
  );
}

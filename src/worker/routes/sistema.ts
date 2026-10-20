import { Hono } from 'hono';
import { validator } from 'hono/validator';
import {
  avisoVisivel,
  idAviso,
  situacaoManutencao,
  type AvisoGeral,
  type LocalAviso,
} from '@/shared/aviso-geral';
import {
  conferirImagemIdentidade,
  IMAGENS_IDENTIDADE,
  PASTA_IDENTIDADE,
  TIPOS_IMAGEM_IDENTIDADE,
  type Identidade,
  type ImagemIdentidade,
} from '@/shared/identidade';
import { criarDb } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { exigirPermissao } from '../middleware/sessao';
import { lerConfigSistema } from '../middleware/sistema';
import type { AppEnv } from '../tipos';

function ehImagem(valor: string): valor is ImagemIdentidade {
  return (IMAGENS_IDENTIDADE as readonly string[]).includes(valor);
}

/** Endereço público da imagem; o `v` muda quando o Admin troca a imagem (cache do navegador). */
function urlImagem(identidade: Identidade, tipo: ImagemIdentidade): string | null {
  const caminho = identidade[tipo];
  if (!caminho) return null;
  const versao = caminho.slice(caminho.lastIndexOf('/') + 1, caminho.lastIndexOf('.'));
  return `/api/sistema/publico/imagem/${tipo}?v=${versao}`;
}

function aviso(config: AvisoGeral, local: LocalAviso, agora: number) {
  const a = config.aviso;
  if (!avisoVisivel(a, local, agora)) return null;
  return { id: idAviso(a), texto: a.texto, tipo: a.tipo, podeFechar: a.podeFechar };
}

/** O que a tela de entrar e a de manutenção podem ver sem login. */
function dadosPublicos(identidade: Identidade, avisoGeral: AvisoGeral, agora: number) {
  const { manutencao } = avisoGeral;
  return {
    identidade: {
      nome: identidade.nome,
      logo: urlImagem(identidade, 'logo'),
      icone: urlImagem(identidade, 'icone'),
      imagemLogin: urlImagem(identidade, 'imagemLogin'),
    },
    formato: identidade.formato,
    avisoLogin: aviso(avisoGeral, 'login', agora),
    manutencao: {
      situacao: situacaoManutencao(manutencao, agora),
      agendada: manutencao.agendada,
      inicio: manutencao.inicio,
      fim: manutencao.fim,
    },
  };
}

/**
 * Identidade, formato de dados, aviso geral, manutenção e organização do menu para as telas
 * (requisitos §17). `/publico` é aberto sem login (tela de entrar e "Sistema em manutenção");
 * o resto exige login. A gravação é pelo `PUT /api/configuracoes/:chave` (Painel Admin).
 */
export const rotasSistema = new Hono<AppEnv>()
  .get('/publico', async (c) => {
    const { identidade, avisoGeral } = await lerConfigSistema(criarDb(c.env.DB));
    return c.json(dadosPublicos(identidade, avisoGeral, Date.now()));
  })

  /** Logo, ícone da aba e imagem do login (públicos: aparecem na tela de entrar). */
  .get('/publico/imagem/:tipo', async (c) => {
    const tipo = c.req.param('tipo');
    if (!ehImagem(tipo)) return c.json({ erro: 'Imagem não encontrada.' }, 404);
    const caminho = (await lerConfiguracao(criarDb(c.env.DB), 'identidade'))[tipo];
    const objeto = caminho ? await c.env.ARQUIVOS.get(caminho) : null;
    if (!objeto) return c.json({ erro: 'Imagem não cadastrada.' }, 404);
    const tipoConteudo = objeto.httpMetadata?.contentType ?? 'application/octet-stream';
    const cabecalhos: Record<string, string> = {
      'content-type': tipoConteudo,
      'cache-control': 'public, max-age=86400',
    };
    // SVG aberto direto no navegador não roda script nem carrega nada de fora.
    if (tipoConteudo === 'image/svg+xml') {
      cabecalhos['content-security-policy'] =
        "default-src 'none'; style-src 'unsafe-inline'; sandbox";
    }
    return new Response(objeto.body, { headers: cabecalhos });
  })

  .get('/', async (c) => {
    const db = criarDb(c.env.DB);
    const { identidade, avisoGeral } = await lerConfigSistema(db);
    const agora = Date.now();
    return c.json({
      ...dadosPublicos(identidade, avisoGeral, agora),
      avisoTopo: aviso(avisoGeral, 'topo', agora),
      organizacaoMenu: await lerConfiguracao(db, 'organizacaoMenu'),
      /** Quem tem o Painel Admin continua usando o sistema durante a manutenção. */
      usaNaManutencao: c.get('usuario')!.permissoes.includes('painelAdmin'),
    });
  })

  /**
   * Envia uma imagem da identidade (Painel Admin › Identidade e padrões). Devolve o caminho
   * para gravar na configuração `identidade` ao salvar; a anterior sai ao salvar.
   */
  .post(
    '/imagens/:tipo',
    exigirPermissao('painelAdmin'),
    validator('form', (valor) => valor as { arquivo: File }),
    async (c) => {
      const tipo = c.req.param('tipo');
      if (!ehImagem(tipo)) return c.json({ erro: 'Imagem não encontrada.' }, 404);
      const { arquivo } = c.req.valid('form');
      if (!(arquivo instanceof File)) return c.json({ erro: 'Escolha a imagem.' }, 400);
      const problema = conferirImagemIdentidade(tipo, arquivo);
      if (problema) return c.json({ erro: problema }, 422);
      const extensao = TIPOS_IMAGEM_IDENTIDADE[tipo][arquivo.type];
      const chave = `${PASTA_IDENTIDADE}${tipo}/${crypto.randomUUID()}.${extensao}`;
      await c.env.ARQUIVOS.put(chave, await arquivo.arrayBuffer(), {
        httpMetadata: { contentType: arquivo.type },
      });
      return c.json({ chave }, 201);
    },
  );

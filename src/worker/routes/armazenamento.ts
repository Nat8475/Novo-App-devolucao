import { sql } from 'drizzle-orm';
import { Hono } from 'hono';
import {
  AVISO_ARMAZENAMENTO,
  CATEGORIAS_ARMAZENAMENTO,
  LIMITE_R2_BYTES,
  nomeCategoria,
  usoArmazenamento,
  type CategoriaArmazenamento,
} from '@/shared/armazenamento';
import { criarDb } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { xmlsNotas } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import { medirArquivos } from '../services/armazenamento';
import type { AppEnv } from '../tipos';

/**
 * Painel Admin › Integrações › Armazenamento de arquivos (requisitos §17 e §18.2; rodada 3c):
 * espaço usado no R2 por tipo de arquivo, com aviso a partir de 80% do limite do plano grátis.
 * Os XMLs das notas ficam no banco (D1), não no R2: aparecem à parte, sem contar no limite.
 */
export const rotasArmazenamento = new Hono<AppEnv>()
  .use(exigirPermissao('painelAdmin'))

  .get('/', async (c) => {
    const db = criarDb(c.env.DB);
    const [medida, xmls, retencao] = await Promise.all([
      medirArquivos(c.env.ARQUIVOS),
      db
        .select({
          quantidade: sql<number>`count(*)`,
          bytes: sql<number>`coalesce(sum(length(${xmlsNotas.xml})), 0)`,
        })
        .from(xmlsNotas)
        .get(),
      lerConfiguracao(db, 'retencao'),
    ]);
    const ordem: CategoriaArmazenamento[] = [
      ...CATEGORIAS_ARMAZENAMENTO.map((c) => c.categoria),
      'outros',
    ];
    const { fracao, aviso } = usoArmazenamento(medida.bytes);
    return c.json({
      usadoBytes: medida.bytes,
      objetos: medida.objetos,
      parcial: medida.parcial,
      limiteBytes: LIMITE_R2_BYTES,
      avisoAPartirDe: AVISO_ARMAZENAMENTO,
      fracao,
      aviso,
      categorias: ordem
        .filter((categoria) => medida.porCategoria.has(categoria))
        .map((categoria) => ({
          categoria,
          nome: nomeCategoria(categoria),
          ...medida.porCategoria.get(categoria)!,
        })),
      xmls: { quantidade: xmls?.quantidade ?? 0, bytes: xmls?.bytes ?? 0 },
      retencaoFotos: retencao.fotos,
    });
  });

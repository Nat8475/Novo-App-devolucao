import { Hono } from 'hono';
import { validator } from 'hono/validator';
import { localizadaSchema, reaberturaSchema, vendaSchema } from '@/shared/movimentacoes';
import { codigoTransferencia } from '@/shared/transferencias';
import { criarDb } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { exigirPermissao } from '../middleware/sessao';
import {
  localizarNoCd,
  reabrirNotas,
  registrarVenda,
  transferenciasConcluidas,
} from '../services/movimentacoes';
import type { AppEnv } from '../tipos';
import { validarJson } from '../validacao';

/** Baixa para venda, reabertura e "Localizada no CD" (requisitos §8.1 a §8.3). */
export const rotasMovimentacoes = new Hono<AppEnv>()
  /** Motivos da venda (lista editável do Admin), para a janela da baixa. */
  .get('/motivos-venda', exigirPermissao('baixaVenda'), async (c) => {
    const { motivos } = await lerConfiguracao(criarDb(c.env.DB), 'motivosVenda');
    return c.json({ motivos });
  })

  .post('/venda', exigirPermissao('baixaVenda'), validarJson(vendaSchema), async (c) => {
    const r = await registrarVenda(
      criarDb(c.env.DB),
      c.get('usuario')!,
      c.req.valid('json'),
      c.req.header('cf-connecting-ip') ?? null,
    );
    if (!r.ok) return c.json({ erro: r.erro }, r.status);
    return c.json({ venda: r.venda, notas: r.notas });
  })

  /**
   * Transferências concluídas das notas (aviso da janela "Reabrir": a transferência continua no
   * histórico). `?notas=1,2,3`.
   */
  .get(
    '/transferencias-concluidas',
    exigirPermissao('reabertura'),
    validator('query', (valor) => ({ notas: String(valor.notas ?? '') })),
    async (c) => {
      const ids = c.req
        .valid('query')
        .notas.split(',')
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0)
        .slice(0, 500);
      const ligacoes = ids.length ? await transferenciasConcluidas(criarDb(c.env.DB), ids) : [];
      return c.json({
        transferencias: ligacoes.map((l) => ({
          id: l.transferencia,
          codigo: codigoTransferencia(l.transferencia),
          notaId: l.nota,
        })),
      });
    },
  )

  .post('/reabertura', exigirPermissao('reabertura'), validarJson(reaberturaSchema), async (c) => {
    const r = await reabrirNotas(
      criarDb(c.env.DB),
      c.get('usuario')!,
      c.req.valid('json'),
      c.req.header('cf-connecting-ip') ?? null,
    );
    if (!r.ok) return c.json({ erro: r.erro }, r.status);
    return c.json({ notas: r.notas, transferencias: r.transferencias });
  })

  /** Quem lança NFD e envia o e-mail que arquivou a falta pode trazê-la de volta. */
  .post(
    '/localizada-no-cd',
    exigirPermissao('lancarNfd', 'lancamentoManual'),
    validarJson(localizadaSchema),
    async (c) => {
      const r = await localizarNoCd(
        criarDb(c.env.DB),
        c.get('usuario')!,
        c.req.valid('json'),
        c.req.header('cf-connecting-ip') ?? null,
      );
      if (!r.ok) return c.json({ erro: r.erro }, r.status);
      return c.json({ notas: r.notas });
    },
  );

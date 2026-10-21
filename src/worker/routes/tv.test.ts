import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INTERVALO_ABERTURA_TV } from '@/shared/modo-tv';
import { criarDb } from '../db/cliente';
import { abrirTv } from '../services/tv';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';

type Corpo = Record<string, unknown> & { erro?: string };

async function req(caminho: string, method = 'GET', json?: object) {
  const r = await amb.requisitar(caminho, { method, json });
  return { status: r.status, corpo: (await r.json()) as Corpo, headers: r.headers };
}

async function entrarComoAdmin() {
  await req('/api/auth/simulado', 'POST', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
}

async function gerar() {
  const r = await req('/api/links-tv', 'POST');
  expect(r.status).toBe(201);
  return (r.corpo.url as string).split('/tv/')[1];
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await entrarComoAdmin();
});

afterEach(() => amb.encerrar());

describe('Modo TV', () => {
  it('gera o link, mostra de novo no Admin e abre sem login com os painéis', async () => {
    await req('/api/leitura/chave', 'POST', { chave: CHAVE_FALTA });
    await req('/api/lancamentos', 'POST', { notas: [{ chave: CHAVE_FALTA }] });
    const token = await gerar();
    expect(token.length).toBeGreaterThanOrEqual(43);

    const admin = await req('/api/links-tv');
    const link = admin.corpo.link as { url: string; abertoEm: number | null };
    expect(link.url).toBe(`http://localhost/tv/${token}`);
    expect(link.abertoEm).toBeNull();

    // Só o hash e o token cifrado ficam no banco.
    const linha = await amb.db.prepare('select * from links_tv').first<Record<string, string>>();
    expect(JSON.stringify(linha)).not.toContain(token);

    amb.cookies.clear();
    const tv = await req(`/api/tv/${token}`);
    expect(tv.status).toBe(200);
    expect(tv.headers.get('cache-control')).toBe('no-store');
    const paineis = tv.corpo.paineis as { situacao: { pendentes: number; valorPendentes: number } };
    expect(tv.corpo.estado).toBe('ativo');
    expect(paineis.situacao.pendentes).toBe(1);
    expect(paineis.situacao.valorPendentes).toBeGreaterThan(0);

    // Sem login, as outras rotas continuam fechadas, inclusive as do Admin do Modo TV.
    expect((await req('/api/links-tv')).status).toBe(401);
    expect((await req('/api/notas')).status).toBe(401);

    await entrarComoAdmin();
    const depois = (await req('/api/links-tv')).corpo.link as { abertoEm: number | null };
    expect(depois.abertoEm).toEqual(expect.any(Number));
  });

  it('mostra as metas e a conquista do mês com os cálculos do dashboard', async () => {
    await req('/api/leitura/chave', 'POST', { chave: CHAVE_FALTA });
    await req('/api/lancamentos', 'POST', { notas: [{ chave: CHAVE_FALTA }] });
    const token = await gerar();
    amb.cookies.clear();
    const { paineis } = (await req(`/api/tv/${token}`)).corpo as {
      paineis: {
        metas: { indicador: string; atual: number | null; cumprida: boolean | null }[];
        mes: { conquistas: { titulo: string; detalhe: string }[] };
      };
    };
    // Padrão: 4 metas ligadas; 1 nota pendente fica dentro de "no máximo 100".
    expect(paineis.metas).toHaveLength(4);
    expect(paineis.metas.find((m) => m.indicador === 'pendentes')).toMatchObject({
      atual: 1,
      cumprida: true,
    });
    expect(paineis.mes.conquistas.map((c) => c.titulo)).toContain('Zero notas paradas');
  });

  it('mostra a meta do tempo médio e o "falta pouco" da configuração de metas', async () => {
    await req('/api/leitura/chave', 'POST', { chave: CHAVE_FALTA });
    await req('/api/lancamentos', 'POST', { notas: [{ chave: CHAVE_FALTA }] });
    // 1 nota pendente para "no máximo 0,8": fora, mas a menos de 30% (padrão) da meta.
    const metas = [
      { indicador: 'tempo-medio', comparacao: 'max', valor: 12, ligada: true },
      { indicador: 'pendentes', comparacao: 'max', valor: 0.8, ligada: true },
    ];
    expect((await req('/api/configuracoes/metas', 'PUT', { metas })).status).toBe(200);
    const token = await gerar();
    const { paineis } = (await req(`/api/tv/${token}`)).corpo as {
      paineis: {
        metas: { indicador: string; cumprida: boolean | null; faltaPouco: boolean }[];
        mes: { metaTempoMedio: { comparacao: string; valor: number } | null };
      };
    };
    expect(paineis.metas.find((m) => m.indicador === 'pendentes')).toMatchObject({
      cumprida: false,
      faltaPouco: true,
    });
    expect(paineis.mes.metaTempoMedio).toEqual({ comparacao: 'max', valor: 12 });

    await req('/api/configuracoes/metas', 'PUT', { metas: [], faltaPoucoPercentual: 10 });
    const sem = (await req(`/api/tv/${token}`)).corpo.paineis as typeof paineis;
    expect(sem.mes.metaTempoMedio).toBeNull();
  });

  it('esconde os valores quando o Admin desliga', async () => {
    await req('/api/configuracoes/modoTv', 'PUT', { mostrarValores: false });
    const token = await gerar();
    const tv = await req(`/api/tv/${token}`);
    const situacao = (tv.corpo.paineis as { situacao: { valorPendentes: number | null } }).situacao;
    expect(situacao.valorPendentes).toBeNull();
  });

  it('gerar outro revoga o atual; revogar desativa o link', async () => {
    const primeiro = await gerar();
    const segundo = await gerar();
    expect((await req(`/api/tv/${primeiro}`)).corpo.estado).toBe('revogado');
    expect((await req(`/api/tv/${segundo}`)).corpo.estado).toBe('ativo');

    expect((await req('/api/links-tv/revogar', 'POST')).status).toBe(200);
    expect((await req(`/api/tv/${segundo}`)).corpo.estado).toBe('revogado');
    expect((await req('/api/links-tv')).corpo.link).toBeNull();
    expect((await req('/api/links-tv/revogar', 'POST')).status).toBe(404);

    const { results } = await amb.db
      .prepare("select acao from auditoria where entidade = 'link-tv' order by id")
      .all<{ acao: string }>();
    expect(results.map((r) => r.acao)).toEqual([
      'link-tv.criado',
      'link-tv.criado',
      'link-tv.revogado',
    ]);
  });

  it('recusa token desconhecido ou malformado', async () => {
    amb.cookies.clear();
    expect((await req(`/api/tv/${'a'.repeat(43)}`)).status).toBe(404);
    expect((await req('/api/tv/curto')).status).toBe(404);
  });

  it('atualiza a abertura no máximo a cada poucos minutos', async () => {
    const token = await gerar();
    const db = criarDb(amb.env.DB);
    const t0 = Date.now();
    await abrirTv(db, token, t0);
    await abrirTv(db, token, t0 + 1000);
    const aberto = async () =>
      (await amb.db.prepare('select aberto_em from links_tv').first<{ aberto_em: number }>())!
        .aberto_em;
    expect(await aberto()).toBe(t0);
    await abrirTv(db, token, t0 + INTERVALO_ABERTURA_TV);
    expect(await aberto()).toBe(t0 + INTERVALO_ABERTURA_TV);
  });
});

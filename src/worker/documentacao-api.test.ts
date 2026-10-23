import { expect, it } from 'vitest';
import { app } from './app';
import { PUBLICOS } from './middleware/sessao';

/**
 * Lista de rotas da API (docs/api-rotas.md), gerada a partir do próprio app Hono: método,
 * caminho e permissões exigidas (`exigirPermissao`). Falha quando a lista ficou desatualizada;
 * `npm run docs:api` (vitest -u) grava a versão nova.
 */
const METODOS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

type Rota = (typeof app.routes)[number];
const permissoesDe = (r: Rota) => (r.handler as { permissoes?: string[] }).permissoes;

/** O `.use()` da área vale para o endereço? (`/api/notas/:id/*` vale para `/api/notas/:id/xml`). */
function vale(uso: Rota, metodo: string, caminho: string) {
  if (uso.method === metodo && uso.path === caminho) return true;
  if (uso.method !== 'ALL' || !uso.path.endsWith('/*')) return false;
  const prefixo = uso.path.slice(0, -2).replace(/:[^/]+/g, '[^/]+');
  return new RegExp(`^${prefixo}(/|$)`).test(caminho);
}

function gerar() {
  const usos = app.routes.filter((r) => permissoesDe(r));
  const vistos = new Set<string>();
  const porArea = new Map<string, string[]>();
  for (const { method: metodo, path: caminho } of app.routes) {
    if (!METODOS.includes(metodo) || vistos.has(`${metodo} ${caminho}`)) continue;
    vistos.add(`${metodo} ${caminho}`);
    const publico = PUBLICOS.some((p) => caminho === p || caminho.startsWith(p));
    // Cada grupo precisa ser atendido; dentro do grupo, basta uma das permissões.
    const grupos = [
      ...new Set(
        usos
          .filter((u) => vale(u, metodo, caminho))
          .map((u) =>
            permissoesDe(u)!
              .map((p) => `\`${p}\``)
              .join(' ou '),
          ),
      ),
    ];
    const acesso = publico
      ? 'pública'
      : grupos.length > 1
        ? grupos.map((g) => (g.includes(' ou ') ? `(${g})` : g)).join(' **e** ')
        : (grupos[0] ?? 'login');
    const area = caminho.split('/')[2] ?? '';
    porArea.set(area, [
      ...(porArea.get(area) ?? []),
      `| \`${metodo}\` | \`${caminho}\` | ${acesso} |`,
    ]);
  }
  const areas = [...porArea.keys()].sort();
  return [
    '# Rotas da API',
    '',
    '> Gerado por `npm run docs:api` a partir do código (`src/worker/documentacao-api.test.ts`). **Não edite à mão.**',
    '> O `npm run check` falha se esta lista ficar desatualizada. Convenções e exemplos: [`api.md`](api.md).',
    '',
    `Total: **${vistos.size} rotas** em **${areas.length} áreas**.`,
    '',
    '**Acesso:** _pública_ = sem login; _login_ = qualquer usuário logado; permissões separadas por "ou" = basta uma; "e" = precisa das duas condições (a da área e a da rota).',
    '',
    '## Áreas',
    '',
    areas.map((a) => `[\`/api/${a}\`](#api${a.replace(/[^a-z0-9-]/g, '')})`).join(' · '),
    '',
    ...areas.flatMap((a) => [
      `## /api/${a}`,
      '',
      '| Método | Caminho | Acesso |',
      '|---|---|---|',
      ...porArea.get(a)!,
      '',
    ]),
  ].join('\n');
}

it('docs/api-rotas.md está em dia com as rotas da API (npm run docs:api atualiza)', async () => {
  await expect(gerar()).toMatchFileSnapshot('../../docs/api-rotas.md');
});

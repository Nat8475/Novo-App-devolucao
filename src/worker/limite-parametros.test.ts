import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { calcularDigitoChave } from '@/shared/nfe/chave-acesso';
import { hojeEmBrasilia } from '@/shared/transferencias';
import { criarDb } from './db/cliente';
import { apagarArquivosNaoLancados } from './services/tarefas-arquivos-nao-lancados';
import { criarAmbienteTeste } from './testes/ambiente';

/**
 * O D1 aceita no máximo 100 parâmetros por consulta. As telas aceitam listas maiores (até 200
 * notas numa transferência ou num lançamento), então toda lista vai ao banco em partes.
 */
let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const XML_FALTA = readFileSync(
  new URL('../../test/fixtures/nfe/nfd-falta.xml', import.meta.url),
  'utf8',
);

async function enviar(caminho: string, json: object, method = 'POST') {
  const r = await amb.requisitar(caminho, { method, json });
  return { status: r.status, corpo: (await r.json()) as Record<string, unknown> };
}

/** A nota de exemplo com outro número (e a chave correspondente). */
function notaNumero(numero: number) {
  const nNF = String(numero).padStart(9, '0');
  const sem = CHAVE_FALTA.slice(0, 25) + nNF + CHAVE_FALTA.slice(34, 43);
  const chave = sem + calcularDigitoChave(sem);
  const xml = XML_FALTA.replaceAll(CHAVE_FALTA, chave).replace(
    /<nNF>\d+<\/nNF>/,
    `<nNF>${numero}</nNF>`,
  );
  return { chave, xml };
}

/** Lança a nota de exemplo e a copia até haver `quantidade` notas pendentes; devolve os ids. */
async function notasPendentes(quantidade: number) {
  await enviar('/api/leitura/chave', { chave: CHAVE_FALTA });
  await enviar('/api/lancamentos', { notas: [{ chave: CHAVE_FALTA }] });
  const colunas = (
    await amb.db.prepare("select name from pragma_table_info('notas')").all<{ name: string }>()
  ).results
    .map((c) => c.name)
    .filter((n) => n !== 'id' && n !== 'chave')
    .join(',');
  await amb.db.batch(
    Array.from({ length: quantidade - 1 }, () =>
      amb.db.prepare(`insert into notas (${colunas}) select ${colunas} from notas where id = 1`),
    ),
  );
  return Array.from({ length: quantidade }, (_, i) => i + 1);
}

async function contar(sql: string) {
  return (await amb.db.prepare(sql).first<{ n: number }>())!.n;
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await enviar('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
});

afterEach(() => amb.encerrar());

describe('listas com mais de 100 itens', () => {
  it('transferência com 120 notas: cria, reagenda, cancela e entrega', async () => {
    const ids = await notasPendentes(120);
    const nova = {
      notas: ids,
      tipoFrete: 'Tabela',
      agendadaPara: hojeEmBrasilia(),
      motorista: 'Carlos Eduardo',
      frota: ['2856'],
      pallets: 2,
    };

    const criada = await enviar('/api/transferencias', nova);
    expect(criada).toMatchObject({ status: 201 });
    const id = criada.corpo.id as number;
    expect(await contar("select count(*) n from notas where status = 'em-transferencia'")).toBe(
      120,
    );
    expect(await contar('select count(*) n from transferencias_notas')).toBe(120);

    const detalhe = await amb.requisitar(`/api/transferencias/${id}`);
    expect(detalhe.status).toBe(200);

    const reagendada = await enviar(`/api/transferencias/${id}/reagendar`, {
      agendadaPara: hojeEmBrasilia(),
      motivo: 'Caminhão quebrou',
      motorista: 'Outro Motorista',
    });
    expect(reagendada).toMatchObject({ status: 200 });

    const cancelada = await enviar(`/api/transferencias/${id}/cancelar`, { motivo: 'Sem carga' });
    expect(cancelada).toMatchObject({ status: 200 });
    expect(await contar("select count(*) n from notas where status = 'pendente'")).toBe(120);

    const outra = await enviar('/api/transferencias', nova);
    expect(outra).toMatchObject({ status: 201 });
    const form = new FormData();
    form.set('entregueEm', hojeEmBrasilia());
    form.set('recebedor', 'Juliana Pires');
    const entrega = await amb.requisitar(`/api/transferencias/${outra.corpo.id}/entrega`, {
      method: 'POST',
      body: form,
    });
    expect(entrega.status).toBe(200);
    expect(await contar("select count(*) n from notas where status = 'em-transferencia'")).toBe(0);
  }, 120_000);

  it('lançamento com 120 notas', async () => {
    const exemplos = Array.from({ length: 120 }, (_, i) => notaNumero(500_000 + i));
    for (const { xml } of exemplos) {
      expect((await enviar('/api/leitura/xml', { xml })).status).toBe(200);
    }
    const lancado = await enviar('/api/lancamentos', {
      notas: exemplos.map(({ chave }) => ({ chave })),
    });
    expect(lancado).toMatchObject({ status: 201 });
    expect(await contar('select count(*) n from notas')).toBe(120);

    // De novo: as 120 já foram lançadas (a conferência de duplicidade também vai em partes).
    const repetido = await enviar('/api/lancamentos', {
      notas: exemplos.map(({ chave }) => ({ chave })),
    });
    expect(repetido.status).toBe(409);
  }, 120_000);

  it('lançamento de uma nota com fotos e comunicados que somam mais de 100', async () => {
    await enviar('/api/leitura/chave', { chave: CHAVE_FALTA });
    await amb.db.batch(
      Array.from({ length: 70 }, (_, i) =>
        amb.db
          .prepare(
            'insert into arquivos (chave_r2, categoria, nome, tipo, tamanho, enviado_por) values (?, ?, ?, ?, 1, 1)',
          )
          .bind(
            `teste/${i}`,
            i < 60 ? 'foto' : 'comunicado',
            `${i}.jpg`,
            i < 60 ? 'image/jpeg' : 'application/pdf',
          ),
      ),
    );
    const outra = notaNumero(500_000);
    await enviar('/api/leitura/xml', { xml: outra.xml });
    await amb.db.batch(
      Array.from({ length: 60 }, (_, i) =>
        amb.db
          .prepare(
            "insert into arquivos (chave_r2, categoria, nome, tipo, tamanho, enviado_por) values (?, 'foto', 'f.jpg', 'image/jpeg', 1, 1)",
          )
          .bind(`teste/b${i}`),
      ),
    );
    const de = (inicio: number, quantos: number) =>
      Array.from({ length: quantos }, (_, i) => inicio + i);
    const lancado = await enviar('/api/lancamentos', {
      notas: [
        { chave: CHAVE_FALTA, fotos: de(1, 60), comunicados: de(61, 10) },
        { chave: outra.chave, fotos: de(71, 60) },
      ],
    });
    expect(lancado).toMatchObject({ status: 201 });
    expect(await contar('select count(*) n from arquivos where nota_id is not null')).toBe(130);
  }, 120_000);

  it('limpeza de 150 arquivos enviados e nunca lançados', async () => {
    const velho = Date.now() - 400 * 86_400_000;
    for (let parte = 0; parte < 3; parte++) {
      await amb.db.batch(
        Array.from({ length: 50 }, (_, i) =>
          amb.db
            .prepare(
              "insert into arquivos (chave_r2, categoria, nome, tipo, tamanho, enviado_por, enviado_em) values (?, 'foto', 'f.jpg', 'image/jpeg', 1, 1, ?)",
            )
            .bind(`teste/${parte}-${i}`, velho),
        ),
      );
    }
    const db = criarDb(amb.env.DB);
    let apagados = 0;
    for (let i = 0; i < 5; i++) apagados += (await apagarArquivosNaoLancados(db, amb.env)).apagados;
    expect(apagados).toBe(150);
    expect(await contar('select count(*) n from arquivos')).toBe(0);
  }, 120_000);

  it('marca 150 notificações como lidas e escolhe 120 notas para o e-mail', async () => {
    for (let parte = 0; parte < 3; parte++) {
      await amb.db.batch(
        Array.from({ length: 50 }, () =>
          amb.db.prepare(
            "insert into notificacoes (usuario_id, tipo, texto) select 1, tipo, 'Aviso' from (select 'mencao' tipo)",
          ),
        ),
      );
    }
    const lidas = await enviar('/api/notificacoes/lidas', {
      ids: Array.from({ length: 150 }, (_, i) => i + 1),
    });
    expect(lidas).toMatchObject({ status: 200 });
    expect(await contar('select count(*) n from notificacoes where lida_em is null')).toBe(0);

    const ids = await notasPendentes(120);
    const selecao = await enviar('/api/emails/nfd/selecao', { notaIds: ids });
    expect(selecao).toMatchObject({ status: 200 });

    const relacao = await amb.requisitar(`/api/documentos/relacao-notas?notas=${ids.join(',')}`);
    expect(relacao.status).toBe(200);
  }, 120_000);
});

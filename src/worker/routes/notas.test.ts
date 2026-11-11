import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const CHAVE_AVARIA = '42260979379491002399550010030000021100000020';

type Corpo = Record<string, unknown> & { erro?: string };

async function post(caminho: string, json: object) {
  const r = await amb.requisitar(caminho, { method: 'POST', json });
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

async function get<T = Corpo>(caminho: string) {
  const r = await amb.requisitar(caminho);
  return { status: r.status, corpo: (await r.json()) as T };
}

type Lista = {
  notas: { id: number; numero: number; dias: number; parada: boolean; manual: boolean }[];
  totais: { notas: number; pallets: number; valorCentavos: number };
  contadores: Record<string, number>;
};

const DIA = 86_400_000;

async function lancarExemplos() {
  await post('/api/leitura/chave', { chave: CHAVE_FALTA });
  await post('/api/leitura/chave', { chave: CHAVE_AVARIA });
  await post('/api/lancamentos', {
    notas: [{ chave: CHAVE_FALTA }, { chave: CHAVE_AVARIA, pallets: 2 }],
  });
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await post('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
});

afterEach(() => amb.encerrar());

describe('lista de notas', () => {
  it('pendentes, contadores, totais e filtros', async () => {
    await lancarExemplos();
    const { corpo } = await get<Lista>('/api/notas');
    expect(corpo.notas.map((n) => n.numero)).toEqual([3000001, 3000002]);
    expect(corpo.contadores).toMatchObject({
      todas: 2,
      pendentes: 2,
      paradas: 0,
      palletsDeposito: 2,
    });
    expect(corpo.totais).toMatchObject({ notas: 2, pallets: 2 });

    const avarias = await get<Lista>('/api/notas?tipo=avaria');
    expect(avarias.corpo.notas.map((n) => n.numero)).toEqual([3000002]);
    const busca = await get<Lista>('/api/notas?busca=teste%20falta');
    expect(busca.corpo.notas.map((n) => n.numero)).toEqual([3000001]);
    const manuais = await get<Lista>('/api/notas?lancamento=manual');
    expect(manuais.corpo.notas).toEqual([]);
  });

  it('busca com texto longo (chave colada com espaços): o D1 recusa LIKE com mais de 50 bytes', async () => {
    await lancarExemplos();
    const comEspacos = CHAVE_FALTA.replace(/(\d{4})(?=\d)/g, '$1 ');
    expect(comEspacos.length).toBeGreaterThan(48);
    const achada = await get<Lista>(`/api/notas?busca=${encodeURIComponent(comEspacos)}`);
    expect(achada.status).toBe(200);
    // Os espaços só valem para o nome do fornecedor; a chave é achada pelos dígitos.
    expect(achada.corpo.notas.map((n) => n.numero)).toEqual([3000001]);
    const longo = await get<Lista>(`/api/notas?busca=${'a'.repeat(80)}`);
    expect(longo.status).toBe(200);
    expect(longo.corpo.notas).toEqual([]);
    for (const rota of ['transferencias', 'lancamentos/fornecedores']) {
      const r = await get(`/api/${rota}?busca=${'a'.repeat(80)}`);
      expect(r.status).toBe(200);
    }
  });

  it('parada: passou do prazo do fornecedor (ou do padrão de 30 dias)', async () => {
    await lancarExemplos();
    // Entrada há 40 dias.
    await amb.db
      .prepare('update notas set criado_em = ? where numero = 3000002')
      .bind(Date.now() - 40 * DIA)
      .run();
    const paradas = await get<Lista>('/api/notas?aba=paradas');
    expect(paradas.corpo.notas).toMatchObject([{ numero: 3000002, dias: 40, parada: true }]);

    // Com prazo próprio de 50 dias para avaria, não está parada.
    await amb.db
      .prepare(
        `update fornecedores set alerta = json_set(alerta, '$.prazoPorTipo', json('{"falta":null,"avaria":50,"rejeicao":null}'))`,
      )
      .run();
    expect((await get<Lista>('/api/notas?aba=paradas')).corpo.notas).toEqual([]);
  });

  it('traz os destaques globais ligados, na ordem', async () => {
    const { corpo } = await get<Corpo>('/api/notas');
    expect(corpo.destaques).toEqual([
      { ativa: true, status: 'pendente', tipo: null, diasMaisQue: 30, cor: 'vermelho' },
      { ativa: true, status: 'pendente', tipo: null, diasMaisQue: 20, cor: 'amarelo' },
    ]);
    const salvo = await amb.requisitar('/api/configuracoes/destaques', {
      method: 'PUT',
      json: {
        regras: [
          { ativa: false, status: 'pendente', tipo: null, diasMaisQue: 5, cor: 'azul' },
          { status: 'arquivada', diasMaisQue: 0, cor: 'verde' },
        ],
      },
    });
    expect(salvo.status).toBe(200);
    expect((await get<Corpo>('/api/notas')).corpo.destaques).toEqual([
      { ativa: true, status: 'arquivada', tipo: null, diasMaisQue: 0, cor: 'verde' },
    ]);
  });

  it('filtro sem resultado: conta as notas de outro tipo e de outros status', async () => {
    await lancarExemplos();
    await amb.db.prepare("update notas set status = 'devolvido' where numero = 3000001").run();

    const rejeicao = await get<Corpo>('/api/notas?tipo=rejeicao');
    expect(rejeicao.corpo.alternativas).toEqual({
      porTipo: [{ tipo: 'avaria', quantidade: 1 }],
      emOutrosStatus: 0,
    });
    const falta = await get<Corpo>('/api/notas?tipo=falta');
    expect(falta.corpo.alternativas).toEqual({
      porTipo: [{ tipo: 'avaria', quantidade: 1 }],
      emOutrosStatus: 1,
    });
    // Com resultado, não conta nada.
    expect((await get<Corpo>('/api/notas?tipo=avaria')).corpo.alternativas).toBeNull();
  });

  it('pendentes vazia: últimas movimentadas', async () => {
    await lancarExemplos();
    await amb.db
      .prepare("update notas set status = 'devolvido', atualizado_em = ? where numero = 3000001")
      .bind(Date.now() - DIA)
      .run();
    await amb.db
      .prepare("update notas set status = 'arquivada', atualizado_em = ? where numero = 3000002")
      .bind(Date.now())
      .run();
    const { corpo } = await get<Corpo>('/api/notas');
    expect(corpo.ultimasMovimentadas).toMatchObject([
      { numero: 3000002, status: 'arquivada' },
      { numero: 3000001, status: 'devolvido' },
    ]);
    expect((await get<Corpo>('/api/notas?aba=todas')).corpo.ultimasMovimentadas).toEqual([]);
  });

  it('exige permissão de consulta ou de lançamento', async () => {
    await post('/api/cargos', { nome: 'Cadastro', permissoes: ['cadastrarFiliais'] });
    await post('/api/usuarios', { email: 'cad@exemplo.com', cargoId: 2 });
    amb.cookies.clear();
    await post('/api/auth/simulado', { email: 'cad@exemplo.com' });
    expect((await get('/api/notas')).status).toBe(403);
  });
});

describe('fotos depois do lançamento', () => {
  async function enviarFoto() {
    const form = new FormData();
    form.set('categoria', 'foto');
    form.set('arquivo', new File([new Uint8Array(500).fill(3)], 'f.jpg', { type: 'image/jpeg' }));
    const r = await amb.requisitar('/api/arquivos', { method: 'POST', body: form });
    return ((await r.json()) as { id: number }).id;
  }

  it('liga as fotos à nota e fica no histórico', async () => {
    await lancarExemplos();
    const { corpo } = await get<Lista>('/api/notas?tipo=avaria');
    const id = corpo.notas[0].id;
    const foto = await enviarFoto();

    const r = await post(`/api/notas/${id}/fotos`, { fotos: [foto] });
    expect(r).toEqual({ status: 200, corpo: { adicionadas: 1 } });
    const detalhe = await get<{ anexos: { id: number }[]; eventos: { acao: string }[] }>(
      `/api/notas/${id}`,
    );
    expect(detalhe.corpo.anexos.map((a) => a.id)).toContain(foto);
    expect(detalhe.corpo.eventos[0].acao).toBe('nota.fotos-adicionadas');

    // A mesma foto não entra de novo; nota inexistente e lista vazia são recusadas.
    expect((await post(`/api/notas/${id}/fotos`, { fotos: [foto] })).status).toBe(400);
    expect((await post('/api/notas/999999/fotos', { fotos: [await enviarFoto()] })).status).toBe(
      404,
    );
    expect((await post(`/api/notas/${id}/fotos`, { fotos: [] })).corpo.erro).toBe(
      'Escolha pelo menos uma foto.',
    );
  });
});

describe('detalhe da nota', () => {
  it('dados, fornecedor, XML e eventos', async () => {
    await lancarExemplos();
    const { corpo: lista } = await get<Lista>('/api/notas');
    const id = lista.notas[1].id;
    const { status, corpo } = await get(`/api/notas/${id}`);
    expect(status).toBe(200);
    expect(corpo).toMatchObject({
      numero: 3000002,
      tipo: 'avaria',
      codigoLancamento: 'LAN-000001',
      temXml: true,
      podeCompletar: false,
      fornecedor: { razaoSocial: 'FORNECEDOR TESTE AVARIA LTDA', filial: null, comerciais: [] },
      eventos: [{ acao: 'nota.lancada', por: 'Ana Souza', detalhe: 'lida pelo código de barras' }],
    });

    const xml = await amb.requisitar(`/api/notas/${id}/xml`);
    expect(xml.headers.get('content-disposition')).toMatch(/nota-3000002\.xml/);
    expect(await xml.text()).toContain(CHAVE_AVARIA);

    expect((await get('/api/notas/9999')).status).toBe(404);
  });
});

describe('completar com o XML', () => {
  it('mostra as diferenças e atualiza só o escolhido', async () => {
    const fornecedorId = (
      await post('/api/fornecedores', {
        cnpj: '11.222.333/0001-81',
        razaoSocial: 'Fornecedor Teste Falta',
      })
    ).corpo.id;
    const manual = await post('/api/lancamentos/manual', {
      chave: CHAVE_FALTA,
      numero: 3000001,
      serie: 1,
      emissao: '2026-09-16',
      tipo: 'falta',
      fornecedorId,
      nfOrigem: 1001,
      valorTotal: 3000,
      pesoBruto: 165.6,
      volumes: 10,
    });
    expect(manual.status).toBe(201);
    const id = (manual.corpo.notas as { id: number }[])[0].id;
    expect((await get(`/api/notas/${id}`)).corpo).toMatchObject({ podeCompletar: true });

    const { corpo } = await get(`/api/notas/${id}/xml-encontrado`);
    expect(corpo).toMatchObject({ situacao: 'encontrado', fornecedorDiferente: null });
    const diferencas = corpo.diferencas as { campo: string; digitado: string; noXml: string }[];
    expect(diferencas.map((d) => d.campo)).toEqual(['valor', 'itens']);
    expect(diferencas[0].noXml.replace(/\s/, ' ')).toBe('R$ 2.916,00');
    expect(corpo.iguais).toContain('Peso bruto');

    const completar = await post(`/api/notas/${id}/completar`, { campos: ['valor'] });
    expect(completar.corpo).toEqual({ atualizados: ['valor'] });

    const nota = await amb.db
      .prepare(
        'select valor_centavos, itens, percentual_devolvido, xml_conferido_em from notas where id = ?',
      )
      .bind(id)
      .first<Record<string, unknown>>();
    expect(nota).toMatchObject({ valor_centavos: 291600, itens: '[]', percentual_devolvido: 2.78 });
    expect(nota!.xml_conferido_em).toBeTruthy();

    const detalhe = await get<{ podeCompletar: boolean; eventos: { acao: string }[] }>(
      `/api/notas/${id}`,
    );
    expect(detalhe.corpo.podeCompletar).toBe(false);
    expect(detalhe.corpo.eventos.map((e) => e.acao)).toEqual(['nota.completada', 'nota.lancada']);

    // Já conferida: não pergunta de novo.
    expect((await get(`/api/notas/${id}/xml-encontrado`)).corpo.situacao).toBe('nao-se-aplica');
    expect((await post(`/api/notas/${id}/completar`, { campos: [] })).status).toBe(409);
  });
});

import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';
import { criarDb, type Db } from './cliente';
import {
  alertasEnvios,
  camposPersonalizados,
  cargos,
  fornecedores,
  lancamentos,
  linksTv,
  notas,
  notificacoes,
  relatorios,
  selecoesExportacao,
  transferencias,
  usuarios,
  webhooks,
  webhooksEntregas,
} from './schema';

// Garante que a migração da Fase 3 aplica e que cada tabela nova grava e lê (docs/fase-3-contratos.md).
describe('tabelas da Fase 3', () => {
  let ambiente: Awaited<ReturnType<typeof criarAmbienteTeste>>;
  let db: Db;
  let usuarioId: number;
  let fornecedorId: number;

  beforeAll(async () => {
    ambiente = await criarAmbienteTeste();
    db = criarDb(ambiente.db);
    const [cargo] = await db.select({ id: cargos.id }).from(cargos).limit(1);
    const [usuario] = await db
      .insert(usuarios)
      .values({ email: 'ana@exemplo.com.br', nome: 'Ana Souza', cargoId: cargo.id })
      .returning({ id: usuarios.id });
    usuarioId = usuario.id;
    const [fornecedor] = await db
      .insert(fornecedores)
      .values({
        cnpj: '22333444000181',
        raizCnpj: '22333444',
        razaoSocial: 'Metalúrgica Serra Leste',
        origem: 'manual',
      })
      .returning({ id: fornecedores.id });
    fornecedorId = fornecedor.id;
  });

  afterAll(async () => {
    await ambiente.encerrar();
  });

  it('notificacoes', async () => {
    await db.insert(notificacoes).values({
      usuarioId,
      tipo: 'mencao',
      texto: 'Bruno Lima mencionou você em TR-000124.',
      link: '/transferencias/124',
      entidade: 'transferencia',
      entidadeId: 124,
    });
    const [lida] = await db
      .select()
      .from(notificacoes)
      .where(eq(notificacoes.usuarioId, usuarioId));
    expect(lida).toMatchObject({ tipo: 'mencao', dados: {}, lidaEm: null });
    expect(lida.criadoEm).toBeInstanceOf(Date);
  });

  it('relatorios', async () => {
    await db.insert(relatorios).values({
      tipo: 'mensal',
      titulo: 'Mensal · setembro/2026',
      assinatura: 'abc123',
      origem: 'agendado',
      periodoInicio: new Date('2026-09-01T03:00:00Z'),
      periodoFim: new Date('2026-10-01T03:00:00Z'),
    });
    const [lido] = await db.select().from(relatorios);
    expect(lido).toMatchObject({ situacao: 'gerando', filtros: {}, chaveR2: null });
  });

  it('alertas_envios: um envio por tipo, referência e período', async () => {
    const envio = { tipo: 'nota-parada', periodo: '2026-10-19', situacao: 'enviado' } as const;
    await db.insert(alertasEnvios).values(envio);
    const [lido] = await db.select().from(alertasEnvios);
    expect(lido).toMatchObject({ referencia: '', quantidade: 0, detalhes: {} });
    await expect(db.insert(alertasEnvios).values(envio)).rejects.toThrow();
  });

  it('selecoes_exportacao', async () => {
    await db.insert(selecoesExportacao).values({
      nome: 'Fretes – setor de fretes',
      campos: ['nfd', 'fornecedor.razaoSocial', 'campo:1'],
      donoId: usuarioId,
    });
    const [lida] = await db.select().from(selecoesExportacao);
    expect(lida).toMatchObject({ tela: 'notas', linhaPor: 'nota', alcance: 'eu', formato: null });
    expect(lida.campos).toEqual(['nfd', 'fornecedor.razaoSocial', 'campo:1']);
  });

  it('links_tv', async () => {
    await db
      .insert(linksTv)
      .values({ tokenHash: 'hash', tokenCifrado: 'cifrado', criadoPor: usuarioId });
    const [lido] = await db.select().from(linksTv);
    expect(lido).toMatchObject({ revogadoEm: null, abertoEm: null });
  });

  it('webhooks e webhooks_entregas', async () => {
    const [webhook] = await db
      .insert(webhooks)
      .values({
        nome: 'n8n · financeiro',
        url: 'https://n8n.exemplo.com.br/webhook/rms',
        eventos: ['entrega.registrada'],
        segredoCifrado: 'cifrado',
        segredoUltimos4: '9c1e',
      })
      .returning({ id: webhooks.id });
    await db.insert(webhooksEntregas).values({
      webhookId: webhook.id,
      evento: 'entrega.registrada',
      eventoId: 'evt_1',
      mensagem: JSON.stringify({ versao: 1, evento: 'entrega.registrada', id: 'evt_1' }),
    });
    const [entrega] = await db.select().from(webhooksEntregas);
    expect(entrega).toMatchObject({ situacao: 'pendente', tentativas: 0, statusHttp: null });
    expect(entrega.proximaTentativaEm).toBeInstanceOf(Date);
    // Excluir o webhook apaga o histórico de entregas dele.
    await db.delete(webhooks).where(eq(webhooks.id, webhook.id));
    expect(await db.select().from(webhooksEntregas)).toHaveLength(0);
  });

  it('campos_personalizados e os valores em notas, fornecedores e transferências', async () => {
    const [campo] = await db
      .insert(camposPersonalizados)
      .values({ entidade: 'fornecedor', nome: 'Nº do contrato Havan', tipo: 'texto' })
      .returning({ id: camposPersonalizados.id });
    await expect(
      db
        .insert(camposPersonalizados)
        .values({ entidade: 'fornecedor', nome: 'nº do contrato havan', tipo: 'texto' }),
    ).rejects.toThrow();

    const [fornecedor] = await db
      .select()
      .from(fornecedores)
      .where(eq(fornecedores.id, fornecedorId));
    expect(fornecedor.camposPersonalizados).toEqual({});
    await db
      .update(fornecedores)
      .set({ camposPersonalizados: { [campo.id]: 'CT-2026-118' } })
      .where(eq(fornecedores.id, fornecedorId));
    const [atualizado] = await db
      .select({ campos: fornecedores.camposPersonalizados })
      .from(fornecedores)
      .where(eq(fornecedores.id, fornecedorId));
    expect(atualizado.campos).toEqual({ [campo.id]: 'CT-2026-118' });

    const [transferencia] = await db
      .insert(transferencias)
      .values({
        fornecedorId,
        tipoFrete: 'Cortesia',
        agendadaPara: new Date('2026-10-20T12:00:00Z'),
        criadoPor: usuarioId,
      })
      .returning({ campos: transferencias.camposPersonalizados });
    expect(transferencia.campos).toEqual({});

    const [lancamento] = await db
      .insert(lancamentos)
      .values({ usuarioId })
      .returning({ id: lancamentos.id });
    const [nota] = await db
      .insert(notas)
      .values({
        lancamentoId: lancamento.id,
        documento: 'nfd',
        tipo: 'avaria',
        status: 'pendente',
        numero: 3210455,
        serie: 1,
        emissao: new Date('2026-10-10T12:00:00Z'),
        cnpjEmitente: '79379491000183',
        fornecedorId,
        valorCentavos: 348000,
        criadoPor: usuarioId,
      })
      .returning({ campos: notas.camposPersonalizados });
    expect(nota.campos).toEqual({});
  });
});

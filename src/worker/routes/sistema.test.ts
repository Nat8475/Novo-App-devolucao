import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { formatarPeso } from '@/shared/formatacao';
import { criarDb } from '../db/cliente';
import { apagarImagensIdentidadeSemUso } from '../services/tarefas-identidade';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

async function req<T = Record<string, unknown>>(
  caminho: string,
  init: RequestInit & { json?: unknown } = {},
) {
  const resposta = await amb.requisitar(caminho, init);
  return { status: resposta.status, corpo: (await resposta.json()) as T & { erro?: string } };
}

const entrar = (email: string) =>
  amb.requisitar('/api/auth/simulado', { method: 'POST', json: { email, nome: email } });

const salvar = (chave: string, json: unknown) =>
  req(`/api/configuracoes/${chave}`, { method: 'PUT', json });

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await entrar('admin@exemplo.com.br');
});

afterEach(() => amb.encerrar());

/** Cria um operador sem o Painel Admin e entra com ele. */
async function entrarComoOperador() {
  const cargo = await req<{ id: number }>('/api/cargos', {
    method: 'POST',
    json: { nome: 'Operação', permissoes: ['consultar'] },
  });
  await req('/api/usuarios', {
    method: 'POST',
    json: { email: 'op@exemplo.com.br', cargoId: cargo.corpo.id },
  });
  amb.cookies.clear();
  await entrar('op@exemplo.com.br');
}

describe('/api/sistema', () => {
  it('público: identidade padrão, sem aviso e sem manutenção, sem login', async () => {
    amb.cookies.clear();
    const { status, corpo } = await req('/api/sistema/publico');
    expect(status).toBe(200);
    expect(corpo).toMatchObject({
      identidade: { nome: 'RMS Transben · Controle de devoluções', logo: null },
      formato: { casasPeso: 1, formatoData: 'dd/mm/aaaa' },
      avisoLogin: null,
      manutencao: { situacao: 'nenhuma' },
    });
    expect((await req('/api/sistema')).status).toBe(401);
  });

  it('aviso geral: aparece no topo para quem está logado e na tela de login só se marcado', async () => {
    const r = await salvar('avisoGeral', {
      aviso: { publicado: true, texto: 'Inventário na sexta.', tipo: 'atencao', podeFechar: true },
    });
    expect(r.status).toBe(200);
    const { corpo } = await req<{ avisoTopo: { texto: string; tipo: string } }>('/api/sistema');
    expect(corpo.avisoTopo).toMatchObject({ texto: 'Inventário na sexta.', tipo: 'atencao' });
    expect((await req('/api/sistema/publico')).corpo.avisoLogin).toBeNull();

    await salvar('avisoGeral', {
      aviso: { publicado: true, texto: 'Inventário na sexta.', login: true },
    });
    expect((await req('/api/sistema/publico')).corpo.avisoLogin).toMatchObject({
      texto: 'Inventário na sexta.',
    });
  });

  it('aviso geral: recusa publicar sem texto e período invertido', async () => {
    expect((await salvar('avisoGeral', { aviso: { publicado: true } })).corpo.erro).toBe(
      'Escreva o texto do aviso para publicar.',
    );
    expect(
      (await salvar('avisoGeral', { manutencao: { agendada: true, inicio: 2000, fim: 1000 } }))
        .corpo.erro,
    ).toBe('A volta prevista tem de ser depois do início da manutenção.');
  });

  it('manutenção: bloqueia quem não é admin, libera o admin, o login e o aviso', async () => {
    await salvar('avisoGeral', {
      manutencao: { agendada: true, inicio: Date.now() - 60_000, fim: Date.now() + 3_600_000 },
    });
    // O admin continua usando.
    expect((await req('/api/notas')).status).toBe(200);

    await entrarComoOperador();
    const bloqueado = await amb.requisitar('/api/notas');
    expect(bloqueado.status).toBe(503);
    expect(bloqueado.headers.get('retry-after')).toBeTruthy();
    expect(((await bloqueado.json()) as { erro: string }).erro).toMatch(/Sistema em manutenção/);

    const sistema = await req<{ manutencao: { situacao: string }; usaNaManutencao: boolean }>(
      '/api/sistema',
    );
    expect(sistema.status).toBe(200);
    expect(sistema.corpo.manutencao.situacao).toBe('em-andamento');
    expect(sistema.corpo.usaNaManutencao).toBe(false);
    expect((await req('/api/auth/sessao')).status).toBe(200);
  });

  it('manutenção: avisa na hora antes e libera depois da volta prevista', async () => {
    await salvar('avisoGeral', {
      manutencao: { agendada: true, inicio: Date.now() + 30 * 60_000, fim: Date.now() + 3_600_000 },
    });
    await entrarComoOperador();
    expect((await req('/api/sistema/publico')).corpo.manutencao).toMatchObject({
      situacao: 'proxima',
    });
    expect((await req('/api/notas')).status).toBe(200);
  });

  it('identidade: envia o logo, serve sem login e apaga o anterior ao trocar', async () => {
    const enviar = async (tipo: string, arquivo: File) => {
      const form = new FormData();
      form.append('arquivo', arquivo);
      return req<{ chave: string }>(`/api/sistema/imagens/${tipo}`, { method: 'POST', body: form });
    };
    const png = () =>
      new File([new Uint8Array([137, 80, 78, 71])], 'logo.png', { type: 'image/png' });

    const primeiro = await enviar('logo', png());
    expect(primeiro.status).toBe(201);
    expect(primeiro.corpo.chave).toMatch(/^identidade\/logo\/.+\.png$/);
    expect((await salvar('identidade', { logo: primeiro.corpo.chave })).status).toBe(200);

    amb.cookies.clear();
    const publico = await req<{ identidade: { logo: string } }>('/api/sistema/publico');
    const imagem = await amb.requisitar(publico.corpo.identidade.logo);
    expect(imagem.status).toBe(200);
    expect(imagem.headers.get('content-type')).toBe('image/png');
    await entrar('admin@exemplo.com.br');

    const segundo = await enviar('logo', png());
    await salvar('identidade', { logo: segundo.corpo.chave });
    expect(await amb.env.ARQUIVOS.head(primeiro.corpo.chave)).toBeNull();
    expect(await amb.env.ARQUIVOS.head(segundo.corpo.chave)).not.toBeNull();

    // Tipo errado e caminho inventado são recusados.
    expect((await enviar('icone', new File(['x'], 'a.jpg', { type: 'image/jpeg' }))).status).toBe(
      422,
    );
    expect((await salvar('identidade', { logo: '../outra/coisa.png' })).status).toBe(400);

    // Enviada e não salva: fica um dia e depois sai na limpeza.
    const esquecida = await enviar('imagemLogin', png());
    const db = criarDb(amb.db);
    expect(await apagarImagensIdentidadeSemUso(db, amb.env)).toEqual({ apagados: 0 });
    expect(await apagarImagensIdentidadeSemUso(db, amb.env, Date.now() + 2 * 86_400_000)).toEqual({
      apagados: 1,
    });
    expect(await amb.env.ARQUIVOS.head(esquecida.corpo.chave)).toBeNull();
    expect(await amb.env.ARQUIVOS.head(segundo.corpo.chave)).not.toBeNull();
  });

  it('formato de dados: o Worker passa a usar as casas do peso', async () => {
    await salvar('identidade', { formato: { casasPeso: 3, formatoData: 'aaaa-mm-dd' } });
    await req('/api/sistema');
    expect(formatarPeso(2)).toBe('2,000 kg');
    await salvar('identidade', { formato: { casasPeso: 1 } });
    await req('/api/sistema');
    expect(formatarPeso(2)).toBe('2,0 kg');
  });

  it('organização do menu: o operador lê a do Admin', async () => {
    const org = {
      grupos: [{ id: 'operacao', titulo: 'Dia a dia', itens: ['/notas', '/lancamento'] }],
      ocultos: ['/catalogo-de-produtos'],
    };
    expect((await salvar('organizacaoMenu', org)).status).toBe(200);
    expect((await salvar('organizacaoMenu', { ocultos: ['/painel-admin'] })).corpo.erro).toBe(
      'O Painel Admin não pode ser ocultado.',
    );
    await entrarComoOperador();
    expect((await req('/api/sistema')).corpo.organizacaoMenu).toEqual(org);
  });
});

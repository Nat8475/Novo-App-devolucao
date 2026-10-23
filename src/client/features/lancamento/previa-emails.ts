import type { Configuracao } from '@/shared/configuracoes';
import { montarEmailNfd, type DadosEmailNfd, type NotaDoEmail } from '@/shared/emails/modelo-nfd';
import { tipoDaNota, type GrupoFornecedor, type Leitura } from './leituras';

/** Destinatários e dados do cadastro de um fornecedor (`POST /api/emails/nfd/previa`). */
export type FornecedorDaPrevia = {
  cnpj: string;
  razaoSocial: string;
  filial: string | null;
  comerciais: string[];
  para: string[];
  copia: string[];
};

export type ConfigEnvio = {
  emailNfd: Configuracao<'emailNfd'>;
  envio: { modo: string; danfeDisponivel: boolean; ambienteTestes: string[] | null };
};

export type PreviaDoEmail = {
  cnpj: string;
  razaoSocial: string;
  notas: number;
  valorCentavos: number;
  para: string[];
  copia: string[];
  /** Ambiente de testes: os reais não recebem. */
  redirecionado: boolean;
  assunto: string;
  html: string;
  anexos: { fotos: number; comunicados: number; danfes: number; xmls: number };
};

/** A nota lida, com o que o usuário informou, no formato do modelo do e-mail. */
function notaDoEmail(leitura: Leitura, config: ConfigEnvio): NotaDoEmail {
  const nota = leitura.dados!.nota;
  const tipo = tipoDaNota(leitura)!;
  const enviado = (categoria: string) =>
    leitura.arquivos.filter((a) => a.categoria === categoria && a.estado === 'enviado').length;
  return {
    numero: nota.numero,
    documento: nota.documento === 'nf-venda' ? 'nf-venda' : 'nfd',
    tipo,
    nfOrigem: nota.documento === 'nfd' ? (nota.nfOrigem?.numero ?? null) : null,
    percentualDevolvido: nota.percentualDevolvido,
    emissao: Date.parse(nota.emissao),
    motivo: tipo === 'rejeicao' ? leitura.motivo.trim() : (nota.motivo ?? ''),
    observacoes: leitura.observacoes.trim(),
    itens: nota.itens,
    volumes: nota.volumes.quantidade,
    especie: nota.volumes.especie,
    pesoBruto: nota.pesoBruto,
    pallets: leitura.pallets.trim() ? Number(leitura.pallets.trim()) : null,
    valorCentavos: Math.round(nota.valorTotal * 100),
    anexos: {
      fotos: config.emailNfd.anexos.fotos ? enviado('foto') : 0,
      comunicados: enviado('comunicado'),
      danfe: config.emailNfd.anexos.danfe && config.envio.danfeDisponivel,
      xml: config.emailNfd.anexos.xml,
    },
  };
}

/**
 * Prévia de cada e-mail (rodada 3a, tela 3), com o mesmo modelo que o Worker usa ao enviar.
 * Antes de lançar ainda não há código do lançamento nem o tamanho real dos anexos.
 */
export function montarPrevias(
  grupos: GrupoFornecedor[],
  fornecedores: FornecedorDaPrevia[],
  fixos: string[],
  config: ConfigEnvio,
  usuario: { id: number; nome: string; temAssinatura: boolean },
): PreviaDoEmail[] {
  return grupos.map((grupo) => {
    const cadastro = fornecedores.find((f) => f.cnpj === grupo.cnpj);
    const para = cadastro?.para ?? fixos;
    const copia = cadastro?.copia ?? [];
    const notas = grupo.leituras.map((l) => notaDoEmail(l, config));
    const anexos = {
      fotos: notas.reduce((s, n) => s + n.anexos.fotos, 0),
      comunicados: notas.reduce((s, n) => s + n.anexos.comunicados, 0),
      danfes: notas.filter((n) => n.anexos.danfe).length,
      xmls: notas.filter((n) => n.anexos.xml).length,
    };
    const testes = config.envio.ambienteTestes;
    const dados: DadosEmailNfd = {
      // Antes de lançar ainda não há código.
      codigo: 'LAN-······',
      momento: Date.now(),
      usuario: usuario.nome,
      fornecedor: {
        razaoSocial: cadastro?.razaoSocial ?? grupo.razaoSocial,
        cnpj: grupo.cnpj,
        filial: cadastro?.filial ?? null,
        comerciais: cadastro?.comerciais ?? [],
      },
      notas,
      partes: [{ ...anexos, notas: notas.map((n) => n.numero) }],
      ambienteTestes: testes
        ? { destinatariosReais: [...para, ...copia], redirecionadoPara: testes }
        : null,
      imagens: {
        logo: '/marca/logo.png',
        assinatura: usuario.temAssinatura ? `/api/perfil/assinatura/${usuario.id}` : null,
      },
      modelo: config.emailNfd.modelo,
      visual: config.emailNfd.visual,
    };
    const email = montarEmailNfd(dados, config.emailNfd.notasDetalhadas);
    return {
      cnpj: grupo.cnpj,
      razaoSocial: dados.fornecedor.razaoSocial,
      notas: notas.length,
      valorCentavos: grupo.valorCentavos,
      para: testes ? testes : para,
      copia: testes ? [] : copia,
      redirecionado: Boolean(testes),
      assunto: email.assunto,
      html: email.html,
      anexos,
    };
  });
}

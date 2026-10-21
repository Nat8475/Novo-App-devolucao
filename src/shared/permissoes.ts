/**
 * Permissões que o Admin marca em cada cargo: lista dos requisitos §5.2, com os grupos,
 * nomes e acréscimos do protótipo aprovado (rodada 3c: "Exportar dados" e "Catálogo de produtos").
 * A chave é gravada no banco: não renomeie uma chave já em uso; crie outra e migre os cargos.
 */
export const GRUPOS_PERMISSOES = [
  {
    titulo: 'Operação',
    permissoes: {
      lancarNfd: 'Lançar NFDs e enviar e-mail de NFD',
      lancamentoManual: 'Lançamento manual (sem XML)',
      gerenciarTransferencias: 'Criar, reagendar e cancelar transferências',
      registrarEntrega: 'Registrar entrega',
      conferencia: 'Conferência por bipagem',
      baixaVenda: 'Baixa para venda',
      reabertura: 'Reabertura',
      lixeira: 'Excluir e restaurar da lixeira',
      gerenciarRelatorios: 'Gerar e enviar relatórios',
    },
  },
  {
    titulo: 'Consulta',
    /** Grupo que fica liberado num cargo "Somente leitura". */
    somenteLeitura: true,
    permissoes: {
      consultar: 'Consultar notas, transferências e relatórios',
      exportar: 'Exportar dados',
      publicarVisoes: 'Publicar visões para um cargo ou para todos',
    },
  },
  {
    titulo: 'Cadastros',
    permissoes: {
      cadastrarFornecedores: 'Cadastrar fornecedores',
      catalogoProdutos: 'Catálogo de produtos',
      cadastrarFiliais: 'Filiais, comerciais e e-mails fixos',
    },
  },
  {
    titulo: 'Administração',
    permissoes: {
      gerenciarUsuarios: 'Usuários e cargos',
      painelAdmin: 'Painel Admin (configurações)',
      auditoria: 'Auditoria',
      backup: 'Backup e restauração',
    },
  },
] as const;

type Grupo = (typeof GRUPOS_PERMISSOES)[number];

type ChavesDe<G> = G extends { permissoes: infer P } ? Extract<keyof P, string> : never;

export type Permissao = ChavesDe<Grupo>;

/** Nome exibido de cada permissão. */
export const PERMISSOES = Object.fromEntries(
  GRUPOS_PERMISSOES.flatMap((grupo) => Object.entries(grupo.permissoes)),
) as Record<Permissao, string>;

export const TODAS_PERMISSOES = Object.keys(PERMISSOES) as Permissao[];

/** Permissões que um cargo "Somente leitura" pode ter. */
export const PERMISSOES_LEITURA = GRUPOS_PERMISSOES.filter(
  (grupo) => 'somenteLeitura' in grupo && grupo.somenteLeitura,
).flatMap((grupo) => Object.keys(grupo.permissoes)) as Permissao[];

export function ehPermissao(valor: string): valor is Permissao {
  return Object.hasOwn(PERMISSOES, valor);
}

/** Um cargo é "somente leitura" quando só tem permissões de consulta. */
export function ehSomenteLeitura(permissoes: readonly string[]): boolean {
  return permissoes.every((p) => (PERMISSOES_LEITURA as readonly string[]).includes(p));
}

/** Nome do cargo pré-criado, protegido e com todas as permissões (requisitos §5.2). */
export const CARGO_ADMINISTRADOR = 'Administrador';

/**
 * Diz se o cargo tem a permissão. O cargo protegido (Administrador) tem todas,
 * inclusive as que forem criadas depois.
 */
export function cargoTemPermissao(
  cargo: { protegido: boolean; permissoes: readonly string[] },
  permissao: Permissao,
): boolean {
  return cargo.protegido || cargo.permissoes.includes(permissao);
}

/** Todas as permissões de um cargo (o protegido tem todas). */
export function permissoesDoCargo(cargo: {
  protegido: boolean;
  permissoes: readonly string[];
}): Permissao[] {
  return TODAS_PERMISSOES.filter((p) => cargoTemPermissao(cargo, p));
}

/**
 * Ninguém concede o que não tem: diz se quem tem `minhas` pode criar ou dar um cargo
 * com `permissoes`, ou mexer num usuário ou cargo que as tenha. Evita que quem cuida de
 * usuários se promova a Administrador.
 */
export function podeConceder(minhas: readonly Permissao[], permissoes: readonly string[]): boolean {
  return permissoes.every((p) => !ehPermissao(p) || minhas.includes(p));
}

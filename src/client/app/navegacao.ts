import {
  Building2,
  ClipboardCheck,
  FileText,
  Inbox,
  LayoutGrid,
  ScanBarcode,
  Settings,
  Truck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Permissao } from '@/shared/permissoes';

export type ItemMenu = {
  titulo: string;
  /** Nome curto do trilho de ícones do tablet (rodada 8). */
  tituloCurto: string;
  caminho: string;
  icone: LucideIcon;
  /** Fase da entrega em que a tela fica pronta (requisitos §19.3). */
  fase: 1 | 2 | 3;
  /** Basta ter uma destas permissões para ver o item (sem nenhuma, o item some do menu). */
  permissoes?: Permissao[];
};

export type GrupoMenu = { titulo: string; itens: ItemMenu[] };

/** Itens do menu, na ordem aprovada na rodada 2 (docs/prototipos/rodada-2/3-estrutura.html). */
export const menu: GrupoMenu[] = [
  {
    titulo: 'Operação',
    itens: [
      {
        titulo: 'Lançamento',
        tituloCurto: 'Lançar',
        caminho: '/lancamento',
        icone: ScanBarcode,
        fase: 1,
        permissoes: ['lancarNfd', 'lancamentoManual'],
      },
      {
        titulo: 'Notas',
        tituloCurto: 'Notas',
        caminho: '/notas',
        icone: Inbox,
        fase: 1,
        permissoes: ['consultar', 'lancarNfd', 'lancamentoManual'],
      },
      {
        titulo: 'Transferências',
        tituloCurto: 'Transf.',
        caminho: '/transferencias',
        icone: Truck,
        fase: 2,
      },
      {
        titulo: 'Conferência',
        tituloCurto: 'Conferir',
        caminho: '/conferencia',
        icone: ClipboardCheck,
        fase: 2,
      },
    ],
  },
  {
    titulo: 'Gestão',
    itens: [
      {
        titulo: 'Dashboard',
        tituloCurto: 'Painel',
        caminho: '/dashboard',
        icone: LayoutGrid,
        fase: 3,
      },
      {
        titulo: 'Relatórios',
        tituloCurto: 'Relatórios',
        caminho: '/relatorios',
        icone: FileText,
        fase: 3,
      },
    ],
  },
  {
    titulo: 'Cadastros',
    itens: [
      {
        titulo: 'Fornecedores',
        tituloCurto: 'Fornec.',
        caminho: '/fornecedores',
        icone: Building2,
        fase: 1,
        permissoes: ['consultar', 'cadastrarFornecedores'],
      },
      {
        titulo: 'Filiais e comerciais',
        tituloCurto: 'Filiais',
        caminho: '/filiais-e-comerciais',
        icone: Users,
        fase: 1,
        permissoes: ['consultar', 'cadastrarFiliais'],
      },
    ],
  },
  {
    titulo: 'Sistema',
    itens: [
      {
        titulo: 'Painel Admin',
        tituloCurto: 'Admin',
        caminho: '/painel-admin',
        icone: Settings,
        fase: 1,
        permissoes: ['painelAdmin', 'gerenciarUsuarios', 'cadastrarFiliais', 'auditoria'],
      },
    ],
  },
];

export const itensMenu = menu.flatMap((grupo) => grupo.itens);

/** Nome da tela pelo endereço (barra do coletor, "Algo deu errado"); `undefined` se não for do menu. */
export function tituloDaTela(caminho: string): string | undefined {
  if (caminho.startsWith('/perfil')) return 'Meu perfil';
  return itensMenu.find((item) => caminho.startsWith(item.caminho))?.titulo;
}

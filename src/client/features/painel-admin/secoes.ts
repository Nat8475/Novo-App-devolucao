import {
  Archive,
  AtSign,
  Bookmark,
  Building,
  Cloud,
  FileText,
  History,
  Link2,
  ListChecks,
  Mail,
  Palette,
  Plug,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Permissao } from '@/shared/permissoes';

export type SecaoAdmin = {
  titulo: string;
  caminho: string;
  icone: LucideIcon;
  permissao: Permissao;
};

/**
 * Seções do Painel Admin (rodada 3c), agrupadas como no protótipo.
 * Cada seção entra aqui quando a tela dela fica pronta.
 */
export const GRUPOS_ADMIN: { titulo: string; secoes: SecaoAdmin[] }[] = [
  {
    titulo: 'Geral',
    secoes: [
      {
        titulo: 'Identidade e padrões',
        caminho: '/painel-admin/identidade-e-padroes',
        icone: SlidersHorizontal,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Visões publicadas',
        caminho: '/painel-admin/visoes-publicadas',
        icone: Bookmark,
        permissao: 'publicarVisoes',
      },
      {
        titulo: 'Destaques globais',
        caminho: '/painel-admin/destaques',
        icone: Palette,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Documentos impressos',
        caminho: '/painel-admin/documentos',
        icone: FileText,
        permissao: 'painelAdmin',
      },
    ],
  },
  {
    titulo: 'E-mails',
    secoes: [
      {
        titulo: 'E-mails fixos',
        caminho: '/painel-admin/emails-fixos',
        icone: AtSign,
        permissao: 'cadastrarFiliais',
      },
      {
        titulo: 'Modelos e envio',
        caminho: '/painel-admin/modelos-e-envio',
        icone: Mail,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Histórico de e-mails',
        caminho: '/painel-admin/historico-de-emails',
        icone: History,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Empresas emissoras',
        caminho: '/painel-admin/empresas-emissoras',
        icone: Building,
        permissao: 'painelAdmin',
      },
    ],
  },
  {
    titulo: 'Regras',
    secoes: [
      {
        titulo: 'Listas editáveis',
        caminho: '/painel-admin/listas-editaveis',
        icone: ListChecks,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Confirmação pela filial',
        caminho: '/painel-admin/confirmacao-pela-filial',
        icone: Link2,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Retenção',
        caminho: '/painel-admin/retencao',
        icone: Archive,
        permissao: 'painelAdmin',
      },
    ],
  },
  {
    titulo: 'Acesso',
    secoes: [
      {
        titulo: 'Usuários',
        caminho: '/painel-admin/usuarios',
        icone: Users,
        permissao: 'gerenciarUsuarios',
      },
      {
        titulo: 'Cargos e permissões',
        caminho: '/painel-admin/cargos',
        icone: ShieldCheck,
        permissao: 'gerenciarUsuarios',
      },
    ],
  },
  {
    titulo: 'Sistema',
    secoes: [
      {
        titulo: 'Integrações',
        caminho: '/painel-admin/integracoes',
        icone: Plug,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Cloudflare',
        caminho: '/painel-admin/cloudflare',
        icone: Cloud,
        permissao: 'painelAdmin',
      },
    ],
  },
];

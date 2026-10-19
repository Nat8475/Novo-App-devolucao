import {
  Archive,
  AtSign,
  BellRing,
  Bookmark,
  Building,
  Cloud,
  FileText,
  Gauge,
  History,
  Link2,
  ListChecks,
  Mail,
  Megaphone,
  Menu,
  Palette,
  Plug,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  TextCursorInput,
  Trophy,
  Tv,
  Users,
  Webhook,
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
 * Seções do Painel Admin, agrupadas e na ordem do protótipo (rodada 7, `5-painel-admin.html`).
 * Visões publicadas e destaques globais ficam separados (decisão do usuário, 13/10).
 */
export const GRUPOS_ADMIN: { titulo: string; secoes: SecaoAdmin[] }[] = [
  {
    titulo: 'Geral',
    secoes: [
      {
        titulo: 'Aviso geral',
        caminho: '/painel-admin/aviso-geral',
        icone: Megaphone,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Identidade e padrões',
        caminho: '/painel-admin/identidade-e-padroes',
        icone: SlidersHorizontal,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Organização do menu',
        caminho: '/painel-admin/organizacao-do-menu',
        icone: Menu,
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
        titulo: 'Visual dos documentos',
        caminho: '/painel-admin/documentos',
        icone: FileText,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Listas editáveis',
        caminho: '/painel-admin/listas-editaveis',
        icone: ListChecks,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Campos personalizados',
        caminho: '/painel-admin/campos-personalizados',
        icone: TextCursorInput,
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
        titulo: 'Prazos e alertas',
        caminho: '/painel-admin/prazos-e-alertas',
        icone: BellRing,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Retenção',
        caminho: '/painel-admin/retencao',
        icone: Archive,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Confirmação pela filial',
        caminho: '/painel-admin/confirmacao-pela-filial',
        icone: Link2,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Metas e conquistas',
        caminho: '/painel-admin/metas-e-conquistas',
        icone: Trophy,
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
        titulo: 'Auditoria',
        caminho: '/painel-admin/auditoria',
        icone: ScrollText,
        permissao: 'auditoria',
      },
      {
        titulo: 'Modo TV',
        caminho: '/painel-admin/modo-tv',
        icone: Tv,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Produtividade e consumo',
        caminho: '/painel-admin/produtividade-e-consumo',
        icone: Gauge,
        permissao: 'painelAdmin',
      },
      {
        titulo: 'Webhooks',
        caminho: '/painel-admin/webhooks',
        icone: Webhook,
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

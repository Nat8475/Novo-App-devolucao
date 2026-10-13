import { z } from 'zod';

/** Token e conta da Cloudflare digitados em Painel Admin › Cloudflare (só para ler o uso). */
export const credencialCloudflareSchema = z.object({
  apiToken: z
    .string()
    .trim()
    .min(20, 'O token parece curto demais. Copie de novo do painel da Cloudflare.')
    .max(300, 'O token parece longo demais. Copie de novo do painel da Cloudflare.')
    .regex(/^\S+$/, 'O token não tem espaços. Copie de novo do painel da Cloudflare.'),
  accountId: z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{32}$/, 'O ID da conta tem 32 letras e números. Copie do painel.'),
});

export type CredencialCloudflare = z.infer<typeof credencialCloudflareSchema>;

/** Como a leitura do uso da conta está funcionando neste ambiente. */
export type ModoUsoCloudflare = 'real' | 'simulado' | 'nao-configurado';

/** Uso da conta no período (mês atual), lido da API de análises da Cloudflare. */
export type UsoCloudflare = {
  inicio: number;
  fim: number;
  /** Total do mês de todos os Workers da conta. */
  requisicoes: number;
  erros: number;
  /** Início da janela da divisão por Worker (a Cloudflare só informa o nome em até 7 dias). */
  workersDesde: number;
  /** Um item por Worker da conta (produção e testes), a partir de `workersDesde`. */
  workers: { nome: string; requisicoes: number; erros: number }[];
  banco: {
    consultasLeitura: number;
    consultasEscrita: number;
    linhasLidas: number;
    linhasEscritas: number;
  };
  arquivos: { operacoes: number; objetos: number; bytes: number };
};

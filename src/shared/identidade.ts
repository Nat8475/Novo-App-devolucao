import { z } from 'zod';

/**
 * Identidade do sistema e formato de dados (requisitos §17; rodada 3c, "Identidade e padrões").
 * Vai na configuração `identidade`. A cor padrão fica nos padrões dos usuários novos
 * (`padroes-usuarios.ts`).
 */

export const NOME_PADRAO = 'RMS Transben · Controle de devoluções';

/** Imagens da identidade guardadas no R2 (o caminho é gravado na configuração). */
export const IMAGENS_IDENTIDADE = ['logo', 'icone', 'imagemLogin'] as const;

export type ImagemIdentidade = (typeof IMAGENS_IDENTIDADE)[number];

export const PASTA_IDENTIDADE = 'identidade/';

/** Tipos aceitos por imagem (o ícone da aba e o logo aceitam SVG; a imagem do login, não). */
export const TIPOS_IMAGEM_IDENTIDADE: Record<ImagemIdentidade, Record<string, string>> = {
  logo: { 'image/png': 'png', 'image/svg+xml': 'svg', 'image/webp': 'webp', 'image/jpeg': 'jpg' },
  icone: { 'image/png': 'png', 'image/svg+xml': 'svg' },
  imagemLogin: { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' },
};

export const MAXIMO_IMAGEM_IDENTIDADE_BYTES: Record<ImagemIdentidade, number> = {
  logo: 1024 * 1024,
  icone: 256 * 1024,
  imagemLogin: 5 * 1024 * 1024,
};

export const ROTULOS_IMAGEM_IDENTIDADE: Record<ImagemIdentidade, string> = {
  logo: 'logo',
  icone: 'ícone da aba',
  imagemLogin: 'imagem da tela de login',
};

const FORMATOS_LEGIVEIS: Record<ImagemIdentidade, string> = {
  logo: 'SVG, PNG, WebP ou JPG',
  icone: 'PNG ou SVG',
  imagemLogin: 'PNG, JPG ou WebP',
};

/** Confere a imagem antes de enviar; devolve a mensagem para a tela ou null. */
export function conferirImagemIdentidade(
  tipo: ImagemIdentidade,
  arquivo: { type: string; size: number },
): string | null {
  const rotulo = ROTULOS_IMAGEM_IDENTIDADE[tipo];
  if (!TIPOS_IMAGEM_IDENTIDADE[tipo][arquivo.type]) {
    return `Envie o ${rotulo} em ${FORMATOS_LEGIVEIS[tipo]}.`;
  }
  const maximo = MAXIMO_IMAGEM_IDENTIDADE_BYTES[tipo];
  if (arquivo.size > maximo) {
    const texto = maximo >= 1024 * 1024 ? `${maximo / 1024 / 1024} MB` : `${maximo / 1024} KB`;
    return `O ${rotulo} pode ter até ${texto}.`;
  }
  return null;
}

/** Caminho no R2 de uma imagem da identidade: `identidade/logo/<id>.png`. */
export function caminhoImagemValido(tipo: ImagemIdentidade, caminho: string): boolean {
  return new RegExp(`^identidade/${tipo}/[\\w-]+\\.(png|jpg|webp|svg)$`).test(caminho);
}

const imagem = (tipo: ImagemIdentidade) =>
  z
    .string()
    .refine((c) => caminhoImagemValido(tipo, c), 'Imagem inválida. Envie de novo.')
    .nullable()
    .default(null);

/** Formatos de data completos oferecidos (rodada 3c, "Formato de data"). */
export const FORMATOS_DATA = ['dd/mm/aaaa', 'dd/mm/aa', 'aaaa-mm-dd'] as const;

export type FormatoData = (typeof FORMATOS_DATA)[number];

export const formatoDadosSchema = z.object({
  /** Casas decimais do peso (kg). */
  casasPeso: z
    .number({ error: 'Casas decimais de peso: de 0 a 3.' })
    .int('Casas decimais de peso: use um número inteiro.')
    .min(0, 'Casas decimais de peso: de 0 a 3.')
    .max(3, 'Casas decimais de peso: de 0 a 3.')
    .default(1),
  formatoData: z.enum(FORMATOS_DATA).default('dd/mm/aaaa'),
});

export type FormatoDados = z.infer<typeof formatoDadosSchema>;

export const identidadeSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(1, 'Informe o nome do sistema.')
    .max(60, 'O nome do sistema pode ter até 60 caracteres.')
    .default(NOME_PADRAO),
  /** Caminhos no R2; null = imagem padrão do sistema (`public/marca`, `public/icones`). */
  logo: imagem('logo'),
  icone: imagem('icone'),
  imagemLogin: imagem('imagemLogin'),
  formato: formatoDadosSchema.prefault({}),
});

export type Identidade = z.infer<typeof identidadeSchema>;

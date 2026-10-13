import { z } from 'zod';
import { somenteDigitos, validarCnpj } from './cnpj';
import { UFS } from './filiais';

/** Empresa que aparece nos documentos: timbrado, carimbo, local e data (requisitos §6.7). */
export const empresaEmissoraSchema = z.object({
  razaoSocial: z.string().trim().min(2, 'Informe a razão social.').max(160),
  /** Ex.: "Matriz financeira", "Matriz operacional". */
  papel: z.string().trim().max(40, 'Use no máximo 40 caracteres.').default(''),
  cnpj: z
    .string()
    .transform(somenteDigitos)
    .refine(validarCnpj, 'CNPJ inválido. Confira os números.'),
  inscricaoEstadual: z.string().trim().max(30).default(''),
  endereco: z.string().trim().max(200).default(''),
  cidade: z.string().trim().min(1, 'Informe a cidade.').max(80),
  uf: z.enum(UFS, { error: 'Escolha a UF.' }),
  telefone: z.string().trim().max(30).default(''),
  email: z.union([z.literal(''), z.email({ error: 'Informe um e-mail válido.' })]).default(''),
});

export type DadosEmpresaEmissora = z.output<typeof empresaEmissoraSchema>;

/** Documentos que usam as empresas emissoras (rodada 3b, "Uso em cada documento"). */
export const DOCUMENTOS_EMPRESA = [
  'comunicado',
  'ficha002',
  'protocolo',
  'documentosCarga',
  'relatorios',
] as const;

export type DocumentoEmpresa = (typeof DOCUMENTOS_EMPRESA)[number];

export const ROTULOS_DOCUMENTO: Record<DocumentoEmpresa, string> = {
  comunicado: 'Comunicado de retorno',
  ficha002: 'Ficha 002 – Depósito',
  protocolo: 'Protocolo de notas entregues',
  documentosCarga: 'Documentos de carga',
  relatorios: 'Relatórios em PDF',
};

/** Partes de cada documento: qual empresa no timbrado, no carimbo e no "local e data". */
export const PARTES_DOCUMENTO = ['timbrado', 'carimbo', 'local'] as const;

export type ParteDocumento = (typeof PARTES_DOCUMENTO)[number];

export const ROTULOS_PARTE: Record<ParteDocumento, string> = {
  timbrado: 'Timbrado',
  carimbo: 'Carimbo',
  local: 'Local e data',
};

const usoDocumento = z.object({
  timbrado: z.number().int().positive().nullable().default(null),
  carimbo: z.number().int().positive().nullable().default(null),
  local: z.number().int().positive().nullable().default(null),
});

/** Uso das empresas em cada documento (id da empresa ou null = não aparece). */
export const usoEmpresasSchema = z.object(
  Object.fromEntries(DOCUMENTOS_EMPRESA.map((d) => [d, usoDocumento.prefault({})])) as Record<
    DocumentoEmpresa,
    z.ZodPrefault<typeof usoDocumento>
  >,
);

export type UsoEmpresas = z.output<typeof usoEmpresasSchema>;

/** Ids de empresas usados em algum documento. */
export function empresasEmUso(uso: UsoEmpresas): number[] {
  return [
    ...new Set(
      DOCUMENTOS_EMPRESA.flatMap((d) => PARTES_DOCUMENTO.map((p) => uso[d][p])).filter(
        (id): id is number => id != null,
      ),
    ),
  ];
}

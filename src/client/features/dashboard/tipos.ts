import type { CALCULOS_SITUACAO } from '@/worker/services/dashboard';
import type { CALCULOS_ANALISE } from '@/worker/services/dashboard-analise';

type Calculos = typeof CALCULOS_SITUACAO & typeof CALCULOS_ANALISE;

/** Dados de cada bloco, como a API devolve (`GET /api/dashboard`). */
export type DadosBloco<K extends keyof Calculos> = Awaited<ReturnType<Calculos[K]>>;

import { ListFilter, ScanBarcode } from 'lucide-react';
import { Link } from 'react-router';
import type { TipoNota } from '@/shared/alertas';
import {
  descreverMovimento,
  explicarAlternativas,
  explicarSemResultado,
  rotuloVerTipo,
  type AbaNotas,
  type FiltrosNotas,
} from '@/shared/lista-notas';
import { EstadoVazio, SemResultado } from '@/client/components/estado-vazio';
import { Placa } from '@/client/components/placa';
import { Button } from '@/client/components/ui/button';
import { rotuloNota } from './rotulo-nota';
import type { ListaNotas } from './usar-notas';

/** Aba sem notas e sem filtros: o que dizer (rodada 8, "Notas · nada pendente"). */
const ABA_VAZIA: Record<
  Exclude<AbaNotas, 'todas'>,
  { titulo: string; texto: string; boaNoticia: boolean }
> = {
  pendentes: {
    titulo: 'Nenhuma nota pendente',
    texto:
      'Todas as NFDs já foram transferidas ou devolvidas. Quando chegar nota nova, ela aparece aqui assim que for lançada.',
    boaNoticia: true,
  },
  paradas: {
    titulo: 'Nenhuma nota parada',
    texto: 'Todas as notas pendentes estão dentro do prazo do fornecedor.',
    boaNoticia: true,
  },
  'em-transferencia': {
    titulo: 'Nenhuma nota em transferência',
    texto: 'As notas aparecem aqui quando entram numa transferência.',
    boaNoticia: false,
  },
  arquivadas: {
    titulo: 'Nenhuma nota arquivada',
    texto: 'As notas arquivadas aparecem aqui.',
    boaNoticia: false,
  },
};

/**
 * Lista de notas vazia (rodada 8), no computador e no celular: filtro sem resultado explica o que
 * os filtros escondem; aba vazia sem filtro é boa notícia (Pendentes, Paradas) ou diz quando as
 * notas aparecem; sem nenhuma nota lançada, o primeiro uso leva ao lançamento.
 */
export function ListaNotasVazia({
  data,
  filtros,
  temFiltro,
  podeLancar,
  aoLimpar,
  aoVerTodas,
  aoVerTipo,
  aoAbrir,
  tamanho = 'pagina',
}: {
  data: ListaNotas;
  filtros: FiltrosNotas;
  /** Algum filtro além da aba (tipo, fornecedor, filial, entrada, lançamento, busca). */
  temFiltro: boolean;
  podeLancar: boolean;
  aoLimpar: () => void;
  /** Abre a aba "Todas" com os mesmos filtros. */
  aoVerTodas: () => void;
  /** Troca o filtro de tipo (sugestão "Ver as 2 avarias"). */
  aoVerTipo: (tipo: TipoNota) => void;
  /** Abre uma nota das "Últimas movimentadas". */
  aoAbrir: (id: number) => void;
  tamanho?: 'pagina' | 'bloco';
}) {
  const novoLancamento = podeLancar && (
    <Button asChild>
      <Link to="/lancamento">
        <ScanBarcode aria-hidden />
        Novo lançamento
      </Link>
    </Button>
  );

  if (temFiltro) {
    const sugestaoTipo = data.alternativas?.porTipo[0];
    const nomes = {
      fornecedor: data.opcoes.fornecedores.find((f) => f.id === filtros.fornecedorId)?.razaoSocial,
      filial: (() => {
        const f = data.opcoes.filiais.find((x) => x.id === filtros.filialId);
        return f && `${f.codigo} – ${f.nome}`;
      })(),
    };
    return (
      <SemResultado
        titulo="Nenhuma nota com estes filtros"
        tamanho={tamanho}
        aoLimpar={aoLimpar}
        acoes={
          <>
            {sugestaoTipo && (
              <Button variant="secondary" onClick={() => aoVerTipo(sugestaoTipo.tipo)}>
                {rotuloVerTipo(sugestaoTipo)}
              </Button>
            )}
            {filtros.aba !== 'todas' && (
              <Button variant="ghost" onClick={aoVerTodas}>
                <ListFilter aria-hidden />
                Procurar em todos os status
              </Button>
            )}
          </>
        }
      >
        {explicarSemResultado(filtros, nomes)}{' '}
        {explicarAlternativas(filtros, data.alternativas) ||
          'Mude ou limpe os filtros para ver mais notas.'}
      </SemResultado>
    );
  }

  if (data.contadores.todas === 0) {
    return (
      <EstadoVazio titulo="Nenhuma nota lançada ainda" tamanho={tamanho} acoes={novoLancamento}>
        As notas aparecem aqui depois do lançamento: leia o código de barras de cada DANFE ou lance
        manualmente.
      </EstadoVazio>
    );
  }

  if (filtros.aba === 'todas') {
    return <EstadoVazio titulo="Nenhuma nota aqui" tamanho={tamanho} />;
  }

  const vazia = ABA_VAZIA[filtros.aba];
  const movimentadas = filtros.aba === 'pendentes' ? data.ultimasMovimentadas : [];
  return (
    <>
      <EstadoVazio
        titulo={vazia.titulo}
        tom={vazia.boaNoticia ? 'ok' : 'neutro'}
        tamanho={tamanho}
        acoes={
          <>
            {filtros.aba === 'pendentes' && novoLancamento}
            <Button variant="secondary" onClick={aoVerTodas}>
              Ver todas as notas
            </Button>
          </>
        }
      >
        {vazia.texto}
      </EstadoVazio>
      {movimentadas.length > 0 && (
        <section
          aria-labelledby="ultimas-movimentadas"
          className="mx-auto mb-8 w-full max-w-130 px-6"
        >
          <h3 id="ultimas-movimentadas" className="t-label mb-1.5 text-ink3">
            Últimas movimentadas
          </h3>
          <ul className="flex flex-col">
            {movimentadas.map((n) => (
              <li key={n.id} className="border-b border-line2 last:border-0">
                <button
                  type="button"
                  onClick={() => aoAbrir(n.id)}
                  aria-label={`Abrir a nota ${rotuloNota(n)}`}
                  className="flex w-full items-center gap-3 py-2 text-left text-[0.875rem] hover:bg-surface2"
                >
                  <Placa>{rotuloNota(n)}</Placa>
                  <span className="min-w-0 flex-1 truncate font-semibold">{n.razaoSocial}</span>
                  <span className="shrink-0 text-ink3">
                    {descreverMovimento(n.status, n.atualizadoEm)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

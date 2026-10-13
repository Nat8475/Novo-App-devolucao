import { ListFilter, ScanBarcode } from 'lucide-react';
import { Link } from 'react-router';
import { explicarSemResultado, type AbaNotas, type FiltrosNotas } from '@/shared/lista-notas';
import { EstadoVazio, SemResultado } from '@/client/components/estado-vazio';
import { Button } from '@/client/components/ui/button';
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
          filtros.aba !== 'todas' && (
            <Button variant="ghost" onClick={aoVerTodas}>
              <ListFilter aria-hidden />
              Procurar em todos os status
            </Button>
          )
        }
      >
        {explicarSemResultado(filtros, nomes)} Mude ou limpe os filtros para ver mais notas.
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
  return (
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
  );
}

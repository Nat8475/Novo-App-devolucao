import { Carregando, Esqueleto } from '@/client/components/carregando';
import { Aviso } from '@/client/components/ui/aviso';
import { useConfigLancamento } from './usar-lancamento';

/**
 * Enquanto as configurações do lançamento (envio, anexos, fotos) carregam, o esqueleto das opções
 * de envio no lugar delas; se não carregarem, o que houve e o que fazer (o botão de lançar fica
 * desabilitado até lá). Depois de carregadas, não mostra nada.
 */
export function CarregandoConfigLancamento() {
  const { data, isPending, error, refetch, isFetching } = useConfigLancamento();
  if (data) return null;
  if (isPending) {
    return (
      <Carregando rotulo="Carregando as opções de envio…">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <Esqueleto className="h-2.5 w-1/4" />
            <Esqueleto className="h-ctl w-full rounded-m" />
          </div>
          <div className="flex gap-2">
            <Esqueleto className="h-ctl-s flex-1 rounded-m" />
            <Esqueleto className="h-ctl-s flex-1 rounded-m" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Esqueleto className="h-6 w-16 rounded-s" />
            <Esqueleto className="h-6 w-20 rounded-s" />
            <Esqueleto className="h-6 w-14 rounded-s" />
          </div>
        </div>
      </Carregando>
    );
  }
  return (
    <Aviso tom="alerta">
      Não foi possível carregar as opções de envio. {error?.message}{' '}
      <button
        type="button"
        disabled={isFetching}
        onClick={() => void refetch()}
        className="font-semibold underline"
      >
        {isFetching ? 'Tentando…' : 'Tentar de novo'}
      </button>
    </Aviso>
  );
}

import { HandCoins, RotateCcw } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { podeReabrir, podeVender } from '@/shared/movimentacoes';
import type { StatusNota } from '@/shared/notas';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { useNomesStatus } from '@/client/features/status/usar-status';
import type { PropsAcoesEmLote } from '@/client/features/notas/acoes-em-lote';
import type { NotaDaLista } from '@/client/features/notas/usar-notas';
import { DialogoReabrir } from './dialogo-reabrir';
import { DialogoVenda } from './dialogo-venda';
import type { NotaDaJanela } from './janela';

function paraJanela(n: NotaDaLista, nomes: Record<StatusNota, string>): NotaDaJanela {
  return {
    id: n.id,
    numero: n.numero,
    fornecedor: n.razaoSocial,
    valorCentavos: n.valorCentavos,
    complemento: n.status === 'pendente' ? `${n.volumes} cxs` : nomes[n.status],
  };
}

/**
 * Ações em lote na barra das notas selecionadas (rodada 3a, tela 1): "Baixa para venda" quando
 * todas estão pendentes; "Reabrir" quando todas estão devolvidas ou vendidas.
 */
export function AcoesLoteVenda({ notas, aoConcluir }: PropsAcoesEmLote) {
  const { data: usuario } = useSessao();
  const nomes = useNomesStatus();
  const [aberta, setAberta] = useState<'venda' | 'reabrir' | null>(null);
  const permissoes = usuario?.permissoes ?? [];
  const vender = permissoes.includes('baixaVenda') && notas.length > 0 && notas.every(podeVender);
  const reabrir = permissoes.includes('reabertura') && notas.length > 0 && notas.every(podeReabrir);
  if (!vender && !reabrir) return null;
  const janela = notas.map((n) => paraJanela(n, nomes));

  return (
    <>
      {vender && (
        <BotaoBarra onClick={() => setAberta('venda')} icone={<HandCoins aria-hidden />}>
          Baixa para venda
        </BotaoBarra>
      )}
      {reabrir && (
        <BotaoBarra onClick={() => setAberta('reabrir')} icone={<RotateCcw aria-hidden />}>
          Reabrir
        </BotaoBarra>
      )}
      {aberta === 'venda' && (
        <DialogoVenda notas={janela} aoFechar={() => setAberta(null)} aoConcluir={aoConcluir} />
      )}
      {aberta === 'reabrir' && (
        <DialogoReabrir notas={janela} aoFechar={() => setAberta(null)} aoConcluir={aoConcluir} />
      )}
    </>
  );
}

function BotaoBarra({
  onClick,
  icone,
  children,
}: {
  onClick: () => void;
  icone: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-ctl-s items-center gap-2 rounded-m bg-white/12 px-3 text-[0.84rem] font-semibold hover:bg-white/20 [&_svg]:size-4"
    >
      {icone}
      {children}
    </button>
  );
}

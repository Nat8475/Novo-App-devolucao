import { HandCoins, MapPin, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { podeLocalizar, podeReabrir, podeVender } from '@/shared/movimentacoes';
import { Button } from '@/client/components/ui/button';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { useNomesStatus } from '@/client/features/status/usar-status';
import type { PropsAcoesDaNota } from '@/client/features/notas/acoes-da-nota';
import { cn } from '@/client/lib/utils';
import { DialogoLocalizada } from './dialogo-localizada';
import { DialogoReabrir } from './dialogo-reabrir';
import { DialogoVenda } from './dialogo-venda';

/**
 * Ações no rodapé do detalhe da nota (computador e celular): Baixa para venda (pendente),
 * Reabrir (devolvida ou vendida) e "Localizada no CD" (falta arquivada).
 */
export function AcoesNotaVenda({ nota, celular }: PropsAcoesDaNota) {
  const { data: usuario } = useSessao();
  const nomes = useNomesStatus();
  const [aberta, setAberta] = useState<'venda' | 'reabrir' | 'localizada' | null>(null);
  const permissoes = usuario?.permissoes ?? [];
  const tem = (p: (typeof permissoes)[number]) => permissoes.includes(p);

  const acao =
    tem('baixaVenda') && podeVender(nota)
      ? ({ chave: 'venda', rotulo: 'Baixa para venda', Icone: HandCoins } as const)
      : tem('reabertura') && podeReabrir(nota)
        ? ({ chave: 'reabrir', rotulo: 'Reabrir', Icone: RotateCcw } as const)
        : (tem('lancarNfd') || tem('lancamentoManual')) && podeLocalizar(nota)
          ? ({ chave: 'localizada', rotulo: 'Localizada no CD', Icone: MapPin } as const)
          : null;
  if (!acao) return null;

  const janela = [
    {
      id: nota.id,
      numero: nota.numero,
      fornecedor: nota.fornecedor.razaoSocial,
      valorCentavos: nota.valorCentavos,
      complemento: nota.status === 'pendente' ? `${nota.volumes} cxs` : nomes[nota.status],
    },
  ];
  const fechar = () => setAberta(null);

  return (
    <>
      <Button
        variant={acao.chave === 'localizada' ? 'primary' : 'secondary'}
        className={cn(celular && 'h-12')}
        onClick={() => setAberta(acao.chave)}
      >
        <acao.Icone aria-hidden />
        {acao.rotulo}
      </Button>
      {aberta === 'venda' && <DialogoVenda notas={janela} aoFechar={fechar} />}
      {aberta === 'reabrir' && <DialogoReabrir notas={janela} aoFechar={fechar} />}
      {aberta === 'localizada' && <DialogoLocalizada notas={janela} aoFechar={fechar} />}
    </>
  );
}

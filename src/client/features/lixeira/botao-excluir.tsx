import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/client/components/ui/button';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { DialogoExcluir } from './dialogo-excluir';
import { useExcluirItem } from './usar-lixeira';

/**
 * "Excluir" (manda para a lixeira, com motivo) de uma transferência ou de um arquivo, para as
 * telas das outras áreas usarem. Só aparece para quem tem a permissão "lixeira".
 */
export function BotaoExcluir({
  entidade,
  id,
  descricao,
  aoExcluir,
  compacto,
}: {
  entidade: 'transferencia' | 'arquivo';
  id: number;
  /** Texto do que será excluído, para a confirmação (ex.: "TR-000120"). */
  descricao: string;
  /** Depois de excluir (ex.: voltar para a lista). */
  aoExcluir?: () => void;
  /** Botão só com o ícone (miniaturas). */
  compacto?: boolean;
}) {
  const { data: usuario } = useSessao();
  const excluir = useExcluirItem();
  const [aberto, setAberto] = useState(false);
  if (!usuario?.permissoes.includes('lixeira')) return null;
  return (
    <>
      <Button
        variant={compacto ? 'secondary' : 'ghost'}
        size={compacto ? 'icon' : 'md'}
        aria-label={compacto ? `Excluir ${descricao}` : undefined}
        title={compacto ? 'Excluir' : undefined}
        onClick={() => setAberto(true)}
      >
        <Trash2 aria-hidden />
        {!compacto && 'Excluir'}
      </Button>
      <DialogoExcluir
        aberto={aberto}
        aoFechar={() => {
          excluir.reset();
          setAberto(false);
        }}
        titulo={`Excluir ${descricao}?`}
        ocupado={excluir.isPending}
        erro={excluir.error?.message}
        aoConfirmar={(motivo) =>
          excluir.mutate(
            { tipo: entidade, id, motivo },
            {
              onSuccess: () => {
                setAberto(false);
                aoExcluir?.();
              },
            },
          )
        }
      >
        {entidade === 'transferencia'
          ? 'A transferência vai para a lixeira. Se ainda estiver em andamento, as notas voltam para Pendente.'
          : 'O arquivo sai da nota e vai para a lixeira.'}
      </DialogoExcluir>
    </>
  );
}

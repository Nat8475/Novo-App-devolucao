import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { notaPodeSerExcluida } from '@/shared/lixeira';
import type { StatusNota } from '@/shared/notas';
import { Button } from '@/client/components/ui/button';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { DialogoExcluir } from './dialogo-excluir';
import { useExcluirNotas } from './usar-lixeira';

/** "Excluir" de uma ou várias notas (pendentes ou arquivadas), com motivo. */
export function ExcluirNotas({
  notas,
  aoExcluir,
  celular,
}: {
  notas: { id: number; status: StatusNota }[];
  aoExcluir?: () => void;
  celular?: boolean;
}) {
  const { data: usuario } = useSessao();
  const excluir = useExcluirNotas();
  const [aberto, setAberto] = useState(false);
  if (!usuario?.permissoes.includes('lixeira') || !notas.length) return null;
  const podem = notas.every((n) => notaPodeSerExcluida(n.status));
  const texto = notas.length === 1 ? 'a nota' : `as ${notas.length} notas`;
  return (
    <>
      <Button
        variant="ghost"
        size={celular ? 'md' : 'sm'}
        disabled={!podem}
        title={podem ? undefined : 'Só notas pendentes ou arquivadas vão para a lixeira.'}
        onClick={() => setAberto(true)}
      >
        <Trash2 aria-hidden />
        Excluir
      </Button>
      <DialogoExcluir
        aberto={aberto}
        aoFechar={() => {
          excluir.reset();
          setAberto(false);
        }}
        titulo={notas.length === 1 ? 'Excluir a nota?' : `Excluir ${notas.length} notas?`}
        ocupado={excluir.isPending}
        erro={excluir.error?.message}
        aoConfirmar={(motivo) =>
          // mutateAsync: a nota some da tela ao excluir (o detalhe desmonta) e o callback de
          // `mutate` não rodaria; a promessa continua e leva para a lista.
          void excluir
            .mutateAsync({ ids: notas.map((n) => n.id), motivo })
            .then(() => {
              setAberto(false);
              aoExcluir?.();
            })
            .catch(() => undefined)
        }
      >
        {`Vai para a lixeira ${texto}. Restaurar traz de volta fotos, e-mails e histórico.`}
      </DialogoExcluir>
    </>
  );
}

import { useState, type ReactNode } from 'react';
import { MAXIMO_MOTIVO_EXCLUSAO } from '@/shared/lixeira';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { Confirmacao } from '@/client/components/ui/confirmacao';

/** Confirmação de "Excluir" com o motivo (obrigatório), usada por todas as áreas. */
export function DialogoExcluir({
  aberto,
  aoFechar,
  titulo,
  children,
  aoConfirmar,
  ocupado,
  erro,
}: {
  aberto: boolean;
  aoFechar: () => void;
  titulo: string;
  children: ReactNode;
  aoConfirmar: (motivo: string) => void;
  ocupado?: boolean;
  erro?: string | null;
}) {
  const [motivo, setMotivo] = useState('');
  const [tentou, setTentou] = useState(false);
  const vazio = !motivo.trim();
  return (
    <Confirmacao
      aberto={aberto}
      aoFechar={() => {
        setMotivo('');
        setTentou(false);
        aoFechar();
      }}
      titulo={titulo}
      rotuloConfirmar={ocupado ? 'Excluindo…' : 'Mandar para a lixeira'}
      ocupado={ocupado}
      aoConfirmar={() => {
        setTentou(true);
        if (!vazio) aoConfirmar(motivo.trim());
      }}
    >
      <p>{children}</p>
      <div className="mt-4">
        <Campo
          id="motivo-exclusao"
          rotulo="Motivo"
          erro={tentou && vazio ? 'Diga o motivo da exclusão.' : (erro ?? undefined)}
          dica="Fica na lixeira até o prazo; dá para restaurar até lá."
        >
          <Entrada
            id="motivo-exclusao"
            value={motivo}
            maxLength={MAXIMO_MOTIVO_EXCLUSAO}
            placeholder="Ex.: lançada em duplicidade"
            aria-invalid={tentou && vazio}
            onChange={(e) => setMotivo(e.target.value)}
          />
        </Campo>
      </div>
    </Confirmacao>
  );
}

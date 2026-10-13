import { CircleCheck } from 'lucide-react';
import { useState } from 'react';
import { formatarNumeroNota } from '@/shared/formatacao';
import { partesDaChave } from '@/shared/nfe/chave-acesso';
import { Button } from '@/client/components/ui/button';
import { LeitorCamera } from '@/client/features/camera/leitor-camera';

/**
 * Leitura contínua pela câmera no lançamento (tablet e coletor): cada DANFE lido entra na lista
 * na hora; "Ler a próxima" volta a ler e "Concluir" fecha a câmera.
 */
export function LeituraPelaCamera({
  aberta,
  aoFechar,
  aoLer,
}: {
  aberta: boolean;
  aoFechar: () => void;
  aoLer: (chave: string) => void;
}) {
  const [lida, setLida] = useState<string | null>(null);
  const fechar = () => {
    setLida(null);
    aoFechar();
  };
  return (
    <LeitorCamera
      aberto={aberta}
      aoFechar={fechar}
      aoLer={(chave) => {
        setLida(chave);
        aoLer(chave);
      }}
      resultado={
        lida && (
          <>
            <p className="flex items-center gap-2.5 font-semibold">
              <CircleCheck aria-hidden className="size-5 shrink-0 text-ok" />
              NFD {formatarNumeroNota(partesDaChave(lida).numero)} lida
            </p>
            <p className="mt-0.5 pl-7.5 text-[0.84rem] text-ink3">Entrou na lista de notas.</p>
            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              <Button variant="secondary" className="h-12" onClick={fechar}>
                Concluir
              </Button>
              <Button className="h-12" onClick={() => setLida(null)}>
                Ler a próxima
              </Button>
            </div>
          </>
        )
      }
    />
  );
}

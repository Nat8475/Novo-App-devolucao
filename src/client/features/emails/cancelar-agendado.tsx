import { CalendarX } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/client/components/ui/button';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import { useCancelarAgendado } from './usar-emails';

/** "Cancelar envio" de um e-mail ou relatório agendado, com confirmação (quem agendou ou admin). */
export function CancelarAgendado({ id, relatorio }: { id: number; relatorio?: boolean }) {
  const [aberto, setAberto] = useState(false);
  const cancelar = useCancelarAgendado();
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setAberto(true)}>
        <CalendarX aria-hidden />
        Cancelar envio
      </Button>
      <Confirmacao
        aberto={aberto}
        aoFechar={() => {
          setAberto(false);
          cancelar.reset();
        }}
        titulo={relatorio ? 'Cancelar o envio do relatório?' : 'Cancelar o envio do e-mail?'}
        rotuloConfirmar="Cancelar envio"
        ocupado={cancelar.isPending}
        aoConfirmar={() =>
          cancelar.mutate({ id, relatorio }, { onSuccess: () => setAberto(false) })
        }
      >
        {relatorio
          ? 'O relatório não será enviado. Para enviar, agende de novo em Relatórios.'
          : 'O e-mail e as partes dele não serão enviados. As notas ficam sem esse e-mail e podem receber outro.'}
        {cancelar.error && (
          <p role="alert" className="mt-2 font-medium text-err">
            {cancelar.error.message}
          </p>
        )}
      </Confirmacao>
    </>
  );
}

import { useState } from 'react';
import type { DestinatarioAlerta } from '@/shared/alertas-config';
import { formatarDiaHora } from '@/shared/formatacao';
import type { PedidoRelatorio } from '@/shared/relatorios';
import { DestinatariosAlerta } from '@/client/components/destinatarios-alerta';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { PainelLateral } from '@/client/components/ui/painel-lateral';
import { useEnviarRelatorio, type DadosRelatorios } from './usar-relatorios';

/**
 * "Enviar por e-mail" (rodada 5, tela 1): o PDF do relatório escolhido vai anexo, agora ou numa
 * data e hora (envio único, gerado na hora). O envio recorrente fica em Painel Admin › Prazos e
 * alertas.
 */
export function PainelEnvio({
  titulo,
  pedido,
  opcoes,
  aoFechar,
}: {
  titulo: string;
  pedido: PedidoRelatorio;
  opcoes: DadosRelatorios['destinatarios'];
  aoFechar: () => void;
}) {
  const [destinatarios, setDestinatarios] = useState<DestinatarioAlerta[]>([]);
  const [quando, setQuando] = useState<'agora' | 'agendar'>('agora');
  const [data, setData] = useState('');
  const enviar = useEnviarRelatorio();
  // `datetime-local` vem no fuso do navegador.
  const agendadoPara = quando === 'agendar' && data ? new Date(data).getTime() : null;
  const pronto = destinatarios.length > 0 && (quando === 'agora' || agendadoPara != null);

  return (
    <PainelLateral
      aberto
      aoFechar={aoFechar}
      titulo={`Enviar ${titulo.toLowerCase()} por e-mail`}
      rodape={
        enviar.isSuccess ? (
          <Button onClick={aoFechar}>Fechar</Button>
        ) : (
          <>
            <Button
              disabled={!pronto || enviar.isPending}
              onClick={() => enviar.mutate({ pedido, destinatarios, agendadoPara })}
            >
              {enviar.isPending
                ? 'Enviando…'
                : quando === 'agora'
                  ? 'Enviar agora'
                  : 'Agendar envio'}
            </Button>
            <Button variant="ghost" onClick={aoFechar}>
              Cancelar
            </Button>
          </>
        )
      }
    >
      {enviar.data ? (
        <Aviso>
          {enviar.data.relatorio
            ? `E-mail enviado: ${enviar.data.relatorio.titulo}.`
            : `Envio agendado para ${formatarDiaHora(enviar.data.agendadoPara!)}: ${titulo}. O PDF será gerado na hora do envio.`}
        </Aviso>
      ) : (
        <div className="flex flex-col gap-4">
          <DestinatariosAlerta
            valor={destinatarios}
            aoMudar={setDestinatarios}
            opcoes={opcoes}
            vazio="Nenhum ainda."
            dica="O PDF vai anexo."
          />
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-[0.84rem] font-semibold text-ink2">Quando</legend>
            <label className="flex items-center gap-2 text-[0.9rem] text-ink">
              <input
                type="radio"
                name="quando"
                checked={quando === 'agora'}
                onChange={() => setQuando('agora')}
              />
              Agora
            </label>
            <label className="flex items-center gap-2 text-[0.9rem] text-ink">
              <input
                type="radio"
                name="quando"
                checked={quando === 'agendar'}
                onChange={() => setQuando('agendar')}
              />
              Numa data e hora
            </label>
          </fieldset>
          {quando === 'agendar' && (
            <Campo
              id="envio-quando"
              rotulo="Data e hora do envio"
              dica="O PDF é gerado na hora do envio, com os dados daquele momento."
            >
              <Entrada
                id="envio-quando"
                type="datetime-local"
                value={data}
                onChange={(e) => setData(e.target.value)}
              />
            </Campo>
          )}
          {enviar.error && <Aviso tom="alerta">{enviar.error.message}</Aviso>}
        </div>
      )}
    </PainelLateral>
  );
}

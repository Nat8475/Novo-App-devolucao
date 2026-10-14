import { useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { useState } from 'react';
import type { EventoEmailTransferencia } from '@/shared/emails/envio';
import type { EventoTransferencia } from '@/shared/emails/modelo-transferencia';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import {
  ConfigEmailTransferencia,
  escolhasDoEstado,
  estadoInicialEmail,
  problemaDoEmail,
  type EstadoEmailTransferencia,
} from './config-email-transferencia';
import {
  enviarEmailTransferencia,
  usePreviaEmailTransferencia,
  type PreviaEmailTransferencia,
  type ResultadoEmail,
} from './emails-fase-2';

/** Texto do resultado do envio, para o aviso. */
export function textoResultado(r: ResultadoEmail): string {
  if (r.situacao === 'falhou')
    return `O e-mail não saiu: ${r.erro ?? 'tente de novo pelo histórico.'}`;
  const base =
    r.situacao === 'agendado'
      ? 'E-mail agendado.'
      : r.modo === 'simulado'
        ? 'E-mail registrado (simulado: neste ambiente ele não sai).'
        : 'E-mail enviado.';
  return r.anexosDeFora.length ? `${base} Ficaram de fora: ${r.anexosDeFora.join(', ')}.` : base;
}

/**
 * Estado do e-mail num painel de ação (reagendar, cancelar, entrega): a configuração resumida e,
 * depois da ação, `enviar()` manda a resposta na conversa.
 */
export function useEmailDaAcao(transferenciaId: number, evento: EventoEmailTransferencia) {
  const previa = usePreviaEmailTransferencia(transferenciaId, evento);
  const [estado, setEstado] = useState<EstadoEmailTransferencia | null>(null);
  const queryClient = useQueryClient();
  const atual = estado ?? (previa.data ? estadoInicialEmail(previa.data) : null);
  return {
    previa,
    estado: atual,
    setEstado,
    problema: atual && previa.data ? problemaDoEmail(atual, previa.data) : null,
    /** Depois da ação: lê a prévia de novo (com o evento e os comprovantes) e envia. */
    async enviar() {
      if (!atual) return null;
      const escolhas = escolhasDoEstado(atual);
      if (!escolhas) return null;
      const dados: PreviaEmailTransferencia | undefined =
        evento === 'transferencia' ? previa.data : (await previa.refetch()).data;
      if (!dados) return null;
      // Os comprovantes chegam com a entrega: vão todos.
      if (evento === 'entrega') escolhas.comprovantes = dados.comprovantes.map((c) => c.id);
      const r = await enviarEmailTransferencia(dados, transferenciaId, escolhas);
      void queryClient.invalidateQueries({ queryKey: ['transferencias'] });
      return r;
    },
  };
}

/**
 * Configuração do e-mail que depende da ação já feita: a prévia é lida de novo depois da ação
 * (o reagendamento, o cancelamento e a entrega aparecem nela).
 */
export function EmailDaAcao({
  email,
  eventoProvisorio,
}: {
  email: ReturnType<typeof useEmailDaAcao>;
  eventoProvisorio: EventoTransferencia | null;
}) {
  if (email.previa.error) {
    return <Aviso tom="alerta">{email.previa.error.message}</Aviso>;
  }
  if (!email.previa.data || !email.estado) return null;
  return (
    <ConfigEmailTransferencia
      previa={email.previa.data}
      valor={email.estado}
      aoMudar={email.setEstado}
      eventoProvisorio={eventoProvisorio}
      resumido
    />
  );
}

/**
 * Etapa "Anexos e e-mail" da nova transferência (rodada 4, tela 2b), já com a transferência
 * criada: configura e envia o e-mail, ou segue sem ele (quando o Admin deixou opcional).
 */
export function EtapaEmailTransferencia({
  transferenciaId,
  aoConcluir,
}: {
  transferenciaId: number;
  aoConcluir: (aviso: string | null) => void;
}) {
  const email = useEmailDaAcao(transferenciaId, 'transferencia');
  const [enviando, setEnviando] = useState(false);
  const enviar = email.estado?.enviar ?? false;

  async function concluir() {
    setEnviando(true);
    const r = enviar ? await email.enviar() : null;
    setEnviando(false);
    aoConcluir(r ? textoResultado(r) : null);
  }

  if (email.previa.isPending) return <p className="text-ink2">Preparando o e-mail…</p>;
  if (email.previa.error) {
    return (
      <div className="flex flex-col gap-3">
        <Aviso tom="alerta">{email.previa.error.message}</Aviso>
        <Button onClick={() => aoConcluir(null)}>Abrir a transferência</Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Aviso>A transferência foi criada e as notas passaram para Em Transferência.</Aviso>
      {email.estado && (
        <ConfigEmailTransferencia
          previa={email.previa.data!}
          valor={email.estado}
          aoMudar={email.setEstado}
        />
      )}
      {email.problema && <p className="text-[0.84rem] text-ink3">{email.problema}</p>}
      <div className="flex justify-end">
        <Button disabled={enviando || Boolean(email.problema)} onClick={() => void concluir()}>
          <Send aria-hidden />
          {enviando
            ? 'Enviando…'
            : enviar
              ? email.estado?.agendar
                ? 'Agendar e-mail e abrir a transferência'
                : 'Enviar e-mail e abrir a transferência'
              : 'Abrir a transferência sem e-mail'}
        </Button>
      </div>
    </div>
  );
}

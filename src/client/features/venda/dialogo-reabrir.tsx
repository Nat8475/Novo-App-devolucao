import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { reaberturaSchema } from '@/shared/movimentacoes';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo } from '@/client/components/ui/campo';
import { enviarEmailReabertura } from '@/client/features/emails/emails-fase-2';
import { CaixaEnviarEmail, useEnviarEmailMovimentacao } from './enviar-email';
import { ErroDaJanela, Janela, NotasDaJanela, type NotaDaJanela } from './janela';
import { useReabrir, useTransferenciasConcluidas } from './usar-movimentacoes';

/**
 * Reabrir notas (requisitos §8.3; rodada 4, "Reabrir nota"): Devolvido ou Venda volta para
 * Pendente, com motivo livre. A transferência concluída continua no histórico, anotada.
 */
export function DialogoReabrir({
  notas,
  aoFechar,
  aoConcluir,
}: {
  notas: NotaDaJanela[];
  aoFechar: () => void;
  aoConcluir?: () => void;
}) {
  const ids = notas.map((n) => n.id);
  const transferencias = useTransferenciasConcluidas(ids);
  const reabrir = useReabrir();
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const email = useEnviarEmailMovimentacao('reabertura');
  const codigos = [...new Set(transferencias.data?.map((t) => t.codigo) ?? [])];

  async function confirmar() {
    const dados = reaberturaSchema.safeParse({ notas: ids, motivo });
    if (!dados.success) {
      setErro(dados.error.issues[0]?.message ?? 'Confira o motivo.');
      return;
    }
    setErro(null);
    await reabrir.mutateAsync(dados.data);
    if (email.enviar) {
      const falha = await enviarEmailReabertura(ids);
      if (falha) {
        setErro(`As notas foram reabertas, mas o e-mail não saiu: ${falha}`);
        aoConcluir?.();
        return;
      }
    }
    aoConcluir?.();
    aoFechar();
  }

  return (
    <Janela
      titulo={notas.length === 1 ? 'Reabrir nota' : `Reabrir ${notas.length} notas`}
      descricao="Volta para Pendente para corrigir um erro operacional."
      aoFechar={aoFechar}
      largura="w-[min(600px,calc(100vw-32px))]"
    >
      <NotasDaJanela notas={notas} />
      {codigos.length > 0 && (
        <Aviso className="mt-4">
          {codigos.length === 1 ? 'A ' : 'As transferências '}
          <b>{codigos.join(', ')}</b> {codigos.length === 1 ? 'continua' : 'continuam'} no histórico
          como foi, com a anotação de que{' '}
          {notas.length === 1 ? 'esta nota foi reaberta' : 'as notas foram reabertas'}.
        </Aviso>
      )}
      <form
        className="mt-4 flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          void confirmar().catch(() => null);
        }}
      >
        <Campo id="reabrir-motivo" rotulo="Motivo">
          <textarea
            id="reabrir-motivo"
            rows={3}
            maxLength={500}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ex.: nota baixada por engano, a mercadoria ainda está na doca 2."
            className="w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 py-2 text-ink focus-visible:border-focus"
          />
        </Campo>
        <CaixaEnviarEmail email={email} rotulo="Enviar e-mail de reabertura" />
        <ErroDaJanela erro={erro ?? reabrir.error} />
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button type="button" variant="secondary" onClick={aoFechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={reabrir.isPending}>
            <RotateCcw aria-hidden />
            {reabrir.isPending ? 'Reabrindo…' : 'Reabrir'}
          </Button>
        </div>
      </form>
    </Janela>
  );
}

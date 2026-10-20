import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { MAXIMO_MENSAGEM_ADMIN, mensagemAdminSchema } from '@/shared/ajuda/mensagem-admin';
import { Button } from '@/client/components/ui/button';
import { Campo } from '@/client/components/ui/campo';
import { avisarNaTela } from '@/client/app/shell/avisos-tela';
import { api, lerResposta } from '@/client/lib/api';

type Mensagem = z.infer<typeof mensagemAdminSchema>;

/**
 * "Falar com o administrador" (requisitos §19.7): a mensagem chega no sininho de quem gerencia
 * usuários. Não mostra quem recebe.
 */
export function FalarComAdmin({ aoConcluir }: { aoConcluir: () => void }) {
  const form = useForm<Mensagem>({
    resolver: zodResolver(mensagemAdminSchema),
    defaultValues: { texto: '' },
  });
  const enviar = useMutation({
    mutationFn: async (json: Mensagem) =>
      lerResposta(await api.ajuda['mensagem-admin'].$post({ json })),
    onSuccess: () => {
      avisarNaTela('Mensagem enviada ao administrador.');
      form.reset();
      aoConcluir();
    },
  });
  const erro = form.formState.errors.texto?.message ?? enviar.error?.message;

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((dados) => enviar.mutate(dados))}
      className="flex flex-col gap-3 rounded-m border-(length:--border_w) border-line bg-surface p-3.5"
    >
      <Campo
        id="mensagem-admin"
        rotulo="Mensagem para o administrador"
        dica="Conte o que aconteceu ou do que precisa. O administrador recebe o aviso no sistema."
        erro={erro}
      >
        <textarea
          id="mensagem-admin"
          rows={4}
          maxLength={MAXIMO_MENSAGEM_ADMIN}
          aria-invalid={Boolean(erro)}
          className="w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 py-2 text-[0.9rem] text-ink focus-visible:border-focus aria-invalid:border-err"
          {...form.register('texto')}
        />
      </Campo>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={aoConcluir}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={enviar.isPending}>
          <Send aria-hidden />
          {enviar.isPending ? 'Enviando…' : 'Enviar mensagem'}
        </Button>
      </div>
    </form>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { AtSign, Pencil, Plus, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { z } from 'zod';
import { emailFixoSchema, ROTULOS_TIPO_EMAIL, TIPOS_EMAIL_FIXO } from '@/shared/emails-fixos';
import { CarregandoTabela } from '@/client/components/carregando';
import { EstadoVazio } from '@/client/components/estado-vazio';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { Interruptor } from '@/client/components/ui/interruptor';
import { PainelLateral } from '@/client/components/ui/painel-lateral';
import { cn } from '@/client/lib/utils';
import {
  useEmailsFixos,
  useExcluirEmailFixo,
  useSalvarEmailFixo,
  type EmailFixoDaLista,
} from './usar-admin';

/** E-mails fixos (requisitos §6.4; rodada 3b). */
export function PaginaEmailsFixos() {
  const { data, isPending, error } = useEmailsFixos();
  const salvar = useSalvarEmailFixo();
  const [aberto, setAberto] = useState<{ email: EmailFixoDaLista | null } | null>(null);

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="t-h2 text-title">E-mails fixos</h2>
          <p className="mt-1 text-[0.92rem] text-ink2">
            Lista interna que recebe os e-mails do sistema. Escolha em quais tipos de e-mail cada
            endereço entra.
          </p>
        </div>
        <Button onClick={() => setAberto({ email: null })}>
          <Plus aria-hidden />
          Adicionar e-mail
        </Button>
      </div>

      <ul className="mt-5 overflow-hidden rounded-l border-(length:--border_w) border-line bg-surface">
        {data?.map((e) => (
          <li
            key={e.id}
            className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line2 px-4.5 py-3.5 last:border-0"
          >
            <span
              aria-hidden
              className="grid size-8.5 shrink-0 place-items-center rounded-full bg-surface2 text-ink2"
            >
              <AtSign className="size-4" />
            </span>
            <div className="min-w-56 flex-1">
              <p className={cn('text-[0.9rem] font-semibold', e.ativo ? 'text-ink' : 'text-ink3')}>
                {e.email}
              </p>
              {e.descricao && <p className="text-[0.8rem] text-ink3">{e.descricao}</p>}
            </div>
            <div className="flex w-64 flex-wrap gap-1.5">
              {e.tipos.map((t) => (
                <Etiqueta key={t}>{ROTULOS_TIPO_EMAIL[t]}</Etiqueta>
              ))}
            </div>
            <label className="flex w-28 items-center gap-2.5 text-[0.9rem] text-ink">
              <Interruptor
                checked={e.ativo}
                disabled={salvar.isPending}
                onCheckedChange={(ativo) => salvar.mutate({ ...e, ativo })}
                aria-label={`${e.email} ativo`}
              />
              {e.ativo ? 'Ativo' : 'Inativo'}
            </label>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Editar ${e.email}`}
              onClick={() => setAberto({ email: e })}
            >
              <Pencil />
            </Button>
          </li>
        ))}
        {data?.length === 0 && (
          <li>
            <EstadoVazio
              titulo="Nenhum e-mail fixo ainda"
              acoes={
                <Button onClick={() => setAberto({ email: null })}>
                  <Plus aria-hidden />
                  Adicionar e-mail
                </Button>
              }
            >
              Adicione os endereços internos que recebem os e-mails do sistema e escolha os tipos de
              e-mail de cada um.
            </EstadoVazio>
          </li>
        )}
        {isPending && (
          <li>
            <CarregandoTabela rotulo="Carregando os e-mails fixos…" colunas={4} linhas={3} />
          </li>
        )}
      </ul>
      {(error ?? salvar.error) && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {(error ?? salvar.error)?.message}
        </p>
      )}

      <Aviso className="mt-4">
        Além dos e-mails fixos, o sistema inclui automaticamente os{' '}
        <strong>comerciais do fornecedor</strong> (NFD e transferência) e os{' '}
        <strong>e-mails da filial</strong> (transferência), conforme os cadastros.
      </Aviso>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          disabled
          title="Disponível quando a conta do Gmail estiver configurada."
        >
          <Send aria-hidden />
          Enviar e-mail de teste
        </Button>
        <p className="text-[0.84rem] text-ink3">
          O teste fica disponível quando a conta do Gmail estiver configurada. Alterações ficam
          registradas na auditoria.
        </p>
      </div>

      {aberto && <PainelEmailFixo email={aberto.email} aoFechar={() => setAberto(null)} />}
    </section>
  );
}

function PainelEmailFixo({
  email,
  aoFechar,
}: {
  email: EmailFixoDaLista | null;
  aoFechar: () => void;
}) {
  const salvar = useSalvarEmailFixo();
  const excluir = useExcluirEmailFixo();
  const [confirmar, setConfirmar] = useState(false);
  const form = useForm<z.input<typeof emailFixoSchema>, unknown, z.output<typeof emailFixoSchema>>({
    resolver: zodResolver(emailFixoSchema),
    defaultValues: email ?? {
      email: '',
      descricao: '',
      tipos: ['nfd', 'transferencia'],
      ativo: true,
    },
  });
  const { errors } = form.formState;

  const enviar = form.handleSubmit((dados) =>
    salvar.mutate({ ...dados, id: email?.id }, { onSuccess: aoFechar }),
  );

  return (
    <PainelLateral
      aberto
      aoFechar={aoFechar}
      titulo={email ? 'Editar e-mail fixo' : 'Adicionar e-mail fixo'}
      rodape={
        <>
          <Button type="submit" form="form-email-fixo" disabled={salvar.isPending}>
            {salvar.isPending ? 'Salvando…' : 'Salvar'}
          </Button>
          <Button variant="ghost" onClick={aoFechar}>
            Cancelar
          </Button>
          {email && (
            <Button
              variant="ghost"
              className="ml-auto text-err hover:text-err"
              onClick={() => setConfirmar(true)}
            >
              <Trash2 aria-hidden />
              Excluir
            </Button>
          )}
        </>
      }
    >
      <form id="form-email-fixo" onSubmit={enviar} noValidate className="flex flex-col gap-4.5">
        <Campo id="email-fixo" rotulo="E-mail" erro={errors.email?.message}>
          <Entrada
            id="email-fixo"
            type="email"
            autoFocus={!email}
            aria-invalid={Boolean(errors.email)}
            {...form.register('email')}
          />
        </Campo>
        <Campo id="descricao-email" rotulo="Descrição (opcional)" dica="Ex.: Setor de devoluções">
          <Entrada id="descricao-email" {...form.register('descricao')} />
        </Campo>
        <Controller
          control={form.control}
          name="tipos"
          render={({ field }) => (
            <fieldset className="border-0 p-0">
              <legend className="mb-2 text-[0.84rem] font-semibold text-ink2">
                Recebe os e-mails de
              </legend>
              <div className="flex flex-col gap-2">
                {TIPOS_EMAIL_FIXO.map((tipo) => (
                  <label key={tipo} className="flex items-center gap-2.5 text-[0.9rem] text-ink">
                    <input
                      type="checkbox"
                      className="size-4 accent-(--primary)"
                      checked={field.value.includes(tipo)}
                      onChange={(e) =>
                        field.onChange(
                          e.target.checked
                            ? [...field.value, tipo]
                            : field.value.filter((t) => t !== tipo),
                        )
                      }
                    />
                    {ROTULOS_TIPO_EMAIL[tipo]}
                  </label>
                ))}
              </div>
              {errors.tipos && (
                <p role="alert" className="mt-1.5 text-[0.8rem] font-medium text-err">
                  {errors.tipos.message}
                </p>
              )}
              <p className="mt-2 text-[0.8rem] text-ink3">
                Reagendamento, cancelamento e entrega seguem os destinatários da transferência.
              </p>
            </fieldset>
          )}
        />
        <Controller
          control={form.control}
          name="ativo"
          render={({ field }) => (
            <label className="flex items-center gap-2.5 text-[0.9rem] text-ink">
              <Interruptor checked={field.value} onCheckedChange={field.onChange} />
              Ativo
            </label>
          )}
        />
        {(salvar.error ?? excluir.error) && (
          <p role="alert" className="text-[0.9rem] font-medium text-err">
            {(salvar.error ?? excluir.error)?.message}
          </p>
        )}
      </form>
      {email && (
        <Confirmacao
          aberto={confirmar}
          aoFechar={() => setConfirmar(false)}
          titulo="Excluir e-mail fixo?"
          rotuloConfirmar="Excluir"
          ocupado={excluir.isPending}
          aoConfirmar={() => excluir.mutate(email.id, { onSuccess: aoFechar })}
        >
          <strong className="text-ink">{email.email}</strong> deixa de receber os e-mails do
          sistema. Para só pausar, use "Inativo".
        </Confirmacao>
      )}
    </PainelLateral>
  );
}

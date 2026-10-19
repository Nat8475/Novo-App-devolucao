import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { formatarTamanho } from '@/shared/arquivos';
import {
  cancelarSchema,
  conferirComprovante,
  diaCurto,
  entregaSchema,
  formatarFrota,
  LIMITE_COMPROVANTES,
  lerFrota,
  reagendarSchema,
  ROTULOS_COMPROVANTE,
  type TipoComprovante,
} from '@/shared/transferencias';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { Aviso } from '@/client/components/ui/aviso';
import { PainelLateral } from '@/client/components/ui/painel-lateral';
import {
  useLinkFilial,
  useRecusarConfirmacao,
  useValidarConfirmacao,
} from '@/client/features/filial/usar-filial';
import { formatarDiaHora } from '@/shared/formatacao';
import {
  EmailDaAcao,
  textoResultado,
  useEmailDaAcao,
} from '@/client/features/emails/email-da-transferencia';
import {
  useCancelar,
  useReagendar,
  enderecoComprovante,
  useRegistrarEntrega,
  type ComprovanteEscolhido,
  type DetalheDaTransferencia,
} from './usar-transferencias';

const classeTexto =
  'min-h-24 w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 py-2 text-ink focus-visible:border-focus aria-invalid:border-err';

type FormReagendar = {
  agendadaPara: string;
  motivo: string;
  trocar: string;
  motorista: string;
  frota: string;
};

/** Reagendar (rodada 4, tela 5): nova data, motivo e, se mudou, motorista e frota. */
export function PainelReagendar({
  t,
  aoFechar,
}: {
  t: DetalheDaTransferencia;
  aoFechar: (aviso?: string | null) => void;
}) {
  const reagendar = useReagendar(t.id);
  const email = useEmailDaAcao(t.id, 'reagendamento');
  const form = useForm<FormReagendar>({
    defaultValues: {
      agendadaPara: t.agendadaPara,
      motivo: '',
      trocar: 'manter',
      motorista: t.motorista,
      frota: formatarFrota(t.frota),
    },
  });
  const [erro, setErro] = useState('');
  const trocar = form.watch('trocar') === 'trocar';

  const enviar = form.handleSubmit(async (v) => {
    const pedido = {
      agendadaPara: v.agendadaPara,
      motivo: v.motivo,
      ...(trocar ? { motorista: v.motorista, frota: lerFrota(v.frota) } : {}),
    };
    const validado = reagendarSchema.safeParse(pedido);
    if (!validado.success) {
      setErro(validado.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    if (email.problema) {
      setErro(email.problema);
      return;
    }
    setErro('');
    await reagendar.mutateAsync(pedido);
    const r = await email.enviar();
    aoFechar(r ? textoResultado(r) : null);
  });
  const v = form.watch();

  return (
    <PainelLateral
      aberto
      aoFechar={aoFechar}
      titulo={`Reagendar ${t.codigo}`}
      rodape={
        <>
          <Button onClick={enviar} disabled={reagendar.isPending}>
            {email.estado?.enviar ? 'Reagendar e enviar' : 'Reagendar'}
          </Button>
          <Button variant="secondary" onClick={() => aoFechar()}>
            Cancelar
          </Button>
        </>
      }
    >
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <p className="text-[0.88rem] text-ink2">
          Agendada para {diaCurto(t.agendadaPara)} · {t.fornecedor.razaoSocial}
        </p>
        <Campo id="nova-data" rotulo="Nova data">
          <Entrada id="nova-data" type="date" min={t.hoje} {...form.register('agendadaPara')} />
        </Campo>
        <Campo id="trocar" rotulo="Motorista e frota">
          <Selecao id="trocar" {...form.register('trocar')}>
            <option value="manter">
              Manter:{' '}
              {[t.motorista, formatarFrota(t.frota)].filter(Boolean).join(' · ') || 'sem motorista'}
            </option>
            <option value="trocar">Trocar motorista ou frota</option>
          </Selecao>
        </Campo>
        {trocar && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="novo-motorista" rotulo="Motorista">
              <Entrada id="novo-motorista" {...form.register('motorista')} />
            </Campo>
            <Campo id="nova-frota" rotulo="Frota" dica="Ex.: 2856/1365">
              <Entrada id="nova-frota" {...form.register('frota')} />
            </Campo>
          </div>
        )}
        <Campo id="motivo-reagendar" rotulo="Motivo">
          <textarea id="motivo-reagendar" className={classeTexto} {...form.register('motivo')} />
        </Campo>
        <EmailDaAcao
          email={email}
          eventoProvisorio={{
            tipo: 'reagendamento',
            de: t.agendadaPara,
            para: v.agendadaPara || t.agendadaPara,
            motivo: v.motivo,
            trocouVeiculo: trocar,
          }}
        />
        {(erro || reagendar.error) && (
          <p role="alert" className="text-[0.9rem] font-medium text-err">
            {erro || reagendar.error?.message}
          </p>
        )}
      </form>
    </PainelLateral>
  );
}

/** Cancelar: com motivo; as notas voltam a Pendente (requisitos §8). */
export function PainelCancelar({
  t,
  aoFechar,
}: {
  t: DetalheDaTransferencia;
  aoFechar: (aviso?: string | null) => void;
}) {
  const cancelar = useCancelar(t.id);
  const email = useEmailDaAcao(t.id, 'cancelamento');
  const form = useForm<z.input<typeof cancelarSchema>, unknown, z.output<typeof cancelarSchema>>({
    resolver: zodResolver(cancelarSchema),
    defaultValues: { motivo: '' },
  });
  const enviar = form.handleSubmit(async ({ motivo }) => {
    if (email.problema) return;
    await cancelar.mutateAsync(motivo);
    const r = await email.enviar();
    aoFechar(r ? textoResultado(r) : null);
  });
  const motivoDigitado = form.watch('motivo');
  return (
    <PainelLateral
      aberto
      aoFechar={aoFechar}
      titulo={`Cancelar ${t.codigo}`}
      rodape={
        <>
          <Button variant="danger" onClick={enviar} disabled={cancelar.isPending}>
            Cancelar transferência
          </Button>
          <Button variant="secondary" onClick={() => aoFechar()}>
            Voltar
          </Button>
        </>
      }
    >
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <p className="text-[0.9rem] text-ink2">
          A transferência fica cancelada e{' '}
          {t.notas.length === 1 ? 'a nota volta' : `as ${t.notas.length} notas voltam`} para
          Pendente.
        </p>
        <Campo id="motivo-cancelar" rotulo="Motivo" erro={form.formState.errors.motivo?.message}>
          <textarea id="motivo-cancelar" className={classeTexto} {...form.register('motivo')} />
        </Campo>
        <EmailDaAcao
          email={email}
          eventoProvisorio={{ tipo: 'cancelamento', motivo: motivoDigitado, notas: t.notas.length }}
        />
        {email.problema && <p className="text-[0.84rem] text-ink3">{email.problema}</p>}
        {cancelar.error && (
          <p role="alert" className="text-[0.9rem] font-medium text-err">
            {cancelar.error.message}
          </p>
        )}
      </form>
    </PainelLateral>
  );
}

/**
 * Registrar entrega (rodada 4, tela 6): data, quem recebeu e comprovantes opcionais. Com uma
 * confirmação da filial aguardando, vem preenchido com ela e vira "Validar entrega" / "Recusar".
 */
export function PainelEntrega({
  t,
  aoFechar,
}: {
  t: DetalheDaTransferencia;
  aoFechar: (aviso?: string | null) => void;
}) {
  const { data: situacaoLink, isPending } = useLinkFilial(t.id);
  if (isPending) return null;
  const aguardando = situacaoLink?.aguardando ?? null;
  if (aguardando && situacaoLink?.podeValidar) {
    return <PainelValidarFilial t={t} aguardando={aguardando} aoFechar={aoFechar} />;
  }
  return <PainelRegistrarEntrega t={t} aoFechar={aoFechar} />;
}

type Aguardando = NonNullable<NonNullable<ReturnType<typeof useLinkFilial>['data']>['aguardando']>;

function PainelValidarFilial({
  t,
  aguardando,
  aoFechar,
}: {
  t: DetalheDaTransferencia;
  aguardando: Aguardando;
  aoFechar: (aviso?: string | null) => void;
}) {
  const validar = useValidarConfirmacao();
  const recusar = useRecusarConfirmacao();
  // Ao validar, a entrega é registrada e o e-mail da entrega responde na conversa.
  const email = useEmailDaAcao(t.id, 'entrega');
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const form = useForm<z.input<typeof entregaSchema>, unknown, z.output<typeof entregaSchema>>({
    resolver: zodResolver(entregaSchema),
    defaultValues: {
      entregueEm: aguardando.entregueEm,
      recebedor: aguardando.recebedor,
      observacao: aguardando.observacoes,
    },
  });
  const erros = form.formState.errors;
  const enviar = form.handleSubmit(async (v) => {
    if (email.problema) return;
    await validar.mutateAsync({ id: aguardando.id, ...v });
    const r = await email.enviar();
    aoFechar(r ? textoResultado(r) : null);
  });
  const n = aguardando.comprovantes.length;
  const valores = form.watch();
  const erro = validar.error ?? recusar.error;

  return (
    <PainelLateral
      aberto
      aoFechar={aoFechar}
      titulo="Registrar entrega"
      rodape={
        recusando ? (
          <>
            <Button
              variant="danger"
              disabled={recusar.isPending || motivo.trim().length < 3}
              onClick={() =>
                recusar.mutate({ id: aguardando.id, motivo }, { onSuccess: () => aoFechar() })
              }
            >
              Recusar confirmação
            </Button>
            <Button variant="secondary" onClick={() => setRecusando(false)}>
              Voltar
            </Button>
          </>
        ) : (
          <>
            <Button onClick={enviar} disabled={validar.isPending}>
              <Check aria-hidden />
              Validar entrega
            </Button>
            <Button variant="secondary" onClick={() => setRecusando(true)}>
              Recusar confirmação
            </Button>
          </>
        )
      }
    >
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <p className="text-[0.88rem] text-ink2">
          {t.codigo} · {t.notas.length} {t.notas.length === 1 ? 'NFD passa' : 'NFDs passam'} para
          Devolvido
        </p>
        <Aviso>
          <strong>A filial confirmou pelo link</strong> em {formatarDiaHora(aguardando.enviadaEm)}
          {n ? ` e enviou ${n} ${n === 1 ? 'arquivo' : 'arquivos'}` : ''}. Confira e valide.
        </Aviso>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="data-entrega" rotulo="Data da entrega" erro={erros.entregueEm?.message}>
            <Entrada id="data-entrega" type="date" max={t.hoje} {...form.register('entregueEm')} />
          </Campo>
          <Campo id="recebedor" rotulo="Quem recebeu" erro={erros.recebedor?.message}>
            <Entrada id="recebedor" {...form.register('recebedor')} />
          </Campo>
        </div>
        {n > 0 && (
          <ul className="flex flex-col gap-1.5">
            {aguardando.comprovantes.map((c) => (
              <li key={c.id} className="text-[0.88rem]">
                <a
                  href={enderecoComprovante(t.id, c.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-primary underline"
                >
                  {ROTULOS_COMPROVANTE[c.tipo]}
                </a>{' '}
                <span className="text-ink3">{c.nome}</span>
              </li>
            ))}
          </ul>
        )}
        <Campo id="observacao-entrega" rotulo="Observação">
          <Entrada
            id="observacao-entrega"
            placeholder="Opcional"
            {...form.register('observacao')}
          />
        </Campo>
        {!recusando && (
          <>
            <EmailDaAcao
              email={email}
              eventoProvisorio={{
                tipo: 'entrega',
                entregueEm: valores.entregueEm || aguardando.entregueEm,
                recebedor: valores.recebedor ?? '',
                confirmacao: `${t.filial?.nome ?? 'Filial'}, pelo link`,
                observacao: valores.observacao ?? '',
                anexos: {
                  canhotos: aguardando.comprovantes.filter((c) => c.tipo === 'canhoto').length,
                  comunicados: aguardando.comprovantes.filter((c) => c.tipo === 'comunicado')
                    .length,
                },
              }}
            />
            {email.problema && <p className="text-[0.84rem] text-ink3">{email.problema}</p>}
          </>
        )}
        {recusando && (
          <Campo id="motivo-recusa-painel" rotulo="Motivo da recusa">
            <textarea
              id="motivo-recusa-painel"
              className={classeTexto}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
            />
          </Campo>
        )}
        {erro && (
          <p role="alert" className="text-[0.9rem] font-medium text-err">
            {erro.message}
          </p>
        )}
      </form>
    </PainelLateral>
  );
}

function PainelRegistrarEntrega({
  t,
  aoFechar,
}: {
  t: DetalheDaTransferencia;
  aoFechar: (aviso?: string | null) => void;
}) {
  const entrega = useRegistrarEntrega(t.id);
  const email = useEmailDaAcao(t.id, 'entrega');
  const form = useForm<z.input<typeof entregaSchema>, unknown, z.output<typeof entregaSchema>>({
    resolver: zodResolver(entregaSchema),
    defaultValues: { entregueEm: t.hoje, recebedor: '', observacao: '' },
  });
  const [arquivos, setArquivos] = useState<ComprovanteEscolhido[]>([]);
  const [tipo, setTipo] = useState<TipoComprovante>('canhoto');
  const [erroArquivo, setErroArquivo] = useState('');
  const entrada = useRef<HTMLInputElement>(null);
  const erros = form.formState.errors;

  function adicionar(lista: FileList | null) {
    const novos = [...(lista ?? [])];
    for (const arquivo of novos) {
      const problema = conferirComprovante(arquivo);
      if (problema) {
        setErroArquivo(`${arquivo.name}: ${problema}`);
        return;
      }
    }
    if (arquivos.length + novos.length > LIMITE_COMPROVANTES) {
      setErroArquivo(`Envie no máximo ${LIMITE_COMPROVANTES} comprovantes.`);
      return;
    }
    setErroArquivo('');
    setArquivos([...arquivos, ...novos.map((arquivo) => ({ tipo, arquivo }))]);
  }

  const enviar = form.handleSubmit(async (v) => {
    if (email.problema) return;
    await entrega.mutateAsync({ ...v, comprovantes: arquivos });
    const r = await email.enviar();
    aoFechar(r ? textoResultado(r) : null);
  });
  const valores = form.watch();

  return (
    <PainelLateral
      aberto
      aoFechar={aoFechar}
      titulo="Registrar entrega"
      rodape={
        <>
          <Button onClick={enviar} disabled={entrega.isPending}>
            <Check aria-hidden />
            Registrar entrega
          </Button>
          <Button variant="secondary" onClick={() => aoFechar()}>
            Cancelar
          </Button>
        </>
      }
    >
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <p className="text-[0.88rem] text-ink2">
          {t.codigo} · {t.notas.length} {t.notas.length === 1 ? 'NFD passa' : 'NFDs passam'} para
          Devolvido
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="data-entrega" rotulo="Data da entrega" erro={erros.entregueEm?.message}>
            <Entrada id="data-entrega" type="date" max={t.hoje} {...form.register('entregueEm')} />
          </Campo>
          <Campo id="recebedor" rotulo="Quem recebeu" erro={erros.recebedor?.message}>
            <Entrada id="recebedor" {...form.register('recebedor')} />
          </Campo>
        </div>

        <div>
          <p className="t-label font-semibold text-ink2">Comprovantes (opcionais)</p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {arquivos.map((a, i) => (
              <li
                key={`${a.arquivo.name}-${i}`}
                className="flex items-center gap-2 rounded-m border border-line2 px-3 py-2 text-[0.88rem]"
              >
                <span className="font-semibold text-ink">{ROTULOS_COMPROVANTE[a.tipo]}</span>
                <span className="min-w-0 flex-1 truncate text-ink2">{a.arquivo.name}</span>
                <span className="text-ink3">{formatarTamanho(a.arquivo.size)}</span>
                <button
                  type="button"
                  aria-label={`Tirar ${a.arquivo.name}`}
                  onClick={() => setArquivos(arquivos.filter((_, j) => j !== i))}
                  className="grid size-7 place-items-center rounded-m text-ink3 hover:bg-surface2"
                >
                  <X aria-hidden className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Selecao
              aria-label="Tipo do comprovante"
              className="w-auto"
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoComprovante)}
            >
              <option value="canhoto">Canhoto assinado</option>
              <option value="comunicado">Comunicado assinado</option>
            </Selecao>
            <Button type="button" variant="secondary" onClick={() => entrada.current?.click()}>
              <Upload aria-hidden />
              Adicionar canhoto ou comunicado
            </Button>
            <input
              ref={entrada}
              type="file"
              multiple
              hidden
              aria-label="Arquivos do comprovante"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => {
                adicionar(e.target.files);
                e.target.value = '';
              }}
            />
          </div>
          {erroArquivo && (
            <p role="alert" className="mt-1.5 text-[0.8rem] font-medium text-err">
              {erroArquivo}
            </p>
          )}
        </div>

        <Campo id="observacao-entrega" rotulo="Observação">
          <Entrada
            id="observacao-entrega"
            placeholder="Opcional"
            {...form.register('observacao')}
          />
        </Campo>
        <EmailDaAcao
          email={email}
          eventoProvisorio={{
            tipo: 'entrega',
            entregueEm: valores.entregueEm || t.hoje,
            recebedor: valores.recebedor ?? '',
            confirmacao: null,
            observacao: valores.observacao ?? '',
            anexos: {
              canhotos: arquivos.filter((a) => a.tipo === 'canhoto').length,
              comunicados: arquivos.filter((a) => a.tipo === 'comunicado').length,
            },
          }}
        />
        {email.problema && <p className="text-[0.84rem] text-ink3">{email.problema}</p>}
        {entrega.error && (
          <p role="alert" className="text-[0.9rem] font-medium text-err">
            {entrega.error.message}
          </p>
        )}
      </form>
    </PainelLateral>
  );
}

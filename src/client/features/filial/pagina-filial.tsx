import { zodResolver } from '@hookform/resolvers/zod';
import { Ban, Camera, Check, Clock, ImagePlus, X, type LucideIcon } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useParams } from 'react-router';
import type { z } from 'zod';
import { confirmacaoFilialSchema } from '@/shared/filial';
import { formatarDiaHora, formatarNumeroNota } from '@/shared/formatacao';
import {
  conferirComprovante,
  diaCompleto,
  formatarFrota,
  LIMITE_COMPROVANTES,
  ROTULOS_COMPROVANTE,
} from '@/shared/transferencias';
import { Placa } from '@/client/components/placa';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { prepararFoto } from '@/client/lib/imagem';
import { cn } from '@/client/lib/utils';
import {
  useConfirmarEntregaFilial,
  usePaginaFilial,
  type DadosPaginaFilial,
  type FotoFilial,
} from './usar-filial';

const classeCartao = 'rounded-l border-(length:--border_w) border-line bg-surface p-4';

/**
 * Página da filial, aberta pelo link do e-mail, sem login (requisitos §9.4; rodada 4,
 * 2-celular-filial-e-conferencia.html): dados da transferência, fotos do canhoto e do comunicado,
 * data e quem recebeu, confirmar. Pensada para celular, sem o menu do sistema.
 */
export function PaginaFilial() {
  const token = useParams().token ?? '';
  const { data, error, isPending } = usePaginaFilial(token);
  const [enviado, setEnviado] = useState<{
    entregueEm: string;
    recebedor: string;
    fotos: number;
    codigo: string;
  } | null>(null);

  let conteudo: ReactNode;
  if (isPending) {
    conteudo = <p className="py-16 text-center text-ink2">Abrindo…</p>;
  } else if (error || !data) {
    conteudo = (
      <Estado icone={Ban} titulo="Link não encontrado" tom="err">
        Confira o endereço do e-mail ou peça um novo link à Matriz.
      </Estado>
    );
  } else if (enviado) {
    conteudo = (
      <Estado icone={Check} titulo="Entrega informada" tom="ok">
        <p>Obrigado! A Matriz vai conferir os comprovantes e concluir a transferência.</p>
        <dl className="mt-5 grid grid-cols-2 gap-3 rounded-l border-(length:--border_w) border-line bg-surface p-4 text-left text-[0.84rem]">
          <Dado rotulo="Transferência" valor={enviado.codigo} />
          <Dado rotulo="Entregue em" valor={diaCompleto(enviado.entregueEm)} />
          <Dado rotulo="Recebido por" valor={enviado.recebedor} />
          <Dado
            rotulo="Comprovantes"
            valor={`${enviado.fotos} ${enviado.fotos === 1 ? 'foto' : 'fotos'}`}
          />
        </dl>
        <p className="mt-4">Pode fechar esta página.</p>
      </Estado>
    );
  } else if (data.estado === 'expirado') {
    conteudo = (
      <Estado icone={Clock} titulo="Link expirado">
        Este link valia até {diaCompleto(data.expiraEm)}. Peça um novo para a Matriz.
      </Estado>
    );
  } else if (data.estado === 'revogado') {
    conteudo = (
      <Estado icone={Ban} titulo="Link cancelado" tom="err">
        A Matriz cancelou este link. Se a entrega já foi feita, avise por telefone ou e-mail.
      </Estado>
    );
  } else if (data.estado === 'confirmado') {
    conteudo = (
      <Estado icone={Check} titulo="Já confirmada" tom="ok">
        {data.confirmacao
          ? `Esta entrega já foi informada em ${formatarDiaHora(data.confirmacao.enviadaEm)} por ${data.confirmacao.recebedor}.`
          : 'Esta entrega já foi informada.'}
      </Estado>
    );
  } else {
    conteudo = (
      <FormularioFilial
        token={token}
        dados={data}
        aoEnviar={(e) => setEnviado({ ...e, codigo: data.transferencia?.codigo ?? '' })}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-bg">
      <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2.5">
        <img
          src="/marca/logo.png"
          alt="Transben"
          className="h-8 rounded-s bg-white px-1.5 py-1"
          width={140}
          height={24}
        />
        <span className="text-[0.84rem] text-ink2">Entrega de devolução</span>
      </header>
      <main className="mx-auto w-full max-w-lg px-4 py-5">{conteudo}</main>
    </div>
  );
}

function Estado({
  icone: Icone,
  titulo,
  tom = 'neutro',
  children,
}: {
  icone: LucideIcon;
  titulo: string;
  tom?: 'neutro' | 'ok' | 'err';
  children: ReactNode;
}) {
  return (
    <div role="status" className="flex flex-col items-center py-14 text-center">
      <span
        className={cn(
          'grid size-18 place-items-center rounded-full',
          tom === 'ok' && 'bg-ok-bg text-ok',
          tom === 'err' && 'bg-err-bg text-err',
          tom === 'neutro' && 'bg-surface2 text-ink2',
        )}
      >
        <Icone aria-hidden className="size-8" />
      </span>
      <h1 className="t-display mt-4 text-[1.6rem] text-title uppercase">{titulo}</h1>
      <div className="mt-2 max-w-80 text-[0.92rem] text-ink2">{children}</div>
    </div>
  );
}

function Dado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <dt className="text-[0.78rem] text-ink3">{rotulo}</dt>
      <dd className="font-semibold text-ink">{valor}</dd>
    </div>
  );
}

type FormFilial = z.input<typeof confirmacaoFilialSchema>;

function FormularioFilial({
  token,
  dados,
  aoEnviar,
}: {
  token: string;
  dados: DadosPaginaFilial;
  aoEnviar: (e: { entregueEm: string; recebedor: string; fotos: number }) => void;
}) {
  const t = dados.transferencia;
  const confirmar = useConfirmarEntregaFilial(token);
  const form = useForm<FormFilial, unknown, z.output<typeof confirmacaoFilialSchema>>({
    resolver: zodResolver(confirmacaoFilialSchema),
    defaultValues: { entregueEm: dados.hoje, recebedor: '', observacao: '' },
  });
  const [fotos, setFotos] = useState<(FotoFilial & { previa: string })[]>([]);
  const [erroFoto, setErroFoto] = useState('');
  const [preparando, setPreparando] = useState(false);
  const tipoEscolhido = useRef<FotoFilial['tipo']>('canhoto');
  const camera = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const erros = form.formState.errors;

  function escolher(tipo: FotoFilial['tipo'], origem: 'camera' | 'galeria') {
    tipoEscolhido.current = tipo;
    (origem === 'camera' ? camera : galeria).current?.click();
  }

  async function adicionar(lista: FileList | null) {
    const novos = [...(lista ?? [])];
    if (fotos.length + novos.length > LIMITE_COMPROVANTES) {
      setErroFoto(`Envie no máximo ${LIMITE_COMPROVANTES} fotos.`);
      return;
    }
    setPreparando(true);
    try {
      const prontos: (FotoFilial & { previa: string })[] = [];
      for (const original of novos) {
        let arquivo: File = original;
        // Reduz e carimba a data e a hora; se não der (PDF, formato raro), vai o original.
        if (original.type.startsWith('image/')) {
          try {
            const carimbo = `${formatarDiaHora(Date.now())} · ${t?.codigo ?? ''}`;
            const blob = await prepararFoto(original, [carimbo], 600);
            arquivo = new File([blob], original.name.replace(/\.\w+$/, '') + '.jpg', {
              type: 'image/jpeg',
            });
          } catch {
            arquivo = original;
          }
        }
        const problema = conferirComprovante(arquivo);
        if (problema) {
          setErroFoto(`${original.name}: ${problema}`);
          return;
        }
        prontos.push({
          tipo: tipoEscolhido.current,
          arquivo,
          previa: arquivo.type.startsWith('image/') ? URL.createObjectURL(arquivo) : '',
        });
      }
      setErroFoto('');
      setFotos((atual) => [...atual, ...prontos]);
    } finally {
      setPreparando(false);
    }
  }

  const enviar = form.handleSubmit(async (v) => {
    if (fotos.length < dados.minimoFotos) {
      setErroFoto(
        dados.minimoFotos === 1
          ? 'Envie ao menos uma foto do canhoto ou do comunicado.'
          : `Envie ao menos ${dados.minimoFotos} fotos.`,
      );
      return;
    }
    await confirmar.mutateAsync({ ...v, fotos });
    aoEnviar({ entregueEm: v.entregueEm, recebedor: v.recebedor, fotos: fotos.length });
  });

  if (!t) return null;
  const entrada = (ref: typeof camera, comCamera: boolean) => (
    <input
      ref={ref}
      type="file"
      hidden
      multiple={!comCamera}
      accept={comCamera ? 'image/*' : 'image/jpeg,image/png,image/webp,application/pdf'}
      capture={comCamera ? 'environment' : undefined}
      aria-label={comCamera ? 'Tirar foto' : 'Escolher da galeria'}
      onChange={(e) => {
        void adicionar(e.target.files);
        e.target.value = '';
      }}
    />
  );

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4 pb-28">
      <div>
        <h1 className="t-display text-[1.7rem] text-title uppercase">
          {t.filial ? `${t.filial.nome} – ${t.filial.cidade}` : 'Entrega de devolução'}
        </h1>
        <p className="text-[0.9rem] text-ink2">Confirme a entrega desta devolução ao fornecedor.</p>
      </div>

      <section className={classeCartao} aria-label="Transferência">
        <div className="flex items-center justify-between gap-2">
          <span className="t-h3 text-title">{t.codigo}</span>
          <span className="rounded-full bg-transf-bg px-2.5 py-0.5 text-[0.8rem] font-semibold text-transf">
            Em transferência
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-[0.88rem]">
          <Dado rotulo="Fornecedor" valor={t.fornecedor} />
          <Dado rotulo="Agendada" valor={diaCompleto(t.agendadaPara)} />
          <Dado rotulo="Motorista" valor={t.motorista || '—'} />
          <Dado rotulo="Frota" valor={formatarFrota(t.frota) || '—'} />
          <Dado rotulo="Caixas" valor={String(t.volumes)} />
          <Dado rotulo="Pallets" valor={String(t.pallets ?? '—')} />
        </dl>
        <p className="mt-3 text-[0.78rem] text-ink3">NFDs</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {t.nfds.map((n) => (
            <Placa key={n}>{formatarNumeroNota(n)}</Placa>
          ))}
        </div>
      </section>

      <section className={classeCartao} aria-label="Comprovantes">
        <h2 className="t-h3 text-title">Comprovantes</h2>
        {fotos.length > 0 && (
          <ul className="mt-3 grid grid-cols-3 gap-2">
            {fotos.map((f, i) => (
              <li key={i} className="relative overflow-hidden rounded-m border border-line2">
                {f.previa ? (
                  <img
                    src={f.previa}
                    alt={ROTULOS_COMPROVANTE[f.tipo]}
                    className="h-20 w-full object-cover"
                  />
                ) : (
                  <span className="grid h-20 place-items-center text-[0.78rem] text-ink2">PDF</span>
                )}
                <span className="block truncate bg-surface2 px-1.5 py-0.5 text-[0.72rem] text-ink2">
                  {ROTULOS_COMPROVANTE[f.tipo]}
                </span>
                <button
                  type="button"
                  aria-label={`Tirar ${ROTULOS_COMPROVANTE[f.tipo]}`}
                  onClick={() => setFotos(fotos.filter((_, j) => j !== i))}
                  className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-surface text-ink2"
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <BotaoFoto icone={Camera} onClick={() => escolher('canhoto', 'camera')}>
            Canhoto assinado
          </BotaoFoto>
          <BotaoFoto icone={Camera} onClick={() => escolher('comunicado', 'camera')}>
            Comunicado
          </BotaoFoto>
          <BotaoFoto icone={ImagePlus} onClick={() => escolher('comunicado', 'galeria')}>
            Da galeria
          </BotaoFoto>
        </div>
        {entrada(camera, true)}
        {entrada(galeria, false)}
        <p className="mt-2 text-[0.84rem] text-ink2">
          {preparando
            ? 'Preparando as fotos…'
            : dados.minimoFotos > 0
              ? `Envie ao menos ${dados.minimoFotos === 1 ? 'uma foto' : `${dados.minimoFotos} fotos`}.`
              : 'Opcional, mas ajuda a Matriz a validar mais rápido.'}
          {fotos.length > 0 &&
            ` ${fotos.length} ${fotos.length === 1 ? 'foto' : 'fotos'} com data e hora.`}
        </p>
        {erroFoto && (
          <p role="alert" className="mt-1.5 text-[0.84rem] font-medium text-err">
            {erroFoto}
          </p>
        )}
      </section>

      <section className={cn(classeCartao, 'flex flex-col gap-4')} aria-label="Dados da entrega">
        <h2 className="t-h3 text-title">Dados da entrega</h2>
        <Campo id="filial-data" rotulo="Data da entrega" erro={erros.entregueEm?.message}>
          <Entrada id="filial-data" type="date" max={dados.hoje} {...form.register('entregueEm')} />
        </Campo>
        <Campo
          id="filial-recebedor"
          rotulo="Quem recebeu no fornecedor"
          erro={erros.recebedor?.message}
        >
          <Entrada id="filial-recebedor" autoComplete="off" {...form.register('recebedor')} />
        </Campo>
        <Campo id="filial-obs" rotulo="Observação">
          <Entrada id="filial-obs" placeholder="Opcional" {...form.register('observacao')} />
        </Campo>
      </section>

      {confirmar.error && (
        <p role="alert" className="text-[0.9rem] font-medium text-err">
          {confirmar.error.message}
        </p>
      )}

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-surface px-4 py-3">
        <div className="mx-auto max-w-lg">
          <Button type="submit" className="w-full" disabled={confirmar.isPending || preparando}>
            <Check aria-hidden />
            {confirmar.isPending ? 'Enviando…' : 'Confirmar entrega'}
          </Button>
          <p className="mt-1.5 text-center text-[0.8rem] text-ink3">
            {t.codigo} · {t.fornecedor} · {t.nfds.length} {t.nfds.length === 1 ? 'NFD' : 'NFDs'}
          </p>
        </div>
      </div>
    </form>
  );
}

function BotaoFoto({
  icone: Icone,
  onClick,
  children,
}: {
  icone: LucideIcon;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-m border border-dashed border-line px-1 text-[0.8rem] text-ink2 hover:bg-surface2"
    >
      <Icone aria-hidden className="size-5" />
      {children}
    </button>
  );
}

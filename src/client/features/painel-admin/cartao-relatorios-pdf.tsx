import { CircleAlert, CircleCheck, FileText } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { chaveIntegracaoSchema } from '@/shared/integracoes';
import { Situacao } from '@/client/components/situacao';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import {
  useIntegracaoPdf,
  useSalvarChavePdfshift,
  useTestarGeradorPdf,
  useTirarChavePdfshift,
} from '@/client/features/relatorios/usar-relatorios';
import { cn } from '@/client/lib/utils';

const SITUACAO = {
  real: { tom: 'ok', texto: 'Ativo' },
  simulado: { tom: 'pendente', texto: 'Simulado' },
  'nao-configurado': { tom: 'venda', texto: 'Não configurado' },
} as const;

/** Limite grátis do Browser Rendering por dia (requisitos §18.1). */
const MINUTOS_DIA = 10;

/**
 * Relatórios em PDF (rodada 3c, "Integrações"; requisitos §12): gerador principal (Browser
 * Rendering da Cloudflare) e reserva (PDFShift, com a chave guardada cifrada).
 */
export function CartaoRelatoriosPdf() {
  const { data, error } = useIntegracaoPdf();
  const [editando, setEditando] = useState(false);
  const [tirando, setTirando] = useState(false);
  const testar = useTestarGeradorPdf();
  const tirar = useTirarChavePdfshift();

  return (
    <article
      aria-label="Relatórios em PDF"
      className="flex flex-col gap-4 rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
    >
      <header className="flex items-start gap-3">
        <span className="grid size-9.5 shrink-0 place-items-center rounded-[10px] bg-sel text-primary [[data-tema=escuro]_&]:text-ink">
          <FileText aria-hidden className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold">Relatórios em PDF</h3>
          <p className="text-[0.84rem] text-ink3">Gerador principal e reserva</p>
        </div>
        {data && <Situacao tom={SITUACAO[data.modo].tom}>{SITUACAO[data.modo].texto}</Situacao>}
      </header>
      {error && <Aviso tom="alerta">{error.message}</Aviso>}
      {data && (
        <>
          <ul className="flex flex-col text-[0.9rem]">
            <li className="flex items-center justify-between border-b border-line2 py-2">
              <span>Principal · navegador da Cloudflare</span>
              <b className="tabular-nums">
                {data.principal
                  ? `${data.minutosHoje.toLocaleString('pt-BR')} min de ${MINUTOS_DIA} hoje`
                  : 'indisponível'}
              </b>
            </li>
            <li className="flex items-center justify-between py-2">
              <span>Reserva · PDFShift</span>
              <b className="tabular-nums">
                {data.reserva.chave
                  ? `${data.reserva.usoMes} no mês · chave …${data.reserva.chave.ultimos4}`
                  : 'sem chave'}
              </b>
            </li>
          </ul>
          {data.reserva.ilegivel && (
            <Aviso tom="alerta">
              A chave do PDFShift guardada não pode ser lida (a chave do servidor mudou). Cadastre
              de novo.
            </Aviso>
          )}
          {data.modo === 'simulado' && (
            <p className="text-[0.8rem] text-ink3">
              Sem gerador neste ambiente: os relatórios saem num PDF simples, só com o texto.
            </p>
          )}
          {editando ? (
            <FormularioChave aoTerminar={() => setEditando(false)} />
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={testar.isPending}
                onClick={() => testar.mutate()}
              >
                {testar.isPending ? 'Gerando…' : 'Gerar PDF de teste'}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setEditando(true)}>
                {data.reserva.chave ? 'Trocar chave do PDFShift' : 'Cadastrar chave do PDFShift'}
              </Button>
              {data.reserva.chave && (
                <Button variant="ghost" size="sm" onClick={() => setTirando(true)}>
                  Tirar chave
                </Button>
              )}
            </div>
          )}
          {testar.data && <Resultado {...testar.data} />}
          {testar.error && <Resultado ok={false} mensagem={testar.error.message} />}
        </>
      )}
      <Confirmacao
        aberto={tirando}
        aoFechar={() => setTirando(false)}
        titulo="Tirar a chave do PDFShift?"
        rotuloConfirmar="Tirar chave"
        ocupado={tirar.isPending}
        aoConfirmar={() => tirar.mutate(undefined, { onSuccess: () => setTirando(false) })}
      >
        Sem reserva, quando o gerador principal falhar o relatório não sai até ele voltar.
      </Confirmacao>
    </article>
  );
}

function FormularioChave({ aoTerminar }: { aoTerminar: () => void }) {
  const [apiKey, setApiKey] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const salvar = useSalvarChavePdfshift();

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const r = chaveIntegracaoSchema.safeParse({ apiKey });
    if (!r.success) return setErro(r.error.issues[0]?.message ?? 'Chave inválida.');
    try {
      await salvar.mutateAsync(r.data.apiKey);
      aoTerminar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar.');
    }
  }

  return (
    <form onSubmit={(e) => void enviar(e)} className="flex flex-col gap-3">
      <Campo
        id="pdfshift-chave"
        rotulo="Chave da API do PDFShift"
        erro={erro ?? undefined}
        dica="Crie a chave no painel do PDFShift (API Keys)."
      >
        <Entrada
          id="pdfshift-chave"
          type="password"
          autoComplete="off"
          autoFocus
          value={apiKey}
          aria-invalid={Boolean(erro)}
          onChange={(e) => {
            setApiKey(e.target.value);
            setErro(null);
          }}
        />
      </Campo>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={salvar.isPending}>
          {salvar.isPending ? 'Salvando…' : 'Salvar chave'}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={aoTerminar}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function Resultado({ ok, mensagem }: { ok: boolean; mensagem: string }) {
  const Icone = ok ? CircleCheck : CircleAlert;
  return (
    <p
      role="status"
      className={cn(
        'flex items-start gap-2 text-[0.86rem] font-medium',
        ok ? 'text-ok' : 'text-err',
      )}
    >
      <Icone aria-hidden className="mt-0.5 size-4 shrink-0" />
      {mensagem}
    </p>
  );
}

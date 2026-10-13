import { ArrowLeft, Hash, RefreshCw, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { isRouteErrorResponse, useLocation, useNavigate, useRouteError } from 'react-router';
import { formatarMomentoErro } from '@/shared/erros';
import { Button } from '@/client/components/ui/button';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { api, lerResposta } from '@/client/lib/api';
import { cn } from '@/client/lib/utils';
import { tituloDaTela } from './navegacao';
import { PaginaNaoEncontrada } from './pagina-nao-encontrada';

type Relato =
  { estado: 'registrando' } | { estado: 'registrado'; codigo: string } | { estado: 'falhou' };

/** Erros já relatados (o React pode montar a tela duas vezes para o mesmo erro). */
const relatados = new WeakMap<object, Promise<string | null>>();

function relatar(erro: unknown, tela: string): Promise<string | null> {
  const chave = typeof erro === 'object' && erro !== null ? erro : null;
  const anterior = chave && relatados.get(chave);
  if (anterior) return anterior;
  const envio = (async () => {
    try {
      const { codigo } = await lerResposta(
        await api.erros.$post({
          json: {
            mensagem: erro instanceof Error ? `${erro.name}: ${erro.message}` : String(erro),
            pilha: erro instanceof Error ? erro.stack : undefined,
            tela,
          },
        }),
      );
      return codigo;
    } catch {
      return null;
    }
  })();
  if (chave) relatados.set(chave, envio);
  return envio;
}

/**
 * Erro inesperado numa tela (rodada 7, `1-acesso-e-erros.html`, "Erro inesperado"): o erro é
 * relatado ao servidor (registro de erros, requisitos §19.6) e a tela mostra o código para o
 * suporte, com "Tentar de novo" e "Voltar".
 */
export function ErroInesperado({ telaInteira = false }: { telaInteira?: boolean }) {
  const erro = useRouteError();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { data: usuario } = useSessao();
  const [relato, setRelato] = useState<Relato>({ estado: 'registrando' });
  const [momento] = useState(() => new Date());

  const naoEncontrada = isRouteErrorResponse(erro) && erro.status === 404;
  useEffect(() => {
    if (naoEncontrada) return;
    let ativo = true;
    void relatar(erro, pathname).then((codigo) => {
      if (ativo) setRelato(codigo ? { estado: 'registrado', codigo } : { estado: 'falhou' });
    });
    return () => {
      ativo = false;
    };
    // O caminho é o de quando o erro aconteceu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [erro, naoEncontrada]);

  if (naoEncontrada) return <PaginaNaoEncontrada />;

  const tela = tituloDaTela(pathname);
  const mensagem = erro instanceof Error ? erro.message : String(erro);

  return (
    <div
      className={cn(
        'grid min-h-full place-items-center py-6',
        telaInteira && 'min-h-dvh bg-bg px-4',
      )}
    >
      <div className="flex max-w-140 flex-col items-center gap-3.5 text-center">
        <span className="grid size-15 place-items-center rounded-[16px] bg-err-bg text-err">
          <TriangleAlert aria-hidden className="size-7.5" />
        </span>
        <h1 className="font-display text-[2rem] leading-[1.1] font-bold text-title uppercase">
          Algo deu errado
        </h1>
        <p className="leading-[1.55] text-ink2">
          Não foi possível carregar{' '}
          {tela ? (
            <>
              a tela <b className="text-ink">{tela}</b>
            </>
          ) : (
            'esta tela'
          )}
          . Nenhum dado foi perdido.{' '}
          {relato.estado === 'falhou'
            ? 'Não conseguimos avisar o responsável pelo sistema agora: se continuar, fale com o administrador.'
            : 'O erro foi registrado e o responsável pelo sistema já foi avisado.'}
        </p>
        <span role="status" className="contents">
          {relato.estado === 'registrado' && (
            <span className="inline-flex items-center gap-2 rounded-m border-(length:--border_w) border-line bg-surface2 px-3 py-1.5 font-mono text-[0.84rem] text-ink2 select-all">
              <Hash aria-hidden className="size-3.5" />
              <span className="sr-only">Código do erro: </span>
              {relato.codigo}
            </span>
          )}
          {relato.estado === 'registrando' && (
            <span className="text-[0.84rem] text-ink3">Registrando o erro…</span>
          )}
        </span>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Button onClick={() => window.location.reload()}>
            <RefreshCw aria-hidden />
            Tentar de novo
          </Button>
          <Button
            variant="secondary"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/notas'))}
          >
            <ArrowLeft aria-hidden />
            Voltar
          </Button>
        </div>
        <details
          open
          className="w-full rounded-l border-(length:--border_w) border-line bg-surface px-3.5 py-2.5 text-left"
        >
          <summary className="cursor-pointer text-[0.875rem] font-semibold text-ink2">
            Detalhes para o suporte
          </summary>
          <p className="mt-2 text-[0.78rem] leading-[1.6] text-ink3">
            Tela: {tela ?? pathname} · {formatarMomentoErro(momento)}
            {usuario ? ` · ${usuario.nome}` : ''}
            <br />
            Mensagem: {mensagem}
            <br />
            {relato.estado === 'registrado'
              ? 'Copie o código acima se for falar com o administrador.'
              : 'Anote a tela e o horário se for falar com o administrador.'}
          </p>
        </details>
      </div>
    </div>
  );
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquare } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  dividirMencoes,
  marcaMencao,
  MAXIMO_TEXTO_COMENTARIO,
  termoDaMencao,
  type EntidadeComentario,
} from '@/shared/comentarios';
import { Avatar } from '@/client/components/avatar';
import { EstadoVazio } from '@/client/components/estado-vazio';
import { Button } from '@/client/components/ui/button';
import { api, lerResposta } from '@/client/lib/api';

type Pessoa = { id: number; nome: string };

function quando(ms: number) {
  const d = new Date(ms);
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} · ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}

/**
 * Comentários com menção (@usuário) de uma nota ou transferência (requisitos §14; rodada 4,
 * detalhe da transferência).
 */
export function Comentarios({ entidade, id }: { entidade: EntidadeComentario; id: number }) {
  const queryClient = useQueryClient();
  const chave = ['comentarios', entidade, id];
  const { data, error } = useQuery({
    queryKey: chave,
    queryFn: async () =>
      lerResposta(await api.comentarios.$get({ query: { entidade, id: String(id) } })),
  });
  const atualizar = () => queryClient.invalidateQueries({ queryKey: chave });
  const criar = useMutation({
    mutationFn: async (d: { texto: string; mencoes: number[] }) =>
      lerResposta(await api.comentarios.$post({ json: { entidade, id, ...d } })),
    onSuccess: atualizar,
  });
  const editar = useMutation({
    mutationFn: async (d: { id: number; texto: string; mencoes: number[] }) =>
      lerResposta(
        await api.comentarios[':id'].$put({
          param: { id: String(d.id) },
          json: { texto: d.texto, mencoes: d.mencoes },
        }),
      ),
    onSuccess: atualizar,
  });
  const excluir = useMutation({
    mutationFn: async (idComentario: number) =>
      lerResposta(await api.comentarios[':id'].$delete({ param: { id: String(idComentario) } })),
    onSuccess: atualizar,
  });
  const [editando, setEditando] = useState<number | null>(null);
  const lista = data?.comentarios ?? [];
  const erro = error ?? criar.error ?? editar.error ?? excluir.error;

  return (
    <section
      aria-labelledby={`comentarios-${entidade}-${id}`}
      className="rounded-l border-(length:--border_w) border-line bg-surface p-4.5"
    >
      <div className="flex items-center justify-between">
        <h2 id={`comentarios-${entidade}-${id}`} className="t-h3 text-title">
          Comentários
        </h2>
        <span className="text-[0.84rem] text-ink3">{lista.length}</span>
      </div>
      {erro && (
        <p role="alert" className="mt-2 text-[0.9rem] font-medium text-err">
          {erro.message}
        </p>
      )}
      {data && !lista.length && (
        <EstadoVazio tamanho="bloco" icone={MessageSquare} titulo="Nenhum comentário">
          Escreva abaixo; use @ para avisar alguém.
        </EstadoVazio>
      )}
      <ul className="mt-2 flex flex-col">
        {lista.map((c) => (
          <li key={c.id} className="flex gap-3 border-b border-line2 py-3 last:border-b-0">
            <Avatar nome={c.autor} fotoUrl={c.fotoUrl} />
            <div className="min-w-0 flex-1">
              <p className="text-[0.84rem]">
                <b className="text-ink">{c.autor}</b>{' '}
                <span className="text-ink3">
                  {quando(c.criadoEm)}
                  {c.editadoEm && ' · editado'}
                </span>
              </p>
              {editando === c.id ? (
                <Editor
                  inicial={c.texto}
                  pessoasIniciais={c.mencionados}
                  rotulo="Salvar"
                  ocupado={editar.isPending}
                  aoCancelar={() => setEditando(null)}
                  aoEnviar={(d) =>
                    editar.mutate({ id: c.id, ...d }, { onSuccess: () => setEditando(null) })
                  }
                />
              ) : (
                <p className="text-[0.9rem] break-words whitespace-pre-wrap text-ink">
                  {dividirMencoes(
                    c.texto,
                    c.mencionados.map((m) => m.nome),
                  ).map((p, i) =>
                    p.mencao ? (
                      <span
                        key={i}
                        className="rounded-s bg-surface2 px-1 font-semibold text-primary"
                      >
                        {p.texto}
                      </span>
                    ) : (
                      <span key={i}>{p.texto}</span>
                    ),
                  )}
                </p>
              )}
              {c.meu && editando !== c.id && (
                <div className="mt-1 flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setEditando(c.id)}>
                    Editar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={excluir.isPending}
                    onClick={() => excluir.mutate(c.id)}
                  >
                    Excluir
                  </Button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
      <Editor
        key={criar.submittedAt}
        rotulo="Enviar"
        ocupado={criar.isPending}
        aoEnviar={(d) => criar.mutate(d)}
      />
    </section>
  );
}

/** Caixa de texto com sugestão de pessoas ao digitar @. */
function Editor({
  inicial = '',
  pessoasIniciais = [],
  rotulo,
  ocupado,
  aoEnviar,
  aoCancelar,
}: {
  inicial?: string;
  pessoasIniciais?: Pessoa[];
  rotulo: string;
  ocupado?: boolean;
  aoEnviar: (d: { texto: string; mencoes: number[] }) => void;
  aoCancelar?: () => void;
}) {
  const [texto, setTexto] = useState(inicial);
  const [pessoas, setPessoas] = useState<Pessoa[]>(pessoasIniciais);
  const [termo, setTermo] = useState<string | null>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const sugestoes = useQuery({
    queryKey: ['comentarios', 'usuarios', termo],
    queryFn: async () =>
      lerResposta(await api.comentarios.usuarios.$get({ query: { busca: termo ?? '' } })),
    enabled: termo !== null && termo.length >= 2,
  });

  function mudar(valor: string, cursor: number) {
    setTexto(valor);
    setTermo(termoDaMencao(valor.slice(0, cursor)));
  }

  function escolher(p: Pessoa) {
    const cursor = campo.current?.selectionStart ?? texto.length;
    const antes = texto.slice(0, cursor).replace(/@[^\s@]*$/, `${marcaMencao(p.nome)} `);
    setTexto(antes + texto.slice(cursor));
    setPessoas((atual) => (atual.some((a) => a.id === p.id) ? atual : [...atual, p]));
    setTermo(null);
    campo.current?.focus();
  }

  const enviar = () => {
    if (!texto.trim()) return;
    aoEnviar({ texto: texto.trim(), mencoes: pessoas.map((p) => p.id) });
  };
  const lista = termo !== null ? (sugestoes.data?.usuarios ?? []) : [];

  return (
    <div className="relative mt-3">
      <div className="flex items-end gap-2 rounded-m border-(length:--border_w) border-line bg-surface p-1.5 pl-3 focus-within:border-focus">
        <textarea
          ref={campo}
          rows={inicial ? 2 : 1}
          value={texto}
          maxLength={MAXIMO_TEXTO_COMENTARIO}
          aria-label="Comentário"
          placeholder="Escreva um comentário… use @ para avisar alguém"
          onChange={(e) => mudar(e.target.value, e.target.selectionStart)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) enviar();
            if (e.key === 'Escape') setTermo(null);
          }}
          className="min-h-9 flex-1 resize-y border-0 bg-transparent py-1.5 text-[0.9rem] text-ink outline-none"
        />
        {aoCancelar && (
          <Button variant="ghost" size="sm" onClick={aoCancelar}>
            Cancelar
          </Button>
        )}
        <Button variant="secondary" size="sm" disabled={ocupado || !texto.trim()} onClick={enviar}>
          {rotulo}
        </Button>
      </div>
      {lista.length > 0 && (
        <ul
          role="listbox"
          aria-label="Pessoas para mencionar"
          className="absolute z-20 mt-1 w-64 rounded-m border-(length:--border_w) border-line bg-surface py-1 shadow-[0_12px_30px_-12px_rgba(var(--shadow),0.4)]"
        >
          {lista.map((p) => (
            <li key={p.id} role="option" aria-selected={false}>
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[0.875rem] text-ink hover:bg-surface2"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => escolher(p)}
              >
                <Avatar nome={p.nome} className="size-6" />
                {p.nome}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

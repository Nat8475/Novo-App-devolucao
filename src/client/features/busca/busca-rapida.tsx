import { Building2, FilePen, ScanBarcode, Search, UserRound, type LucideIcon } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ROTULOS_TIPO_NOTA } from '@/shared/alertas';
import { contemPalavras, interpretarBusca } from '@/shared/busca';
import { formatarCnpj } from '@/shared/cnpj';
import { formatarNumeroNota } from '@/shared/formatacao';
import type { Permissao } from '@/shared/permissoes';
import { gruposVisiveis } from '@/client/app/shell/itens-visiveis';
import { Placa } from '@/client/components/placa';
import { useNomesStatus } from '@/client/features/status/usar-status';
import { cn } from '@/client/lib/utils';
import { useBusca, useBuscarAgora } from './usar-busca';

const ORDEM_GRUPOS = ['Notas', 'Fornecedores', 'Telas', 'Ações'] as const;

type Item = {
  chave: string;
  grupo: (typeof ORDEM_GRUPOS)[number];
  conteudo: ReactNode;
  detalhe?: ReactNode;
  abrir: () => void;
};

/**
 * Busca rápida (`Ctrl+K`; rodada 3a, `2-notas.html` tela 4): notas, fornecedores, telas e
 * ações, navegando com as setas. Lendo o código de barras de um DANFE aqui, abre a nota.
 */
export function BuscaRapida({
  aberta,
  aoMudar,
  permissoes,
}: {
  aberta: boolean;
  aoMudar: (aberta: boolean) => void;
  permissoes: readonly Permissao[];
}) {
  return (
    <Dialog.Root open={aberta} onOpenChange={aoMudar}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[rgba(10,14,38,0.45)]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[max(1rem,min(110px,10vh))] left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[min(40rem,calc(100vw-2rem))] -translate-x-1/2 flex-col overflow-hidden rounded-l border-(length:--border_w) border-line bg-surface shadow-[0_12px_32px_-10px_rgba(var(--shadow),0.28)]"
        >
          <Dialog.Title className="sr-only">Busca rápida</Dialog.Title>
          {/* Fica montado só enquanto aberta: cada abertura começa do zero. */}
          <ConteudoBusca permissoes={permissoes} aoFechar={() => aoMudar(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ConteudoBusca({
  permissoes,
  aoFechar,
}: {
  permissoes: readonly Permissao[];
  aoFechar: () => void;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const nomes = useNomesStatus();
  const [texto, setTexto] = useState('');
  const [ativo, setAtivo] = useState(0);
  const { data, isError, atualizando, habilitado } = useBusca(texto);
  const buscarAgora = useBuscarAgora();
  const termo = interpretarBusca(texto);

  function ir(destino: string) {
    aoFechar();
    navigate(destino);
  }

  function abrirNota(id: number) {
    aoFechar();
    // Na lista de notas, abre o painel sem mexer nos filtros.
    if (pathname === '/notas') {
      const parametros = new URLSearchParams(window.location.search);
      parametros.set('nota', String(id));
      navigate({ search: parametros.toString() });
    } else {
      navigate(`/notas?nota=${id}`);
    }
  }

  const resultados = habilitado ? data : undefined;
  const itens: Item[] = [
    ...(resultados?.notas ?? []).map((nota): Item => ({
      chave: `nota-${nota.id}`,
      grupo: 'Notas',
      conteudo: (
        <>
          <Placa>{formatarNumeroNota(nota.numero)}</Placa>
          <span className="min-w-0 truncate">
            {ROTULOS_TIPO_NOTA[nota.tipo]} · {nota.razaoSocial}
          </span>
        </>
      ),
      detalhe:
        nota.status === 'pendente' ? `${nomes[nota.status]} · ${nota.dias} d` : nomes[nota.status],
      abrir: () => abrirNota(nota.id),
    })),
    ...(resultados?.fornecedores ?? []).map((fornecedor): Item => ({
      chave: `fornecedor-${fornecedor.id}`,
      grupo: 'Fornecedores',
      conteudo: comIcone(Building2, fornecedor.razaoSocial),
      detalhe: `${formatarCnpj(fornecedor.cnpj)} · ${fornecedor.notas} ${fornecedor.notas === 1 ? 'nota' : 'notas'}`,
      abrir: () => ir(`/fornecedores/${fornecedor.id}`),
    })),
    ...(termo.tipo === 'texto' ? telas(permissoes, texto) : []).map((tela): Item => ({
      chave: `tela-${tela.caminho}`,
      grupo: 'Telas',
      conteudo: comIcone(tela.icone, tela.titulo),
      detalhe: tela.grupo,
      abrir: () => ir(tela.caminho),
    })),
    ...acoes(permissoes).map((acao): Item => ({
      chave: `acao-${acao.caminho}`,
      grupo: 'Ações',
      conteudo: comIcone(acao.icone, acao.titulo),
      detalhe: acao.atalho && (
        <span className="flex gap-1">
          {acao.atalho.map((tecla) => (
            <Tecla key={tecla}>{tecla}</Tecla>
          ))}
        </span>
      ),
      abrir: () => ir(acao.caminho),
    })),
  ];

  useEffect(() => {
    document.getElementById(`busca-item-${ativo}`)?.scrollIntoView({ block: 'nearest' });
  }, [ativo]);

  async function aoEnter() {
    // Leitura do DANFE: o leitor manda o Enter logo depois dos números, sem esperar a pausa.
    if (termo.tipo === 'chave') {
      const resultado = await buscarAgora(texto).catch(() => null);
      if (resultado?.notas[0]) abrirNota(resultado.notas[0].id);
      return;
    }
    itens[ativo]?.abrir();
  }

  const semResultado =
    habilitado && !atualizando && !isError && resultados && itens.every((i) => i.grupo === 'Ações');
  const grupos = ORDEM_GRUPOS.map(
    (grupo) => [grupo, itens.filter((i) => i.grupo === grupo)] as const,
  ).filter(([, doGrupo]) => doGrupo.length > 0);
  let indice = 0;

  return (
    <>
      <div className="flex items-center gap-2.5 border-b-(length:--border_w) border-line px-4.5 py-4">
        <Search aria-hidden className="size-4.5 shrink-0 text-ink2" />
        <input
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls="busca-resultados"
          aria-activedescendant={itens[ativo] ? `busca-item-${ativo}` : undefined}
          aria-autocomplete="list"
          aria-label="Buscar"
          autoComplete="off"
          spellCheck={false}
          placeholder="Buscar NFD, fornecedor, chave…"
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            // O primeiro resultado fica marcado a cada nova busca.
            setAtivo(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              if (!itens.length) return;
              const passo = e.key === 'ArrowDown' ? 1 : -1;
              setAtivo((atual) => (atual + passo + itens.length) % itens.length);
            } else if (e.key === 'Enter') {
              e.preventDefault();
              void aoEnter();
            }
          }}
          className="min-w-0 flex-1 border-0 bg-transparent text-[1.05rem] text-ink outline-none placeholder:text-ink3"
        />
        <Tecla>Esc</Tecla>
      </div>

      <div
        id="busca-resultados"
        role="listbox"
        aria-label="Resultados"
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {habilitado && (
          <p role="status" className="px-4.5 empty:hidden [&:not(:empty)]:pt-3.5">
            {isError ? (
              <span className="text-err">
                Não foi possível buscar. Confira a conexão e tente de novo.
              </span>
            ) : !resultados && atualizando ? (
              <span className="text-ink3">Buscando…</span>
            ) : semResultado ? (
              <span className="text-ink2">
                {termo.tipo === 'chave'
                  ? 'Nenhuma nota lançada com esta chave.'
                  : `Nada encontrado para “${texto.trim()}”. Confira o número, o CNPJ ou o nome do fornecedor.`}
              </span>
            ) : null}
          </p>
        )}
        {grupos.map(([grupo, doGrupo], g) => (
          <div
            key={grupo}
            role="group"
            aria-labelledby={`busca-grupo-${g}`}
            className={cn('p-2', g > 0 && 'border-t border-line2')}
          >
            <div id={`busca-grupo-${g}`} className="t-label px-2 py-1.5">
              {grupo}
            </div>
            {doGrupo.map((item) => {
              const i = indice++;
              return (
                <div
                  key={item.chave}
                  id={`busca-item-${i}`}
                  role="option"
                  aria-selected={i === ativo}
                  onMouseMove={() => i !== ativo && setAtivo(i)}
                  onClick={item.abrir}
                  className={cn(
                    'flex cursor-pointer items-center gap-2.5 rounded-m px-2 py-2.5 text-[0.9rem] text-ink',
                    i === ativo && 'bg-sel',
                  )}
                >
                  {item.conteudo}
                  {item.detalhe && (
                    <small className="ml-auto shrink-0 pl-2 text-[0.8rem] text-ink3">
                      {item.detalhe}
                    </small>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 border-t-(length:--border_w) border-line px-4 py-2.5 text-[0.78rem] text-ink3">
        <span className="hidden items-center gap-1 sm:flex">
          <Tecla>↑</Tecla> <Tecla>↓</Tecla> navegar
        </span>
        <span className="hidden items-center gap-1 sm:flex">
          <Tecla>Enter</Tecla> abrir
        </span>
        <span>Dica: leia o código de barras de um DANFE aqui para abrir a nota</span>
      </div>
    </>
  );
}

function comIcone(Icone: LucideIcon, texto: string) {
  return (
    <>
      <Icone aria-hidden className="size-4 shrink-0 text-ink2" />
      <span className="min-w-0 truncate">{texto}</span>
    </>
  );
}

function Tecla({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-[5px] border border-line bg-surface px-1.5 py-px font-sans text-[0.75rem] text-ink3">
      {children}
    </kbd>
  );
}

/** Telas do menu (e o perfil) cujo nome tem as palavras buscadas. */
function telas(permissoes: readonly Permissao[], texto: string) {
  const doMenu = gruposVisiveis(permissoes).flatMap((grupo) =>
    grupo.itens.map((item) => ({ ...item, grupo: grupo.titulo })),
  );
  return [
    ...doMenu,
    { titulo: 'Meu perfil', caminho: '/perfil', icone: UserRound, grupo: 'Conta' },
  ].filter((tela) => contemPalavras(tela.titulo, texto));
}

/** Ações da busca, com o atalho global (requisitos §16.3). */
function acoes(permissoes: readonly Permissao[]) {
  const lista: { titulo: string; caminho: string; icone: LucideIcon; atalho?: string[] }[] = [];
  if (permissoes.some((p) => p === 'lancarNfd' || p === 'lancamentoManual')) {
    lista.push({
      titulo: 'Novo lançamento',
      caminho: '/lancamento',
      icone: ScanBarcode,
      atalho: ['Alt', 'L'],
    });
  }
  if (permissoes.includes('lancamentoManual')) {
    lista.push({ titulo: 'Lançamento manual', caminho: '/lancamento/manual', icone: FilePen });
  }
  return lista;
}

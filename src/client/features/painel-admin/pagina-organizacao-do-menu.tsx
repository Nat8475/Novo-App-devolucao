import { ChevronDown, ChevronUp, GripVertical, Plus, Trash2 } from 'lucide-react';
import { useState, type DragEvent, type ReactNode } from 'react';
import {
  NAO_OCULTAVEIS,
  organizacaoMenuSchema,
  organizarMenu,
  type OrganizacaoMenu,
} from '@/shared/organizacao-menu';
import { itensMenu, menu, type ItemMenu } from '@/client/app/navegacao';
import { CarregandoFormulario } from '@/client/components/carregando';
import { Button } from '@/client/components/ui/button';
import { Entrada } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import { cn } from '@/client/lib/utils';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

type Grupo = OrganizacaoMenu['grupos'][number];

/** O que está sendo arrastado. */
type Arrasto = { tipo: 'item'; caminho: string } | { tipo: 'grupo'; id: string };

const porCaminho = new Map(itensMenu.map((i) => [i.caminho, i]));

/**
 * Organização para editar: a gravada com as telas novas no lugar padrão (ou o menu padrão,
 * se o Admin nunca salvou). Grupos vazios da gravação somem.
 */
function paraEditar(salvo: OrganizacaoMenu): OrganizacaoMenu {
  return {
    grupos: organizarMenu(menu, { grupos: salvo.grupos, ocultos: [] }).map((g) => ({
      id: g.id,
      titulo: g.titulo,
      itens: g.itens.map((i) => i.caminho),
    })),
    ocultos: salvo.ocultos.filter((c) => porCaminho.has(c)),
  };
}

/** Tira o item de onde estiver e põe no grupo, na posição (fim se omitida). */
function moverItem(grupos: Grupo[], caminho: string, destino: string, posicao?: number) {
  const sem = grupos.map((g) => ({ ...g, itens: g.itens.filter((c) => c !== caminho) }));
  return sem.map((g) => {
    if (g.id !== destino) return g;
    const itens = [...g.itens];
    itens.splice(posicao ?? itens.length, 0, caminho);
    return { ...g, itens };
  });
}

/**
 * Organização do menu (requisitos §17; rodada 7, "Organização do menu"): ordem, grupos e itens
 * ocultos do menu, iguais para todos os usuários, com prévia. Quem não tem permissão já não vê
 * a tela; os favoritos de cada usuário continuam no topo.
 */
export function PaginaOrganizacaoMenu() {
  const { data: salvo, error } = useConfiguracao('organizacaoMenu');
  const salvar = useSalvarConfiguracao('organizacaoMenu');
  const [rascunho, setRascunho] = useState<OrganizacaoMenu | null>(null);
  const [renomeando, setRenomeando] = useState<string | null>(null);
  const [arrasto, setArrasto] = useState<Arrasto | null>(null);

  if (error) {
    return (
      <p role="alert" className="text-[0.9rem] font-medium text-err">
        {error.message}
      </p>
    );
  }
  if (!salvo) return <CarregandoFormulario rotulo="Carregando o menu…" campos={6} />;

  const v = rascunho ?? paraEditar(salvo);
  const validado = organizacaoMenuSchema.safeParse(v);
  const erro = validado.error?.issues[0]?.message;
  const mudarGrupos = (grupos: Grupo[]) => setRascunho({ ...v, grupos });
  const ocultos = new Set(v.ocultos);

  function alternarOculto(caminho: string, visivel: boolean) {
    setRascunho({
      ...v,
      ocultos: visivel ? v.ocultos.filter((c) => c !== caminho) : [...v.ocultos, caminho],
    });
  }

  function moverGrupo(id: string, para: number) {
    const grupos = v.grupos.filter((g) => g.id !== id);
    grupos.splice(
      para,
      0,
      v.grupos.find((g) => g.id === id)!,
    );
    mudarGrupos(grupos);
  }

  /** Sobe ou desce o item; na ponta do grupo, passa para o grupo vizinho. */
  function deslocarItem(caminho: string, passo: -1 | 1) {
    const gi = v.grupos.findIndex((g) => g.itens.includes(caminho));
    const ii = v.grupos[gi].itens.indexOf(caminho);
    const alvo = ii + passo;
    if (alvo >= 0 && alvo < v.grupos[gi].itens.length) {
      return mudarGrupos(moverItem(v.grupos, caminho, v.grupos[gi].id, alvo));
    }
    const vizinho = v.grupos[gi + passo];
    if (!vizinho) return;
    mudarGrupos(moverItem(v.grupos, caminho, vizinho.id, passo === -1 ? vizinho.itens.length : 0));
  }

  function soltar(e: DragEvent, destino: { grupo: string; posicao?: number }) {
    e.preventDefault();
    if (!arrasto) return;
    if (arrasto.tipo === 'item') {
      mudarGrupos(moverItem(v.grupos, arrasto.caminho, destino.grupo, destino.posicao));
    } else if (arrasto.id !== destino.grupo) {
      moverGrupo(
        arrasto.id,
        v.grupos.filter((g) => g.id !== arrasto.id).findIndex((g) => g.id === destino.grupo),
      );
    }
    setArrasto(null);
  }

  function novoGrupo() {
    let n = 1;
    while (v.grupos.some((g) => g.id === `grupo-${n}`)) n++;
    const id = `grupo-${n}`;
    mudarGrupos([...v.grupos, { id, titulo: 'Novo grupo', itens: [] }]);
    setRenomeando(id);
  }

  const permitirSoltar = (e: DragEvent) => {
    if (arrasto) e.preventDefault();
  };

  return (
    <section>
      <h2 className="t-h2 text-title">Organização do menu</h2>
      <p className="mt-1 text-[0.92rem] text-ink2">
        Ordem, grupos e itens ocultos do menu, iguais para todos os usuários.
      </p>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,17rem)]">
        <div className="flex flex-col gap-2.5">
          <ul aria-label="Grupos do menu" className="flex flex-col gap-1">
            {v.grupos.map((grupo, gi) => (
              <li
                key={grupo.id}
                aria-label={`Grupo ${grupo.titulo}`}
                className={cn(
                  'rounded-m border-(length:--border_w) border-line bg-surface',
                  arrasto?.tipo === 'grupo' && arrasto.id === grupo.id && 'opacity-50',
                )}
                onDragOver={permitirSoltar}
                onDrop={(e) => soltar(e, { grupo: grupo.id })}
              >
                <div
                  draggable={renomeando !== grupo.id}
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move';
                    setArrasto({ tipo: 'grupo', id: grupo.id });
                  }}
                  onDragEnd={() => setArrasto(null)}
                  className="flex items-center gap-2 border-b border-line2 px-2.5 py-2 text-[0.875rem] font-semibold"
                >
                  <GripVertical aria-hidden className="size-4 shrink-0 cursor-grab text-ink3" />
                  {renomeando === grupo.id ? (
                    <Renomear
                      inicial={grupo.titulo}
                      aoConfirmar={(titulo) => {
                        mudarGrupos(
                          v.grupos.map((g) => (g.id === grupo.id ? { ...g, titulo } : g)),
                        );
                        setRenomeando(null);
                      }}
                    />
                  ) : (
                    <span className="min-w-0 flex-1 truncate">{grupo.titulo}</span>
                  )}
                  <Mover
                    rotulo={`grupo ${grupo.titulo}`}
                    aoSubir={gi > 0 ? () => moverGrupo(grupo.id, gi - 1) : undefined}
                    aoDescer={
                      gi < v.grupos.length - 1 ? () => moverGrupo(grupo.id, gi + 1) : undefined
                    }
                  />
                  {renomeando !== grupo.id && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Renomear o grupo ${grupo.titulo}`}
                      onClick={() => setRenomeando(grupo.id)}
                    >
                      Renomear
                    </Button>
                  )}
                  {!grupo.itens.length && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Excluir o grupo ${grupo.titulo}`}
                      onClick={() => mudarGrupos(v.grupos.filter((g) => g.id !== grupo.id))}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  )}
                </div>
                {grupo.itens.length ? (
                  <ul aria-label={`Itens do grupo ${grupo.titulo}`}>
                    {grupo.itens.map((caminho, ii) => {
                      const item = porCaminho.get(caminho)!;
                      const visivel = !ocultos.has(caminho);
                      return (
                        <LinhaItem
                          key={caminho}
                          item={item}
                          visivel={visivel}
                          arrastando={arrasto?.tipo === 'item' && arrasto.caminho === caminho}
                          aoArrastar={() => setArrasto({ tipo: 'item', caminho })}
                          aoSoltarArrasto={() => setArrasto(null)}
                          aoSoltar={(e) => {
                            e.stopPropagation();
                            soltar(e, { grupo: grupo.id, posicao: ii });
                          }}
                          permitirSoltar={permitirSoltar}
                          aoMudarVisivel={(vis) => alternarOculto(caminho, vis)}
                        >
                          <Mover
                            rotulo={item.titulo}
                            aoSubir={gi > 0 || ii > 0 ? () => deslocarItem(caminho, -1) : undefined}
                            aoDescer={
                              gi < v.grupos.length - 1 || ii < grupo.itens.length - 1
                                ? () => deslocarItem(caminho, 1)
                                : undefined
                            }
                          />
                        </LinhaItem>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="px-6.5 py-2.5 text-[0.84rem] text-ink3">
                    Arraste itens para este grupo.
                  </p>
                )}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="ghost" size="sm" onClick={novoGrupo}>
              <Plus aria-hidden />
              Novo grupo
            </Button>
            <span className="text-[0.8rem] text-ink3">
              Arraste itens e grupos para mudar a ordem. Itens ocultos somem para todos; quem não
              tem permissão já não vê a tela.
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 lg:sticky lg:top-0">
          <p className="t-label text-ink3">Prévia do menu</p>
          <PreviaMenu organizacao={v} />
          <p className="text-[0.8rem] text-ink3">Favoritos de cada usuário continuam no topo.</p>
          {(erro || salvar.error) && (
            <p role="alert" className="text-[0.88rem] font-medium text-err">
              {erro ?? salvar.error?.message}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {(salvo.grupos.length > 0 || salvo.ocultos.length > 0) && !rascunho && (
              <Button
                variant="ghost"
                onClick={() =>
                  salvar.mutate({ grupos: [], ocultos: [] }, { onSuccess: () => setRascunho(null) })
                }
              >
                Voltar ao padrão
              </Button>
            )}
            {rascunho && (
              <Button variant="ghost" onClick={() => setRascunho(null)}>
                Desfazer
              </Button>
            )}
            <Button
              disabled={!rascunho || !validado.success || salvar.isPending}
              onClick={() =>
                validado.success &&
                salvar.mutate(
                  {
                    ...validado.data,
                    grupos: validado.data.grupos.filter((g) => g.itens.length > 0),
                  },
                  { onSuccess: () => setRascunho(null) },
                )
              }
            >
              {salvar.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

function LinhaItem({
  item,
  visivel,
  arrastando,
  aoArrastar,
  aoSoltarArrasto,
  aoSoltar,
  permitirSoltar,
  aoMudarVisivel,
  children,
}: {
  item: ItemMenu;
  visivel: boolean;
  arrastando: boolean;
  aoArrastar: () => void;
  aoSoltarArrasto: () => void;
  aoSoltar: (e: DragEvent) => void;
  permitirSoltar: (e: DragEvent) => void;
  aoMudarVisivel: (visivel: boolean) => void;
  children: ReactNode;
}) {
  const Icone = item.icone;
  const fixo = NAO_OCULTAVEIS.includes(item.caminho);
  const id = `menu-visivel-${item.caminho.slice(1)}`;
  return (
    <li
      draggable
      onDragStart={(e) => {
        e.stopPropagation();
        e.dataTransfer.effectAllowed = 'move';
        aoArrastar();
      }}
      onDragEnd={aoSoltarArrasto}
      onDragOver={permitirSoltar}
      onDrop={aoSoltar}
      className={cn(
        'flex items-center gap-2.5 border-b border-line2 py-1.5 pr-2.5 pl-6.5 text-[0.875rem] last:border-b-0',
        !visivel && 'text-ink3',
        arrastando && 'rounded-s bg-sel',
      )}
    >
      <GripVertical aria-hidden className="size-4 shrink-0 cursor-grab text-ink3" />
      <Icone aria-hidden className="size-4 shrink-0" />
      <span className={cn('min-w-0 flex-1 truncate', !visivel && 'line-through')}>
        {item.titulo}
      </span>
      {children}
      <label htmlFor={id} className="flex w-24 items-center gap-2 text-[0.84rem]">
        <Interruptor
          id={id}
          aria-label={`${item.titulo} visível`}
          checked={visivel}
          disabled={fixo}
          title={fixo ? 'O Painel Admin não pode ser ocultado.' : undefined}
          onCheckedChange={aoMudarVisivel}
        />
        {visivel ? 'Visível' : 'Oculto'}
      </label>
    </li>
  );
}

function Mover({
  rotulo,
  aoSubir,
  aoDescer,
}: {
  rotulo: string;
  aoSubir?: () => void;
  aoDescer?: () => void;
}) {
  const classe =
    'grid size-7 place-items-center rounded-s text-ink3 hover:bg-surface2 hover:text-ink disabled:invisible';
  return (
    <span className="flex">
      <button
        type="button"
        className={classe}
        disabled={!aoSubir}
        onClick={aoSubir}
        aria-label={`Subir ${rotulo}`}
      >
        <ChevronUp aria-hidden className="size-4" />
      </button>
      <button
        type="button"
        className={classe}
        disabled={!aoDescer}
        onClick={aoDescer}
        aria-label={`Descer ${rotulo}`}
      >
        <ChevronDown aria-hidden className="size-4" />
      </button>
    </span>
  );
}

function Renomear({
  inicial,
  aoConfirmar,
}: {
  inicial: string;
  aoConfirmar: (titulo: string) => void;
}) {
  const [titulo, setTitulo] = useState(inicial);
  const confirmar = () => aoConfirmar(titulo.trim() || inicial);
  return (
    <Entrada
      autoFocus
      aria-label="Nome do grupo"
      value={titulo}
      maxLength={30}
      className="h-ctl-s min-w-0 flex-1"
      onChange={(e) => setTitulo(e.target.value)}
      onBlur={confirmar}
      onKeyDown={(e) => {
        if (e.key === 'Enter') confirmar();
        if (e.key === 'Escape') aoConfirmar(inicial);
      }}
    />
  );
}

/** Prévia do menu lateral (rodada 7, `.mside`): como todos vão ver, sem os ocultos. */
function PreviaMenu({ organizacao }: { organizacao: OrganizacaoMenu }) {
  const grupos = organizarMenu(menu, {
    ...organizacao,
    grupos: organizacao.grupos.filter((g) => g.itens.length),
  });
  return (
    <nav
      aria-label="Prévia do menu"
      className="rounded-l bg-side px-2.5 py-3.5 text-sideink [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line"
    >
      <img src="/marca/logo.png" alt="" className="h-6.5 w-fit rounded-s bg-white px-2 py-1" />
      <div className="mt-2.5">
        <p className="px-2.5 pb-1 font-display text-[0.68rem] font-semibold tracking-[0.14em] text-sidemut uppercase">
          Favoritos
        </p>
        <p className="px-2.5 py-1.5 text-[0.8rem] text-sidemut italic">de cada usuário</p>
      </div>
      {grupos.map((g) => (
        <div key={g.id} className="mt-2.5">
          <p className="px-2.5 pb-1 font-display text-[0.68rem] font-semibold tracking-[0.14em] text-sidemut uppercase">
            {g.titulo}
          </p>
          <ul>
            {g.itens.map(({ caminho, titulo, icone: Icone }) => (
              <li
                key={caminho}
                className="flex items-center gap-2.5 rounded-m px-2.5 py-1.75 text-[0.84rem]"
              >
                <Icone aria-hidden className="size-4 shrink-0" />
                {titulo}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

import { Pencil, Search, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatarMomento } from '@/shared/formatacao';
import { ROTULOS_SITUACAO, type SituacaoUsuario } from '@/shared/usuarios';
import { Avatar } from '@/client/components/avatar';
import { CarregandoTabela } from '@/client/components/carregando';
import { SemResultado } from '@/client/components/estado-vazio';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Entrada, Selecao } from '@/client/components/ui/campo';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { PainelUsuario } from './painel-usuario';
import { useCargos, useUsuarios, type UsuarioDaLista } from './usar-usuarios';

const TOM_SITUACAO = { ativo: 'ok', desativado: 'neutro', 'convite-pendente': 'aviso' } as const;

/** Usuários: quem pode entrar e com qual cargo (requisitos §5; rodada 3c). */
export function PaginaUsuarios() {
  const usuarios = useUsuarios();
  const cargos = useCargos();
  const [busca, setBusca] = useState('');
  const [cargoFiltro, setCargoFiltro] = useState('');
  const [situacaoFiltro, setSituacaoFiltro] = useState('');
  const [painel, setPainel] = useState<{ usuario: UsuarioDaLista | null } | null>(null);

  const limpar = () => {
    setBusca('');
    setCargoFiltro('');
    setSituacaoFiltro('');
  };

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return (usuarios.data ?? []).filter(
      (u) =>
        (!termo || u.nome.toLowerCase().includes(termo) || u.email.includes(termo)) &&
        (!cargoFiltro || String(u.cargo.id) === cargoFiltro) &&
        (!situacaoFiltro || u.situacao === situacaoFiltro),
    );
  }, [usuarios.data, busca, cargoFiltro, situacaoFiltro]);

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="t-h2 text-title">Usuários</h2>
          <p className="mt-1 text-[0.92rem] text-ink2">
            Quem pode entrar no sistema e com qual cargo.
          </p>
        </div>
        <Button onClick={() => setPainel({ usuario: null })} disabled={!cargos.data}>
          <UserPlus aria-hidden />
          Novo usuário
        </Button>
      </div>

      <div className="mt-5 flex flex-wrap gap-2.5">
        <label className="relative min-w-60 flex-1">
          <span className="sr-only">Buscar por nome ou e-mail</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink3"
          />
          <Entrada
            type="search"
            placeholder="Nome ou e-mail"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-9"
          />
        </label>
        <Selecao
          aria-label="Filtrar por cargo"
          value={cargoFiltro}
          onChange={(e) => setCargoFiltro(e.target.value)}
          className="w-auto"
        >
          <option value="">Todos os cargos</option>
          {cargos.data?.map((cargo) => (
            <option key={cargo.id} value={cargo.id}>
              {cargo.nome}
            </option>
          ))}
        </Selecao>
        <Selecao
          aria-label="Filtrar por situação"
          value={situacaoFiltro}
          onChange={(e) => setSituacaoFiltro(e.target.value)}
          className="w-auto"
        >
          <option value="">Todas as situações</option>
          {(Object.keys(ROTULOS_SITUACAO) as SituacaoUsuario[]).map((s) => (
            <option key={s} value={s}>
              {ROTULOS_SITUACAO[s]}
            </option>
          ))}
        </Selecao>
      </div>

      <div className="mt-4 overflow-x-auto rounded-l border-(length:--border_w) border-line bg-surface">
        <table data-tabela className="w-full min-w-160 border-collapse text-left">
          <thead>
            <tr className="border-b-(length:--border_w) border-line">
              {['Usuário', 'Cargo', 'Último acesso', 'Situação'].map((titulo) => (
                <th key={titulo} scope="col" className="t-label px-(--cell-x) py-3 font-semibold">
                  {titulo}
                </th>
              ))}
              <th scope="col" className="w-12">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((u) => (
              <tr
                key={u.id}
                onClick={() => setPainel({ usuario: u })}
                className="h-row cursor-pointer border-b border-line2 last:border-0 hover:bg-surface2"
              >
                <td className="px-(--cell-x) py-2">
                  <div className="flex items-center gap-3">
                    <Avatar
                      nome={u.nome || u.email}
                      fotoUrl={u.fotoUrl}
                      className="size-8.5 bg-primary text-onprimary"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[0.9rem] font-semibold text-ink">
                        {u.nome || <span className="text-ink3">Aguardando o primeiro acesso</span>}
                      </p>
                      <p className="truncate text-[0.78rem] text-ink3">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-(--cell-x) text-[0.9rem] text-ink">
                  {u.cargo.protegido ? (
                    <Etiqueta tom="destaque">{u.cargo.nome}</Etiqueta>
                  ) : (
                    u.cargo.nome
                  )}
                </td>
                <td className="px-(--cell-x) text-[0.9rem] text-ink2 tabular-nums">
                  {formatarMomento(u.ultimoAcessoEm)}
                </td>
                <td className="px-(--cell-x)">
                  <Etiqueta tom={TOM_SITUACAO[u.situacao]}>{ROTULOS_SITUACAO[u.situacao]}</Etiqueta>
                </td>
                <td className="px-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Editar ${u.nome || u.email}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPainel({ usuario: u });
                    }}
                  >
                    <Pencil />
                  </Button>
                </td>
              </tr>
            ))}
            {usuarios.data && filtrados.length === 0 && (
              <tr>
                <td colSpan={5}>
                  <SemResultado titulo="Nenhum usuário com estes filtros" aoLimpar={limpar}>
                    A busca e os filtros escondem os {usuarios.data.length}{' '}
                    {usuarios.data.length === 1 ? 'usuário cadastrado' : 'usuários cadastrados'}.
                  </SemResultado>
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {usuarios.isPending && (
          <CarregandoTabela rotulo="Carregando os usuários…" colunas={4} linhas={4} />
        )}
      </div>

      {usuarios.error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {usuarios.error.message}
        </p>
      )}

      <Aviso tom="protecao" className="mt-4">
        Proteção: o sistema não deixa desativar nem rebaixar o{' '}
        <strong>último administrador ativo</strong>. Desativar um usuário encerra as sessões dele na
        hora.
      </Aviso>

      {painel && cargos.data && (
        <PainelUsuario
          key={painel.usuario?.id ?? 'novo'}
          usuario={painel.usuario}
          cargos={cargos.data}
          aberto
          aoFechar={() => setPainel(null)}
        />
      )}
    </section>
  );
}

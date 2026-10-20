import { Plus } from 'lucide-react';
import { AvisoSomenteLeitura } from '@/client/components/aviso-somente-leitura';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { formatarCnpj } from '@/shared/cnpj';
import { CarregandoTabela } from '@/client/components/carregando';
import { EstadoVazio } from '@/client/components/estado-vazio';
import { Placa } from '@/client/components/placa';
import { Abas } from '@/client/components/ui/abas';
import { Button } from '@/client/components/ui/button';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { PainelComercial } from './painel-comercial';
import { PainelFilial } from './painel-filial';
import {
  useComerciais,
  useFiliais,
  type ComercialDaLista,
  type FilialDaLista,
} from './usar-filiais';

type Aba = 'filiais' | 'comerciais';

const classeTh = 't-label px-(--cell-x) py-3 text-left font-semibold';
const classeLinha = 'h-row border-b border-line2 last:border-0';

/** Filiais e comerciais (requisitos §6.1 e §6.2; rodada 3b). */
export function PaginaFiliaisEComerciais() {
  const [parametros, setParametros] = useSearchParams();
  const aba: Aba = parametros.get('aba') === 'comerciais' ? 'comerciais' : 'filiais';
  const { data: usuario } = useSessao();
  const podeEditar = Boolean(usuario?.permissoes.includes('cadastrarFiliais'));

  const filiais = useFiliais();
  const comerciais = useComerciais();
  const [filialAberta, setFilialAberta] = useState<{ filial: FilialDaLista | null } | null>(null);
  const [comercialAberto, setComercialAberto] = useState<{
    comercial: ComercialDaLista | null;
  } | null>(null);

  const linhaClicavel = podeEditar ? 'cursor-pointer hover:bg-surface2' : '';
  const erro = filiais.error ?? comerciais.error;

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-display text-title">Filiais e comerciais</h1>
          <p className="mt-1.5 text-ink2">
            Quem atende cada fornecedor e quem recebe os e-mails de transferência.
          </p>
        </div>
        <Button
          disabled={!podeEditar}
          title={podeEditar ? undefined : 'Seu cargo não permite cadastrar.'}
          onClick={() =>
            aba === 'filiais'
              ? setFilialAberta({ filial: null })
              : setComercialAberto({ comercial: null })
          }
        >
          <Plus aria-hidden />
          {aba === 'filiais' ? 'Nova filial' : 'Novo comercial'}
        </Button>
      </div>

      {usuario && !podeEditar && (
        <AvisoSomenteLeitura oQue="as filiais e os comerciais" className="mt-4" />
      )}

      <div className="mt-5">
        <Abas<Aba>
          rotulo="Cadastros"
          ativa={aba}
          aoTrocar={(nova) => setParametros(nova === 'filiais' ? {} : { aba: nova })}
          abas={[
            { valor: 'filiais', titulo: 'Filiais', contador: filiais.data?.length },
            { valor: 'comerciais', titulo: 'Comerciais', contador: comerciais.data?.length },
          ]}
        />
      </div>

      <div className="mt-4 overflow-x-auto rounded-l border-(length:--border_w) border-line bg-surface">
        {aba === 'filiais' ? (
          <table data-tabela className="w-full min-w-150 border-collapse">
            <thead>
              <tr className="border-b-(length:--border_w) border-line">
                <th scope="col" className={classeTh}>
                  Código
                </th>
                <th scope="col" className={classeTh}>
                  Filial
                </th>
                <th scope="col" className={`${classeTh} text-right`}>
                  E-mails
                </th>
                <th scope="col" className={`${classeTh} text-right`}>
                  Fornecedores
                </th>
                <th scope="col" className={classeTh}>
                  Situação
                </th>
              </tr>
            </thead>
            <tbody>
              {filiais.data?.map((f) => (
                <tr
                  key={f.id}
                  className={`${classeLinha} ${linhaClicavel}`}
                  onClick={podeEditar ? () => setFilialAberta({ filial: f }) : undefined}
                >
                  <td className="px-(--cell-x) py-2">
                    <Placa>{f.codigo}</Placa>
                  </td>
                  <td className="px-(--cell-x) py-2">
                    {podeEditar ? (
                      <button
                        type="button"
                        className="text-left text-[0.9rem] font-semibold text-ink"
                        aria-label={`Editar ${f.nome}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setFilialAberta({ filial: f });
                        }}
                      >
                        {f.cidade}/{f.uf}
                      </button>
                    ) : (
                      <span className="text-[0.9rem] font-semibold text-ink">
                        {f.cidade}/{f.uf}
                      </span>
                    )}
                    <span className="block text-[0.78rem] text-ink3 tabular-nums">
                      {f.nome} · {formatarCnpj(f.cnpj)}
                    </span>
                  </td>
                  <td className="num px-(--cell-x) text-[0.9rem] text-ink">{f.emails.length}</td>
                  <td className="num px-(--cell-x) text-[0.9rem] text-ink">
                    {f.matriz ? '—' : f.fornecedores}
                  </td>
                  <td className="px-(--cell-x)">
                    {f.matriz ? (
                      <Etiqueta tom="destaque">Matriz</Etiqueta>
                    ) : f.ativa ? (
                      <Etiqueta tom="ok">Ativa</Etiqueta>
                    ) : (
                      <Etiqueta>Inativa</Etiqueta>
                    )}
                  </td>
                </tr>
              ))}
              {filiais.data?.length === 0 && (
                <tr>
                  <td colSpan={5}>
                    <EstadoVazio
                      titulo="Nenhuma filial cadastrada"
                      acoes={
                        podeEditar && (
                          <Button onClick={() => setFilialAberta({ filial: null })}>
                            <Plus aria-hidden />
                            Nova filial
                          </Button>
                        )
                      }
                    >
                      Comece pela Matriz. Depois, cadastre as filiais que atendem os fornecedores.
                    </EstadoVazio>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <table data-tabela className="w-full min-w-150 border-collapse">
            <thead>
              <tr className="border-b-(length:--border_w) border-line">
                <th scope="col" className={classeTh}>
                  Comercial
                </th>
                <th scope="col" className={classeTh}>
                  E-mail
                </th>
                <th scope="col" className={`${classeTh} text-right`}>
                  Fornecedores
                </th>
                <th scope="col" className={classeTh}>
                  Situação
                </th>
              </tr>
            </thead>
            <tbody>
              {comerciais.data?.map((c) => (
                <tr
                  key={c.id}
                  className={`${classeLinha} ${linhaClicavel}`}
                  onClick={podeEditar ? () => setComercialAberto({ comercial: c }) : undefined}
                >
                  <td className="px-(--cell-x) text-[0.9rem] font-semibold text-ink">{c.nome}</td>
                  <td className="px-(--cell-x) text-[0.9rem] text-ink2">{c.email}</td>
                  <td className="num px-(--cell-x) text-[0.9rem] text-ink">
                    {c.fornecedores.length}
                  </td>
                  <td className="px-(--cell-x)">
                    {c.ativo ? <Etiqueta tom="ok">Ativo</Etiqueta> : <Etiqueta>Inativo</Etiqueta>}
                  </td>
                </tr>
              ))}
              {comerciais.data?.length === 0 && (
                <tr>
                  <td colSpan={4}>
                    <EstadoVazio
                      titulo="Nenhum comercial cadastrado"
                      acoes={
                        podeEditar && (
                          <Button onClick={() => setComercialAberto({ comercial: null })}>
                            <Plus aria-hidden />
                            Novo comercial
                          </Button>
                        )
                      }
                    >
                      Cada comercial é escolhido na ficha dos fornecedores que atende e recebe os
                      e-mails das notas deles.
                    </EstadoVazio>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
        {(aba === 'filiais' ? filiais.isPending : comerciais.isPending) && (
          <CarregandoTabela
            rotulo={aba === 'filiais' ? 'Carregando as filiais…' : 'Carregando os comerciais…'}
            colunas={aba === 'filiais' ? 5 : 4}
            linhas={3}
          />
        )}
      </div>

      {erro && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {erro.message}
        </p>
      )}

      {filialAberta && (
        <PainelFilial filial={filialAberta.filial} aoFechar={() => setFilialAberta(null)} />
      )}
      {comercialAberto && (
        <PainelComercial
          comercial={comercialAberto.comercial}
          outrosComerciais={(comerciais.data ?? []).filter(
            (c) => c.ativo && c.id !== comercialAberto.comercial?.id,
          )}
          aoFechar={() => setComercialAberto(null)}
        />
      )}
    </section>
  );
}

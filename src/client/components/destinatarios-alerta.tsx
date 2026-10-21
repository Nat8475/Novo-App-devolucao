import { X } from 'lucide-react';
import { useState } from 'react';
import { ROTULOS_DESTINATARIO, type DestinatarioAlerta } from '@/shared/alertas-config';
import { ehEmailValido } from '@/shared/emails';
import { Button } from '@/client/components/ui/button';
import { Entrada, Selecao } from '@/client/components/ui/campo';

export type OpcoesDestinatarios = {
  usuarios: { id: number; nome: string; email: string }[];
  cargos: { id: number; nome: string }[];
  fixos: string[];
};

function rotuloDestinatario(d: DestinatarioAlerta, opcoes: OpcoesDestinatarios): string {
  if (d.tipo === 'usuario')
    return opcoes.usuarios.find((u) => u.id === d.id)?.nome ?? 'Usuário removido';
  if (d.tipo === 'cargo') return opcoes.cargos.find((c) => c.id === d.id)?.nome ?? 'Cargo removido';
  if (d.tipo === 'fixo' || d.tipo === 'avulso') return d.email;
  return 'do fornecedor';
}

function chave(d: DestinatarioAlerta) {
  return 'id' in d ? `${d.tipo}:${d.id}` : 'email' in d ? `${d.tipo}:${d.email}` : d.tipo;
}

/**
 * Destinatários combinados em chips (rodada 5): tipo + quem. Usado nos alertas, nos relatórios
 * agendados e no "Enviar por e-mail" dos relatórios. `comFornecedor` libera comerciais e filial.
 */
export function DestinatariosAlerta({
  valor,
  aoMudar,
  opcoes,
  comFornecedor = false,
  vazio = 'Nenhum: o alerta não sai.',
  dica,
  soUsuariosECargos = false,
}: {
  valor: DestinatarioAlerta[];
  aoMudar: (lista: DestinatarioAlerta[]) => void;
  opcoes: OpcoesDestinatarios;
  comFornecedor?: boolean;
  vazio?: string;
  dica?: string;
  /** Só usuários e cargos (ex.: avisos do sininho). */
  soUsuariosECargos?: boolean;
}) {
  const [novoTipo, setNovoTipo] = useState<DestinatarioAlerta['tipo']>('usuario');
  const [novoValor, setNovoValor] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  function adicionar() {
    let novo: DestinatarioAlerta | null = null;
    if (novoTipo === 'usuario' || novoTipo === 'cargo') {
      if (novoValor) novo = { tipo: novoTipo, id: Number(novoValor) };
    } else if (novoTipo === 'fixo' || novoTipo === 'avulso') {
      const email = novoValor.trim().toLowerCase();
      if (!ehEmailValido(email)) {
        setErro('E-mail inválido.');
        return;
      }
      novo = { tipo: novoTipo, email };
    } else {
      novo = { tipo: novoTipo };
    }
    if (!novo) return;
    setErro(null);
    setNovoValor('');
    if (!valor.some((d) => chave(d) === chave(novo))) aoMudar([...valor, novo]);
  }

  const tipos = (Object.keys(ROTULOS_DESTINATARIO) as DestinatarioAlerta['tipo'][]).filter((t) =>
    soUsuariosECargos
      ? t === 'usuario' || t === 'cargo'
      : comFornecedor || (t !== 'comerciais' && t !== 'filial'),
  );
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[0.84rem] font-semibold text-ink2">Destinatários</span>
      <ul aria-label="Destinatários" className="flex flex-wrap gap-1.5">
        {valor.map((d) => (
          <li
            key={chave(d)}
            className="inline-flex items-center gap-1.5 rounded-full bg-surface2 py-1 pr-1.5 pl-2.5 text-[0.84rem] text-ink"
          >
            <span className="text-[0.74rem] font-semibold text-ink3 uppercase">
              {ROTULOS_DESTINATARIO[d.tipo]}
            </span>
            {rotuloDestinatario(d, opcoes)}
            <button
              type="button"
              aria-label={`Remover ${rotuloDestinatario(d, opcoes)}`}
              onClick={() => aoMudar(valor.filter((x) => chave(x) !== chave(d)))}
              className="grid size-5 place-items-center rounded-full text-ink3 hover:bg-line2 hover:text-ink"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </li>
        ))}
        {!valor.length && <li className="text-[0.84rem] text-ink3">{vazio}</li>}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <Selecao
          aria-label="Tipo de destinatário"
          className="w-36"
          value={novoTipo}
          onChange={(e) => {
            setNovoTipo(e.target.value as DestinatarioAlerta['tipo']);
            setNovoValor('');
          }}
        >
          {tipos.map((t) => (
            <option key={t} value={t}>
              {ROTULOS_DESTINATARIO[t]}
            </option>
          ))}
        </Selecao>
        {(novoTipo === 'usuario' || novoTipo === 'cargo' || novoTipo === 'fixo') && (
          <Selecao
            aria-label="Destinatário"
            className="w-60"
            value={novoValor}
            onChange={(e) => setNovoValor(e.target.value)}
          >
            <option value="">Escolha…</option>
            {novoTipo === 'usuario' &&
              opcoes.usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome || u.email}
                </option>
              ))}
            {novoTipo === 'cargo' &&
              opcoes.cargos.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            {novoTipo === 'fixo' &&
              opcoes.fixos.map((email) => (
                <option key={email} value={email}>
                  {email}
                </option>
              ))}
          </Selecao>
        )}
        {novoTipo === 'avulso' && (
          <Entrada
            aria-label="E-mail avulso"
            type="email"
            className="w-60"
            placeholder="nome@empresa.com.br"
            value={novoValor}
            onChange={(e) => setNovoValor(e.target.value)}
          />
        )}
        <Button variant="secondary" size="sm" onClick={adicionar}>
          Adicionar
        </Button>
      </div>
      {erro ? (
        <p role="alert" className="text-[0.8rem] font-medium text-err">
          {erro}
        </p>
      ) : (
        <p className="text-[0.8rem] text-ink3">
          {soUsuariosECargos
            ? 'Combine usuários e cargos'
            : 'Combine usuários, cargos, e-mails fixos e avulsos'}
          {comFornecedor ? ', comerciais e filial do fornecedor' : ''}.{dica && ` ${dica}`}
        </p>
      )}
    </div>
  );
}

import { X } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { ehEmailValido } from '@/shared/emails';
import { cn } from '@/client/lib/utils';

/**
 * Lista de e-mails em "chips" (rodada 2, "chips de e-mails"): digite e tecle Enter,
 * vírgula ou Tab para adicionar; o × remove. E-mail inválido não entra.
 */
export function CampoEmails({
  id,
  valor,
  aoMudar,
  invalido,
}: {
  id: string;
  valor: string[];
  aoMudar: (emails: string[]) => void;
  invalido?: boolean;
}) {
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  function adicionar() {
    const novos = texto
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (novos.length === 0) return true;
    const invalidos = novos.filter((e) => !ehEmailValido(e));
    if (invalidos.length) {
      setErro(`E-mail inválido: ${invalidos.join(', ')}`);
      return false;
    }
    aoMudar([...new Set([...valor, ...novos])]);
    setTexto('');
    setErro(null);
    return true;
  }

  function teclar(evento: KeyboardEvent<HTMLInputElement>) {
    if (evento.key === 'Enter' || evento.key === ',' || (evento.key === 'Tab' && texto)) {
      if (!adicionar() || evento.key !== 'Tab') evento.preventDefault();
    } else if (evento.key === 'Backspace' && !texto && valor.length) {
      aoMudar(valor.slice(0, -1));
    }
  }

  return (
    <div>
      <div
        className={cn(
          'flex min-h-ctl flex-wrap items-center gap-1.5 rounded-m border-(length:--border_w) border-line bg-surface px-2 py-1.25 focus-within:border-focus',
          (invalido || erro) && 'border-err',
        )}
      >
        {valor.map((email) => (
          <span
            key={email}
            className="inline-flex h-6.5 items-center gap-1.5 rounded-s border border-line bg-surface2 pr-1.5 pl-2.5 text-[0.84rem] text-ink"
          >
            {email}
            <button
              type="button"
              aria-label={`Remover ${email}`}
              onClick={() => aoMudar(valor.filter((e) => e !== email))}
              className="grid size-4.5 place-items-center rounded-s text-ink3 hover:text-ink"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </span>
        ))}
        <input
          id={id}
          type="email"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={teclar}
          onBlur={adicionar}
          placeholder={valor.length ? 'Adicionar' : 'Digite o e-mail e tecle Enter'}
          className="h-7 min-w-40 flex-1 border-0 bg-transparent px-1 text-ink outline-none"
        />
      </div>
      {erro && (
        <p role="alert" className="mt-1.5 text-[0.8rem] font-medium text-err">
          {erro}
        </p>
      )}
    </div>
  );
}

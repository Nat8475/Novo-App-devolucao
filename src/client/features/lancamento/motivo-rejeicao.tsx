import { useState } from 'react';
import { normalizarTexto } from '@/shared/nfe/ler-xml';
import { Campo } from '@/client/components/ui/campo';
import { useMotivosRejeicao } from './usar-lancamento';

/**
 * Motivo da rejeição, digitado do papel (requisitos §3; rodada 3a, tela 7). Sugere os textos
 * já usados, dentro do quadro da nota, para os iguais se agruparem nos relatórios.
 */
export function MotivoRejeicao({
  id,
  valor,
  aoMudar,
}: {
  id: string;
  valor: string;
  aoMudar: (valor: string) => void;
}) {
  const [focado, setFocado] = useState(false);
  const { data: motivos = [] } = useMotivosRejeicao(true);
  const termo = normalizarTexto(valor.trim());
  const sugestoes = motivos
    .filter((m) => normalizarTexto(m.motivo).includes(termo) && m.motivo !== valor)
    .slice(0, 5);

  return (
    <div>
      <Campo
        id={id}
        rotulo="Motivo da rejeição *"
        erro={!focado && !valor.trim() ? 'Preencha o motivo, como está no papel.' : undefined}
        dica="Copie como a Havan escreveu no papel da nota. Vai no e-mail e nos relatórios."
      >
        <textarea
          id={id}
          value={valor}
          rows={2}
          maxLength={300}
          aria-required
          aria-invalid={!focado && !valor.trim()}
          onFocus={() => setFocado(true)}
          onBlur={() => setFocado(false)}
          onChange={(e) => aoMudar(e.target.value)}
          className="w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 py-2 text-ink focus-visible:border-focus aria-invalid:border-err"
        />
      </Campo>
      {focado && sugestoes.length > 0 && (
        <div className="mt-2 rounded-m border-(length:--border_w) border-line bg-surface p-1">
          <p className="t-label px-2 pt-1.5 pb-1">Textos já usados</p>
          <ul>
            {sugestoes.map((s) => (
              <li key={s.motivo}>
                <button
                  type="button"
                  // Antes do blur, para o clique valer.
                  onMouseDown={(e) => {
                    e.preventDefault();
                    aoMudar(s.motivo);
                  }}
                  className="flex w-full justify-between gap-2.5 rounded-s p-2 text-left text-[0.8rem] hover:bg-sel"
                >
                  <span>{s.motivo}</span>
                  <small className="whitespace-nowrap text-ink3">
                    {s.notas} {s.notas === 1 ? 'nota' : 'notas'}
                  </small>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

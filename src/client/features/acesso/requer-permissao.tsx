import { Copy, Inbox, Lock } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '@/client/components/ui/button';
import { PERMISSOES, type Permissao } from '@/shared/permissoes';
import { useSessao } from './usar-sessao';

/**
 * Mostra o conteúdo só para quem tem a permissão (com uma lista, basta uma delas);
 * os demais veem "Sem permissão" (rodada 7).
 */
export function RequerPermissao({
  permissao,
  children,
}: {
  permissao: Permissao | [Permissao, ...Permissao[]];
  children: ReactNode;
}) {
  const { data: usuario } = useSessao();
  const lista = Array.isArray(permissao) ? permissao : [permissao];
  if (lista.some((p) => usuario?.permissoes.includes(p))) return children;
  return <SemPermissao permissao={lista[0]} cargo={usuario?.cargo.nome ?? ''} />;
}

export function SemPermissao({ permissao, cargo }: { permissao: Permissao; cargo: string }) {
  const [copiado, setCopiado] = useState(false);
  const nome = PERMISSOES[permissao];

  async function copiarPedido() {
    await navigator.clipboard.writeText(
      `Olá! Preciso da permissão "${nome}" no RMS Transben. Meu cargo hoje é "${cargo}".`,
    );
    setCopiado(true);
  }

  return (
    <section className="mx-auto flex max-w-xl flex-col items-center py-16 text-center">
      <span aria-hidden className="grid size-15 place-items-center rounded-l bg-sel text-navy">
        <Lock className="size-6" />
      </span>
      <h1 className="t-h2 mt-5 text-title">Sem permissão para esta tela</h1>
      <p className="mt-3 text-ink2">
        O cargo <strong className="text-ink">{cargo}</strong> não inclui{' '}
        <strong className="text-ink">{nome}</strong>. Se você precisa fazer isso, peça ao
        administrador para ajustar o cargo.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link to="/notas">
            <Inbox aria-hidden />
            Voltar para Notas
          </Link>
        </Button>
        <Button variant="secondary" onClick={copiarPedido}>
          <Copy aria-hidden />
          {copiado ? 'Pedido copiado' : 'Copiar pedido para o administrador'}
        </Button>
      </div>
    </section>
  );
}

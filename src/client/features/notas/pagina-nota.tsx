import { ChevronRight } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { Button } from '@/client/components/ui/button';
import { useTelaEstreita } from '@/client/lib/usar-tela';
import { DetalheNota } from './detalhe-nota';
import { NotaNaoEncontrada } from './partes-detalhe-nota';

/** Detalhe da nota em página inteira (rodada 3a, tela 3: "pode abrir em página inteira"). */
export function PaginaNota() {
  const id = Number(useParams().id);
  const valido = Number.isInteger(id) && id > 0;
  const estreita = useTelaEstreita();
  const navigate = useNavigate();
  const { key } = useLocation();
  const verNotas = (
    <Button asChild>
      <Link to="/notas">Ver as notas</Link>
    </Button>
  );

  // No celular, a nota ocupa a tela toda, sem a barra de abas (rodada 7, "Detalhe da nota").
  // Voltar leva à tela anterior; aberta por um link compartilhado, leva à lista de notas.
  if (estreita) {
    const voltar = () => (key !== 'default' ? navigate(-1) : navigate('/notas'));
    return (
      <div className="fixed inset-0 z-30 bg-bg">
        {valido ? (
          <DetalheNota id={id} aoFechar={voltar} />
        ) : (
          <div className="p-3.5">
            <NotaNaoEncontrada acoes={verNotas} />
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-200">
      <nav aria-label="Caminho" className="mb-3 flex items-center gap-1.5 text-[0.84rem]">
        <Link to="/notas" className="text-ink2 hover:underline">
          Notas
        </Link>
        <ChevronRight aria-hidden className="size-3.5 text-ink3" />
        <span className="text-ink3">Detalhe da nota</span>
      </nav>
      <div className="overflow-hidden rounded-l border-(length:--border_w) border-line bg-surface">
        {valido ? (
          <DetalheNota id={id} />
        ) : (
          <div className="p-6">
            <NotaNaoEncontrada acoes={verNotas} />
          </div>
        )}
      </div>
    </section>
  );
}

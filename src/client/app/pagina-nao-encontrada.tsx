import { Link } from 'react-router';
import { Button } from '@/client/components/ui/button';

export function PaginaNaoEncontrada() {
  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="t-display text-title">Página não encontrada</h1>
      <p className="text-ink2">O endereço não existe ou foi mudado. Volte para a lista de notas.</p>
      <Button asChild>
        <Link to="/notas">Ir para Notas</Link>
      </Button>
    </section>
  );
}

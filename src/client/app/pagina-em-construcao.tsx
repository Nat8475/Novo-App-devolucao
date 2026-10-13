type Props = { titulo: string; fase: 1 | 2 | 3 };

/** Página provisória das telas que ainda não foram implementadas. */
export function PaginaEmConstrucao({ titulo, fase }: Props) {
  return (
    <section>
      <h1 className="t-display text-title">{titulo}</h1>
      <p className="mt-2 text-ink2">Esta tela ainda está em construção (entrega da Fase {fase}).</p>
    </section>
  );
}

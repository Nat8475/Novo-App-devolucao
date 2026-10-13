import { cn } from '@/client/lib/utils';

/** Foto do Google ou, sem foto, as iniciais do nome. */
export function Avatar({
  nome,
  fotoUrl,
  className,
}: {
  nome: string;
  fotoUrl?: string | null;
  className?: string;
}) {
  if (fotoUrl) {
    return (
      <img
        src={fotoUrl}
        alt=""
        referrerPolicy="no-referrer"
        className={cn('size-8 shrink-0 rounded-full', className)}
      />
    );
  }
  const iniciais = nome
    .split(/[\s.@_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase())
    .join('');
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-full bg-red text-[0.78rem] font-bold text-white',
        className,
      )}
    >
      {iniciais}
    </span>
  );
}

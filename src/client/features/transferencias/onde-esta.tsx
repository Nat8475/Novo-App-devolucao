import { Truck } from 'lucide-react';
import { Link } from 'react-router';
import type { StatusNota } from '@/shared/notas';
import { diaCurto } from '@/shared/transferencias';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { useTransferenciaDaNota } from './usar-transferencias';

/**
 * "Onde está" a nota (transferência atual ou última, com a data e a filial) no resumo do detalhe,
 * no computador e no celular.
 */
export function OndeEsta({ notaId, status }: { notaId: number; status: StatusNota }) {
  const { data: usuario } = useSessao();
  const podeVer = ['consultar', 'gerenciarTransferencias', 'registrarEntrega'].some((p) =>
    usuario?.permissoes.includes(p as never),
  );
  // Nota que nunca saiu de Pendente pode já ter tido uma transferência cancelada.
  const { data } = useTransferenciaDaNota(notaId, podeVer && status !== 'arquivada');
  const t = data?.transferencia;
  if (!t) return null;

  const filial = t.filial ? ` · ${t.filial.codigo} ${t.filial.cidade}` : ' · entrega pela Matriz';
  const situacao =
    t.status === 'concluida'
      ? `entregue em ${diaCurto(t.entregueEm ?? t.agendadaPara)}`
      : t.status === 'cancelada'
        ? `cancelada (era para ${diaCurto(t.agendadaPara)})`
        : `agendada para ${diaCurto(t.agendadaPara)}${t.vencida ? ' · vencida' : ''}`;

  return (
    <p className="flex flex-wrap items-center gap-1.5 text-[0.88rem] text-ink2">
      <Truck aria-hidden className="size-4 text-ink3" />
      <span>{t.status === 'em-transferencia' ? 'Em transferência:' : 'Última transferência:'}</span>
      <Link to={`/transferencias/${t.id}`} className="font-semibold text-primary underline">
        {t.codigo}
      </Link>
      <span className={t.vencida ? 'text-err' : undefined}>
        {situacao}
        {filial}
        {t.reaberta ? ' · nota reaberta' : ''}
      </span>
    </p>
  );
}

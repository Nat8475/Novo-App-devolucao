import { formatarHora } from '@/shared/formatacao';
import { nomeCurto } from './usar-sistema';

/** "10/10 · 18:00". */
function diaHora(ms: number) {
  const d = new Date(ms);
  const dia = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return `${dia} · ${formatarHora(d)}`;
}

/**
 * "Sistema em manutenção" (rodada 7, `1-acesso-e-erros.html`, seção 7): ocupa a tela toda de
 * quem não tem o Painel Admin enquanto a manutenção programada durar. Some sozinha quando o
 * sistema volta (a consulta do sistema roda a cada 20 s).
 */
export function TelaManutencao({
  nome,
  logo,
  inicio,
  fim,
}: {
  nome?: string;
  logo?: string | null;
  inicio: number | null;
  fim: number | null;
}) {
  return (
    <div
      role="alertdialog"
      aria-modal
      aria-labelledby="manutencao-titulo"
      aria-describedby="manutencao-texto"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4.5 overflow-y-auto border-t-6 border-red bg-navy px-6 py-10 text-center text-white"
    >
      <span className="rounded-l bg-white px-4 py-3">
        <img
          src={logo ?? '/marca/logo.png'}
          alt={nomeCurto(nome)}
          className="block h-11 w-auto"
          height={44}
        />
      </span>
      <h1
        id="manutencao-titulo"
        className="mt-3 font-display text-[clamp(2rem,6vw,3.2rem)] font-bold tracking-[0.03em] uppercase"
      >
        Sistema em manutenção
      </h1>
      <p id="manutencao-texto" className="max-w-[46ch] text-[1.15rem] leading-normal text-sideink">
        Estamos atualizando o {nomeCurto(nome)}. As leituras feitas no coletor durante a manutenção
        ficam guardadas no aparelho e são enviadas quando o sistema voltar.
      </p>
      <dl className="mt-2.5 flex flex-wrap justify-center gap-4 md:gap-7">
        {inicio != null && <Horario rotulo="Início" valor={diaHora(inicio)} />}
        {fim != null && <Horario rotulo="Volta prevista" valor={diaHora(fim)} />}
      </dl>
      <p className="mt-6 text-[0.9rem] text-sidemut">
        Aviso publicado pelo administrador · a página se atualiza sozinha quando o sistema voltar
      </p>
    </div>
  );
}

function Horario({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="rounded-l bg-white/8 px-5.5 py-3.5 text-left">
      <dt className="text-[0.8rem] tracking-[0.08em] text-sidemut uppercase">{rotulo}</dt>
      <dd className="font-display text-[1.6rem] font-bold">{valor}</dd>
    </div>
  );
}

import { useState } from 'react';
import { useLocation } from 'react-router';
import { formatarDiaHora, formatarHora } from '@/shared/formatacao';
import { FaixaAviso } from '@/client/features/sistema/faixa-aviso';
import { TelaManutencao } from '@/client/features/sistema/tela-manutencao';
import { useSistema } from '@/client/features/sistema/usar-sistema';

const FECHADO = 'rms:aviso-fechado';

function lerFechado() {
  try {
    return localStorage.getItem(FECHADO);
  } catch {
    return null;
  }
}

/**
 * Faixa do aviso geral no topo de todas as telas (requisitos §17; rodada 7, "Aviso geral e
 * manutenção"), aviso da manutenção programada (uma hora antes) e, durante ela, a tela
 * "Sistema em manutenção" para quem não tem o Painel Admin. Na conferência, só a faixa: o
 * coletor continua lendo e guarda as leituras até o sistema voltar.
 * Também aplica a identidade, o formato de dados e a organização do menu (`useSistema`).
 */
export function FaixaAvisoGeral() {
  const { data, situacao } = useSistema();
  const { pathname } = useLocation();
  const [fechado, setFechado] = useState(lerFechado);
  if (!data) return null;

  const { manutencao, avisoTopo } = data;
  const naConferencia = pathname.startsWith('/conferencia');

  if (situacao === 'em-andamento' && !data.usaNaManutencao && !naConferencia) {
    return (
      <TelaManutencao
        nome={data.identidade.nome}
        logo={data.identidade.logo}
        inicio={manutencao.inicio}
        fim={manutencao.fim}
      />
    );
  }

  const faixas = [];
  if (situacao === 'em-andamento') {
    const ate = manutencao.fim != null ? ` até ${formatarHora(manutencao.fim)}` : '';
    faixas.push(
      <FaixaAviso
        key="manutencao"
        tipo="manutencao"
        texto={
          data.usaNaManutencao
            ? `Sistema em manutenção${ate}: os outros usuários veem a tela de manutenção; você continua usando porque tem o Painel Admin.`
            : `Sistema em manutenção${ate}: as leituras ficam guardadas no aparelho e são enviadas quando o sistema voltar.`
        }
      />,
    );
  } else if (situacao === 'proxima' && manutencao.inicio != null) {
    const ate = manutencao.fim != null ? ` até ${formatarHora(manutencao.fim)}` : '';
    faixas.push(
      <FaixaAviso
        key="manutencao"
        tipo="manutencao"
        texto={`Manutenção programada: o sistema fica fora do ar de ${formatarDiaHora(manutencao.inicio)}${ate}. Salve o que estiver fazendo.`}
      />,
    );
  }
  if (avisoTopo && fechado !== avisoTopo.id) {
    faixas.push(
      <FaixaAviso
        key="aviso"
        tipo={avisoTopo.tipo}
        texto={avisoTopo.texto}
        aoFechar={
          avisoTopo.podeFechar
            ? () => {
                setFechado(avisoTopo.id);
                try {
                  localStorage.setItem(FECHADO, avisoTopo.id);
                } catch {
                  // Sem armazenamento local: fica fechado só até recarregar.
                }
              }
            : undefined
        }
      />,
    );
  }
  return faixas.length ? <div className="shrink-0">{faixas}</div> : null;
}

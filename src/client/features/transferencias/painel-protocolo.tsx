import { Printer } from 'lucide-react';
import { enderecoDocumento } from '@/shared/documentos';
import {
  avisoDoProtocolo,
  codigoTransferencia,
  diaCurto,
  linhasDoProtocolo,
} from '@/shared/transferencias';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { PainelLateral } from '@/client/components/ui/painel-lateral';
import { useRegistrarProtocolo, type TransferenciaDaLista } from './usar-transferencias';

/**
 * Gerar protocolo de notas entregues (requisitos §9.6; rodada 4, tela 7): mostra as linhas (uma
 * por veículo), avisa frotas ou datas diferentes, registra na linha do tempo e abre o documento.
 */
export function PainelProtocolo({
  selecionadas,
  aoFechar,
  aoGerar,
}: {
  selecionadas: TransferenciaDaLista[];
  aoFechar: () => void;
  aoGerar: () => void;
}) {
  const registrar = useRegistrarProtocolo();
  const lista = selecionadas.map((t) => ({
    id: t.id,
    frota: t.frota,
    motorista: t.motorista,
    agendadaPara: t.agendadaPara,
    fornecedor: t.fornecedor.razaoSocial,
    nfds: [] as number[],
  }));
  const aviso = avisoDoProtocolo(lista);
  const linhas = linhasDoProtocolo(lista);
  const datas = [...new Set(selecionadas.map((t) => diaCurto(t.agendadaPara)))];

  async function gerar() {
    // Abre a aba já no clique (o navegador bloqueia a que abre depois da resposta).
    const janela = window.open('', '_blank');
    try {
      await registrar.mutateAsync(selecionadas.map((t) => t.id));
      const endereco = enderecoDocumento({
        documento: 'protocolo',
        transferencias: selecionadas.map((t) => t.id),
      });
      if (janela) janela.location.href = endereco;
      else window.open(endereco, '_blank');
      aoGerar();
    } catch {
      janela?.close();
    }
  }

  return (
    <PainelLateral
      aberto
      aoFechar={aoFechar}
      titulo="Gerar protocolo de notas entregues"
      rodape={
        <>
          <Button onClick={gerar} disabled={registrar.isPending}>
            <Printer aria-hidden />
            Gerar e imprimir
          </Button>
          <Button variant="secondary" onClick={aoFechar}>
            Cancelar
          </Button>
        </>
      }
    >
      <p className="text-[0.9rem] text-ink2">
        {selecionadas.length === 1
          ? '1 transferência selecionada'
          : `${selecionadas.length} transferências selecionadas`}
      </p>
      {(aviso.frotasDiferentes || aviso.datasDiferentes) && (
        <Aviso tom="alerta" className="mt-3">
          <strong>
            {aviso.frotasDiferentes && aviso.datasDiferentes
              ? 'Frotas e datas diferentes:'
              : aviso.frotasDiferentes
                ? 'Frotas diferentes:'
                : 'Datas diferentes:'}
          </strong>{' '}
          {aviso.frotasDiferentes && 'o protocolo terá uma linha para cada frota. '}
          {aviso.datasDiferentes && `As transferências estão agendadas para ${datas.join(', ')}. `}
          Confira antes de imprimir.
        </Aviso>
      )}
      <div className="mt-4 flex flex-col gap-3">
        {linhas.map((l) => (
          <div key={l.frota} className="rounded-m border border-line2 p-3 text-[0.9rem]">
            <p className="font-semibold whitespace-nowrap text-ink">{l.frota || 'Sem frota'}</p>
            <p className="text-ink2">{l.motorista || 'Sem motorista'}</p>
            <p className="mt-1 text-ink">
              {l.clientes.map((c) => c.fornecedor.toUpperCase()).join(' · ')}
            </p>
            <p className="mt-1 text-[0.8rem] text-ink3">
              {l.transferencias.map(codigoTransferencia).join(', ')}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[0.84rem] text-ink3">
        O protocolo fica registrado na linha do tempo de cada transferência.
      </p>
      {registrar.error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {registrar.error.message}
        </p>
      )}
    </PainelLateral>
  );
}

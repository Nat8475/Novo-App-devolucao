import { HandCoins } from 'lucide-react';
import { useState } from 'react';
import { enderecoDocumento } from '@/shared/documentos';
import { formatarMoeda, hojeIso, lerNumeroBr } from '@/shared/formatacao';
import { vendaSchema } from '@/shared/movimentacoes';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { enviarEmailVenda } from '@/client/features/emails/emails-fase-2';
import { CaixaEnviarEmail, useEnviarEmailMovimentacao } from './enviar-email';
import { ErroDaJanela, Janela, NotasDaJanela, type NotaDaJanela } from './janela';
import { useMotivosVenda, useVender } from './usar-movimentacoes';

/**
 * Baixa para venda (requisitos §8.2; rodada 4, "Baixa para venda"): notas pendentes inteiras,
 * com motivo da lista, valor, data e número do documento; depois abre o documento de carga.
 */
export function DialogoVenda({
  notas,
  aoFechar,
  aoConcluir,
}: {
  notas: NotaDaJanela[];
  aoFechar: () => void;
  aoConcluir?: () => void;
}) {
  const motivos = useMotivosVenda();
  const vender = useVender();
  const [motivo, setMotivo] = useState('');
  const [valor, setValor] = useState('');
  const [data, setData] = useState(hojeIso());
  const [numeroDocumento, setNumeroDocumento] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [gerarDocumento, setGerarDocumento] = useState(true);
  const email = useEnviarEmailMovimentacao('venda');
  const [erro, setErro] = useState<string | null>(null);

  const totalNotas = notas.reduce((s, n) => s + n.valorCentavos, 0);
  const motivoEscolhido = motivo || motivos.data?.[0] || '';

  async function confirmar() {
    const numero = lerNumeroBr(valor);
    const dados = vendaSchema.safeParse({
      notas: notas.map((n) => n.id),
      motivo: motivoEscolhido,
      valorCentavos: numero === undefined || Number.isNaN(numero) ? NaN : Math.round(numero * 100),
      data,
      numeroDocumento,
      observacoes,
    });
    if (!dados.success) {
      setErro(dados.error.issues[0]?.message ?? 'Confira os dados da venda.');
      return;
    }
    setErro(null);
    // A aba é aberta já no clique, para o navegador não bloquear.
    const aba = gerarDocumento ? window.open('', '_blank') : null;
    try {
      const { venda } = await vender.mutateAsync(dados.data);
      if (aba) aba.location.href = enderecoDocumento({ documento: 'carga-venda', venda });
      if (email.enviar) {
        const falha = await enviarEmailVenda(venda);
        if (falha) {
          setErro(`A venda foi registrada, mas o e-mail não saiu: ${falha}`);
          aoConcluir?.();
          return;
        }
      }
      aoConcluir?.();
      aoFechar();
    } catch {
      aba?.close();
    }
  }

  const quantas = notas.length === 1 ? '1 nota' : `${notas.length} notas`;

  return (
    <Janela
      titulo="Baixa para venda"
      descricao="A mercadoria não volta ao fornecedor. Sempre a nota inteira."
      aoFechar={aoFechar}
    >
      <NotasDaJanela notas={notas} />

      <form
        className="mt-4 flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          void confirmar();
        }}
      >
        <Campo id="venda-motivo" rotulo="Motivo da venda" erro={motivos.error?.message}>
          <Selecao
            id="venda-motivo"
            value={motivoEscolhido}
            onChange={(e) => setMotivo(e.target.value)}
            disabled={!motivos.data}
          >
            {motivos.data?.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Selecao>
        </Campo>

        <div className="grid gap-3.5 sm:grid-cols-3">
          <Campo
            id="venda-valor"
            rotulo="Valor da venda"
            dica={`Valor das notas: ${formatarMoeda(totalNotas)}`}
          >
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink3">
                R$
              </span>
              <Entrada
                id="venda-valor"
                inputMode="decimal"
                placeholder="0,00"
                className="pl-10"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
              />
            </div>
          </Campo>
          <Campo id="venda-data" rotulo="Data">
            <Entrada
              id="venda-data"
              type="date"
              max={hojeIso()}
              value={data}
              onChange={(e) => setData(e.target.value)}
            />
          </Campo>
          <Campo id="venda-documento" rotulo="Nº do documento">
            <Entrada
              id="venda-documento"
              placeholder="NF 58.112"
              maxLength={40}
              value={numeroDocumento}
              onChange={(e) => setNumeroDocumento(e.target.value)}
            />
          </Campo>
        </div>

        <Campo id="venda-observacoes" rotulo="Observações (opcional)">
          <textarea
            id="venda-observacoes"
            rows={2}
            maxLength={500}
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            className="w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 py-2 text-ink focus-visible:border-focus"
          />
        </Campo>

        <label className="flex items-center gap-2.5 text-[0.88rem]">
          <input
            type="checkbox"
            checked={gerarDocumento}
            onChange={(e) => setGerarDocumento(e.target.checked)}
            className="size-4.5 accent-(--primary)"
          />
          Gerar documento de carga da venda
        </label>

        <CaixaEnviarEmail email={email} rotulo="Enviar e-mail de venda" />

        <ErroDaJanela erro={erro ?? vender.error} />

        <div className="mt-1 flex flex-wrap justify-end gap-2.5">
          <Button type="button" variant="secondary" onClick={aoFechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={vender.isPending || !motivos.data}>
            <HandCoins aria-hidden />
            {vender.isPending ? 'Registrando…' : `Confirmar venda de ${quantas}`}
          </Button>
        </div>
      </form>
    </Janela>
  );
}

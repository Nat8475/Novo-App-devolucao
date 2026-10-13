import { MapPin } from 'lucide-react';
import { useState } from 'react';
import { localizadaSchema } from '@/shared/movimentacoes';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { ErroDaJanela, Janela, NotasDaJanela, type NotaDaJanela } from './janela';
import { useLocalizar } from './usar-movimentacoes';

/**
 * "Localizada no CD" (requisitos §8.1; rodada 4, "Falta localizada no CD"): a mercadoria da NFD
 * de falta apareceu no depósito; a nota volta para Pendente e segue para transferência.
 */
export function DialogoLocalizada({
  notas,
  aoFechar,
}: {
  notas: NotaDaJanela[];
  aoFechar: () => void;
}) {
  const localizar = useLocalizar();
  const [ondeEstava, setOndeEstava] = useState('');
  const [caixas, setCaixas] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  async function confirmar() {
    const dados = localizadaSchema.safeParse({
      notas: notas.map((n) => n.id),
      ondeEstava,
      caixas: caixas.trim() ? Number(caixas) : null,
    });
    if (!dados.success) {
      setErro(dados.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    setErro(null);
    await localizar.mutateAsync(dados.data);
    aoFechar();
  }

  return (
    <Janela
      titulo="Localizada no CD"
      descricao="A nota volta para Pendente e segue para transferência."
      aoFechar={aoFechar}
      largura="w-[min(600px,calc(100vw-32px))]"
    >
      <NotasDaJanela notas={notas} />
      <Aviso className="mt-4">
        Faltas ficam fora dos alertas de nota parada e da armazenagem. Se a mercadoria apareceu no
        depósito, diga onde estava.
      </Aviso>
      <form
        className="mt-4 flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          void confirmar().catch(() => null);
        }}
      >
        <div className="grid gap-3.5 sm:grid-cols-[minmax(0,1fr)_8rem]">
          <Campo id="localizada-onde" rotulo="Onde estava">
            <Entrada
              id="localizada-onde"
              maxLength={120}
              placeholder="Doca 3, pallet sem etiqueta"
              value={ondeEstava}
              onChange={(e) => setOndeEstava(e.target.value)}
            />
          </Campo>
          <Campo id="localizada-caixas" rotulo="Caixas">
            <Entrada
              id="localizada-caixas"
              type="number"
              min={0}
              inputMode="numeric"
              value={caixas}
              onChange={(e) => setCaixas(e.target.value)}
            />
          </Campo>
        </div>
        <ErroDaJanela erro={erro ?? localizar.error} />
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button type="button" variant="secondary" onClick={aoFechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={localizar.isPending}>
            <MapPin aria-hidden />
            {localizar.isPending ? 'Confirmando…' : 'Confirmar: localizada no CD'}
          </Button>
        </div>
      </form>
    </Janela>
  );
}

import { useState } from 'react';
import { configuracoesSchema, type Configuracao } from '@/shared/configuracoes';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

type Config = Configuracao<'relatorios'>;

/**
 * Visual do PDF dos relatórios (requisitos §12): linha do cabeçalho, rodapé, cor dos títulos e
 * das barras e o logo. Grava na configuração `relatorios` (os agendamentos ficam como estão).
 */
export function CartaoVisualRelatorios() {
  const config = useConfiguracao('relatorios');
  const salvar = useSalvarConfiguracao('relatorios');
  const [rascunho, setRascunho] = useState<Config | null>(null);

  if (!config.data) return null;
  const v = rascunho ?? config.data;
  const validado = configuracoesSchema.relatorios.safeParse(v);
  const mudar = (parte: Partial<Config>) => setRascunho({ ...v, ...parte });

  return (
    <div className="mt-5 rounded-l border-(length:--border_w) border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="t-h3 text-title">PDF dos relatórios</h3>
          <p className="mt-1 text-[0.86rem] text-ink3">
            Vale para os relatórios gerados e para os enviados por e-mail.
          </p>
        </div>
        <div className="flex gap-2">
          {rascunho && (
            <Button variant="ghost" onClick={() => setRascunho(null)}>
              Desfazer
            </Button>
          )}
          <Button
            disabled={!rascunho || !validado.success || salvar.isPending}
            onClick={() =>
              validado.success &&
              salvar.mutate(validado.data, { onSuccess: () => setRascunho(null) })
            }
          >
            {salvar.isPending ? 'Salvando…' : 'Salvar o PDF dos relatórios'}
          </Button>
        </div>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Campo
          id="rel-cabecalho"
          rotulo="Linha abaixo do título"
          dica="Ex.: nome do setor. Vazio = só o título."
        >
          <Entrada
            id="rel-cabecalho"
            value={v.cabecalho}
            onChange={(e) => mudar({ cabecalho: e.target.value })}
          />
        </Campo>
        <Campo
          id="rel-rodape"
          rotulo="Rodapé"
          dica="Vazio = razão social, CNPJ e cidade da primeira empresa emissora."
        >
          <Entrada
            id="rel-rodape"
            value={v.rodape}
            onChange={(e) => mudar({ rodape: e.target.value })}
          />
        </Campo>
        <Campo id="rel-cor" rotulo="Cor dos títulos e das barras">
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Escolher a cor"
              className="h-10 w-12 cursor-pointer rounded-m border-(length:--border_w) border-line bg-surface"
              value={/^#[0-9a-fA-F]{6}$/.test(v.cor) ? v.cor : '#000000'}
              onChange={(e) => mudar({ cor: e.target.value })}
            />
            <Entrada
              id="rel-cor"
              className="w-32"
              value={v.cor}
              onChange={(e) => mudar({ cor: e.target.value.trim() })}
            />
          </div>
        </Campo>
        <label className="flex items-center gap-3 self-end pb-2 text-[0.9rem] text-ink">
          <Interruptor checked={v.logo} onCheckedChange={(logo) => mudar({ logo })} />
          Mostrar o logo da Transben no topo
        </label>
      </div>
      {(validado.error || salvar.error) && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {validado.error?.issues[0]?.message ?? salvar.error?.message}
        </p>
      )}
    </div>
  );
}

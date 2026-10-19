import { useState } from 'react';
import { configuracoesSchema, type Configuracao } from '@/shared/configuracoes';
import { CarregandoFormulario } from '@/client/components/carregando';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';
import { SecaoIdentidade } from './secao-identidade';
import { SecaoPadroesUsuarios } from './secao-padroes-usuarios';

type ConfigSessao = Configuracao<'sessao'>;

/** Prazos oferecidos para "manter conectado" (o valor salvo entra na lista se for outro). */
const PRAZOS_MANTER = [7, 15, 30, 60, 90];

/**
 * Identidade e padrões (rodada 3c, Painel Admin › Geral): identidade e formato de dados
 * (`secao-identidade.tsx`), sessão (requisitos §5.1 e §17) e padrões dos usuários novos.
 */
export function PaginaIdentidadeEPadroes() {
  return (
    <section>
      <h2 className="t-h2 text-title">Identidade e padrões</h2>
      <p className="mt-1 text-[0.92rem] text-ink2">
        Como o sistema se apresenta e o que cada usuário novo recebe.
      </p>
      <SecaoIdentidade />
      <SecaoSessao />
    </section>
  );
}

function SecaoSessao() {
  const { data: salvo, error: erroLeitura } = useConfiguracao('sessao');
  const salvar = useSalvarConfiguracao('sessao');
  const [rascunho, setRascunho] = useState<{ horas: string; manter: string } | null>(null);

  if (erroLeitura) {
    return (
      <p role="alert" className="mt-5 text-[0.9rem] font-medium text-err">
        {erroLeitura.message}
      </p>
    );
  }
  if (!salvo) {
    return (
      <CarregandoFormulario rotulo="Carregando as configurações…" campos={2} className="mt-5" />
    );
  }

  const valores = rascunho ?? paraFormulario(salvo);
  const horas = Number(valores.horas);
  const horasValidas = Number.isInteger(horas) && horas >= 1 && horas <= 24;
  const prazos = [...new Set([...PRAZOS_MANTER, salvo.manterConectadoDias])].sort((a, b) => a - b);

  function mudar(campo: 'horas' | 'manter', valor: string) {
    setRascunho({ ...valores, [campo]: valor });
  }

  function gravar() {
    const manter = Number(valores.manter);
    const valor: ConfigSessao = configuracoesSchema.sessao.parse({
      inatividadeMinutos: horas * 60,
      permitirManterConectado: manter > 0,
      manterConectadoDias: manter > 0 ? manter : salvo!.manterConectadoDias,
    });
    salvar.mutate(valor, { onSuccess: () => setRascunho(null) });
  }

  return (
    <section className="mt-5 rounded-l border-(length:--border_w) border-line bg-surface p-4.5">
      <h3 className="t-h3 text-title">Sessão</h3>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:max-w-170">
        <Campo
          id="sessao-inatividade"
          rotulo="Desconectar após inatividade"
          dica="De 1 a 24 horas sem usar o sistema."
          erro={horasValidas ? undefined : 'Informe um número inteiro de 1 a 24 horas.'}
        >
          <div className="relative">
            <Entrada
              id="sessao-inatividade"
              type="number"
              inputMode="numeric"
              min={1}
              max={24}
              step={1}
              value={valores.horas}
              aria-invalid={!horasValidas}
              aria-describedby={horasValidas ? undefined : 'sessao-inatividade-erro'}
              onChange={(e) => mudar('horas', e.target.value)}
              className="pr-16"
            />
            <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-[0.88rem] text-ink3">
              horas
            </span>
          </div>
        </Campo>
        <Campo
          id="sessao-manter"
          rotulo="Manter conectado"
          dica="Quem marca a opção ao entrar fica conectado pelo prazo inteiro."
        >
          <Selecao
            id="sessao-manter"
            value={valores.manter}
            onChange={(e) => mudar('manter', e.target.value)}
          >
            <option value="0">Não permitido</option>
            {prazos.map((dias) => (
              <option key={dias} value={dias}>
                Permitido · {dias} dias
              </option>
            ))}
          </Selecao>
        </Campo>
      </div>
      <p className="mt-3 text-[0.84rem] text-ink3">
        O tempo de inatividade vale também para quem já está conectado; o prazo de "manter
        conectado" vale para os próximos logins.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button disabled={!rascunho || !horasValidas || salvar.isPending} onClick={gravar}>
          {salvar.isPending ? 'Salvando…' : 'Salvar sessão'}
        </Button>
        {rascunho && (
          <Button variant="ghost" onClick={() => setRascunho(null)}>
            Desfazer
          </Button>
        )}
      </div>
      {salvar.error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {salvar.error.message}
        </p>
      )}
      <SecaoPadroesUsuarios />
    </section>
  );
}

function paraFormulario(config: ConfigSessao) {
  return {
    horas: String(Math.max(1, Math.round(config.inatividadeMinutos / 60))),
    manter: config.permitirManterConectado ? String(config.manterConectadoDias) : '0',
  };
}

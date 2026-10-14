import { useState, type ReactNode } from 'react';
import { configuracoesSchema, type Configuracao } from '@/shared/configuracoes';
import { CarregandoFormulario } from '@/client/components/carregando';
import { Button } from '@/client/components/ui/button';
import { Entrada, Selecao } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import { SelecaoMultipla } from '@/client/components/ui/selecao-multipla';
import { useCargos } from '@/client/features/usuarios/usar-usuarios';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

type Config = Configuracao<'confirmacaoFilial'>;

/**
 * Confirmação pela filial (requisitos §9.4 e §17; rodada 7, Painel Admin): link ligado, prazo,
 * lembrete, fotos exigidas e validação da Matriz.
 */
export function PaginaConfirmacaoFilial() {
  const { data: salvo, error } = useConfiguracao('confirmacaoFilial');
  const salvar = useSalvarConfiguracao('confirmacaoFilial');
  const { data: cargos } = useCargos();
  const [rascunho, setRascunho] = useState<Config | null>(null);

  if (error) {
    return (
      <p role="alert" className="text-[0.9rem] font-medium text-err">
        {error.message}
      </p>
    );
  }
  if (!salvo) return <CarregandoFormulario rotulo="Carregando as configurações…" campos={5} />;

  const v = rascunho ?? salvo;
  const validado = configuracoesSchema.confirmacaoFilial.safeParse(v);
  const mudar = (parte: Partial<Config>) => setRascunho({ ...v, ...parte });
  const numero = (campo: keyof Config, texto: string) =>
    mudar({ [campo]: texto === '' ? 0 : Math.trunc(Number(texto)) } as Partial<Config>);

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="t-h2 text-title">Confirmação pela filial</h2>
          <p className="mt-1 text-[0.92rem] text-ink2">
            O link que a filial recebe para informar a entrega ao fornecedor.
          </p>
        </div>
        <div className="flex items-center gap-2">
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
            {salvar.isPending ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      </div>

      <div className="mt-5 flex flex-col rounded-l border-(length:--border_w) border-line bg-surface">
        <Linha
          rotulo="Link de confirmação"
          dica="Vai no e-mail de transferência para a filial informar a entrega."
          id="cf-ligado"
        >
          <label className="flex items-center gap-2 text-[0.9rem] text-ink">
            <Interruptor
              id="cf-ligado"
              checked={v.ligado}
              onCheckedChange={(ligado) => mudar({ ligado })}
            />
            {v.ligado ? 'Ligado' : 'Desligado'}
          </label>
        </Linha>
        <Linha
          rotulo="O link expira em"
          dica="Depois disso a filial vê “Link expirado” e pede outro. De 1 a 90 dias."
          id="cf-expira"
        >
          <Dias id="cf-expira" valor={v.expiraDias} aoMudar={(t) => numero('expiraDias', t)} />
        </Linha>
        <Linha
          rotulo="Lembrar a filial"
          dica="Dias depois da data agendada, se a entrega não for informada. 0 = sem lembrete."
          id="cf-lembrete"
        >
          <Dias
            id="cf-lembrete"
            valor={v.lembreteDiasDepois}
            aoMudar={(t) => numero('lembreteDiasDepois', t)}
          />
        </Linha>
        <Linha
          rotulo="Repetir o lembrete"
          dica="Até a entrega ser informada ou o link expirar."
          id="cf-repetir"
        >
          <Selecao
            id="cf-repetir"
            className="w-48"
            value={String(v.repetirLembreteDias)}
            disabled={v.lembreteDiasDepois === 0}
            onChange={(e) => numero('repetirLembreteDias', e.target.value)}
          >
            {[...new Set([0, 1, 2, 3, 7, v.repetirLembreteDias])]
              .sort((a, b) => a - b)
              .map((d) => (
                <option key={d} value={d}>
                  {d === 0 ? 'Não repetir' : d === 1 ? 'Todo dia' : `A cada ${d} dias`}
                </option>
              ))}
          </Selecao>
        </Linha>
        <Linha
          rotulo="Comprovantes"
          dica="Fotos do canhoto e do comunicado que a filial precisa enviar para confirmar. 0 = opcional."
          id="cf-fotos"
        >
          <div className="flex items-center gap-2">
            <Entrada
              id="cf-fotos"
              type="number"
              inputMode="numeric"
              min={0}
              max={10}
              className="w-24"
              value={v.minimoFotos}
              onChange={(e) => numero('minimoFotos', e.target.value)}
            />
            <span className="text-[0.88rem] text-ink3">
              {v.minimoFotos === 0
                ? 'opcional'
                : v.minimoFotos === 1
                  ? 'foto, pelo menos'
                  : 'fotos, pelo menos'}
            </span>
          </div>
        </Linha>
        <Linha
          rotulo="Validação da Matriz"
          dica="Com validação, a transferência só fica concluída e as notas Devolvido depois que alguém da Matriz confere."
          id="cf-validacao"
        >
          <label className="flex items-center gap-2 text-[0.9rem] text-ink">
            <Interruptor
              id="cf-validacao"
              checked={v.exigeValidacao}
              onCheckedChange={(exigeValidacao) => mudar({ exigeValidacao })}
            />
            {v.exigeValidacao ? 'Exige validação' : 'Registra a entrega direto'}
          </label>
        </Linha>
        {v.exigeValidacao && (
          <Linha
            rotulo="Quem pode validar"
            dica="Cargos escolhidos aqui. Sem nenhum, valida quem tem a permissão “Registrar entrega”."
            id="cf-cargos"
          >
            <div className="w-full max-w-100">
              <SelecaoMultipla
                id="cf-cargos"
                opcoes={(cargos ?? []).map((c) => ({ valor: c.id, rotulo: c.nome }))}
                valor={v.cargosValidam}
                aoMudar={(cargosValidam) => mudar({ cargosValidam })}
                rotuloAdicionar="Adicionar cargo"
              />
            </div>
          </Linha>
        )}
      </div>

      {!validado.success && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {validado.error.issues[0]?.message ?? 'Confira os valores.'}
        </p>
      )}
      {salvar.error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {salvar.error.message}
        </p>
      )}
    </section>
  );
}

function Linha({
  rotulo,
  dica,
  id,
  children,
}: {
  rotulo: string;
  dica: string;
  id: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-3 border-b border-line2 px-4.5 py-4 last:border-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div>
        <label htmlFor={id} className="font-semibold text-ink">
          {rotulo}
        </label>
        <p className="text-[0.84rem] text-ink2">{dica}</p>
      </div>
      <div className="flex sm:justify-end">{children}</div>
    </div>
  );
}

function Dias({ id, valor, aoMudar }: { id: string; valor: number; aoMudar: (t: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <Entrada
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        className="w-24"
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
      />
      <span className="text-[0.88rem] text-ink3">dias</span>
    </div>
  );
}

import { useState } from 'react';
import { configuracoesSchema } from '@/shared/configuracoes';
import { DIAS_SEMANA, RELATORIOS, type RelatorioAgendado } from '@/shared/relatorios';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { CampoEmails } from '@/client/components/ui/campo-emails';
import { Interruptor } from '@/client/components/ui/interruptor';
import { PainelLateral } from '@/client/components/ui/painel-lateral';
import { useConfiguracao, useSalvarConfiguracao } from '@/client/features/painel-admin/usar-admin';
import { useQueryClient } from '@tanstack/react-query';

type Agendamento = {
  ligado: boolean;
  horario: string;
  destinatarios: string[];
  diaSemana?: number;
  diaMes?: number;
};

/**
 * "Agendar envio" (rodada 5, tela 1): liga o envio por e-mail do relatório, com dia, horário de
 * Brasília e destinatários. Grava a configuração `relatorios` (exige Painel Admin).
 */
export function PainelAgendamento({
  tipo,
  aoFechar,
}: {
  tipo: RelatorioAgendado;
  aoFechar: () => void;
}) {
  const config = useConfiguracao('relatorios');
  const salvar = useSalvarConfiguracao('relatorios');
  const queryClient = useQueryClient();
  const [editado, setEditado] = useState<Agendamento | null>(null);
  const atual: Agendamento | undefined = editado ?? config.data?.agendamentos[tipo];
  const mudar = (parcial: Partial<Agendamento>) => atual && setEditado({ ...atual, ...parcial });

  const novo = config.data &&
    atual && { ...config.data, agendamentos: { ...config.data.agendamentos, [tipo]: atual } };
  const validado = novo ? configuracoesSchema.relatorios.safeParse(novo) : null;

  return (
    <PainelLateral
      aberto
      aoFechar={aoFechar}
      titulo={`Agendar relatório ${RELATORIOS[tipo].nome.toLowerCase()}`}
      rodape={
        <>
          <Button
            disabled={!validado?.success || salvar.isPending}
            onClick={() =>
              validado?.success &&
              salvar.mutate(validado.data, {
                onSuccess: () =>
                  void queryClient.invalidateQueries({ queryKey: ['relatorios'] }).then(aoFechar),
              })
            }
          >
            {salvar.isPending ? 'Salvando…' : 'Salvar agendamento'}
          </Button>
          <Button variant="ghost" onClick={aoFechar}>
            Cancelar
          </Button>
        </>
      }
    >
      {config.error && <Aviso tom="alerta">{config.error.message}</Aviso>}
      {atual && (
        <div className="flex flex-col gap-4">
          <label className="flex items-center justify-between gap-3 font-semibold">
            Enviar por e-mail
            <Interruptor checked={atual.ligado} onCheckedChange={(ligado) => mudar({ ligado })} />
          </label>
          {atual.diaSemana != null && (
            <Campo id="ag-dia-semana" rotulo="Dia da semana">
              <Selecao
                id="ag-dia-semana"
                value={atual.diaSemana}
                onChange={(e) => mudar({ diaSemana: Number(e.target.value) })}
              >
                {DIAS_SEMANA.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </Selecao>
            </Campo>
          )}
          {atual.diaMes != null && (
            <Campo id="ag-dia-mes" rotulo="Dia do mês" dica="De 1 a 28. Sai o mês anterior.">
              <Entrada
                id="ag-dia-mes"
                type="number"
                min={1}
                max={28}
                value={atual.diaMes}
                onChange={(e) => mudar({ diaMes: Number(e.target.value) })}
              />
            </Campo>
          )}
          <Campo id="ag-horario" rotulo="Horário (Brasília)">
            <Entrada
              id="ag-horario"
              type="time"
              value={atual.horario}
              onChange={(e) => mudar({ horario: e.target.value })}
            />
          </Campo>
          <Campo
            id="ag-destinatarios"
            rotulo="Destinatários"
            dica="O PDF vai anexo. No ambiente de testes, os e-mails vão só para os endereços do cartão do Gmail."
          >
            <CampoEmails
              id="ag-destinatarios"
              valor={atual.destinatarios}
              aoMudar={(destinatarios) => mudar({ destinatarios })}
            />
          </Campo>
          {validado && !validado.success && (
            <p role="alert" className="text-[0.84rem] font-medium text-err">
              {validado.error.issues[0]?.message}
            </p>
          )}
          {salvar.error && <Aviso tom="alerta">{salvar.error.message}</Aviso>}
        </div>
      )}
    </PainelLateral>
  );
}

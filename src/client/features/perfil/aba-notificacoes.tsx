import { useState } from 'react';
import {
  canalDoTipo,
  ENVIOS_EMAIL_NOTIFICACAO,
  IDS_TIPOS_NOTIFICACAO,
  TIPOS_NOTIFICACAO,
  type CanalNotificacao,
  type TipoNotificacao,
} from '@/shared/notificacoes';
import type { AlteracaoPreferencias, Preferencias } from '@/shared/preferencias';
import { Entrada, Selecao } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';

const HORARIO = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Aba Notificações de Meu perfil (requisitos §11.3): sobre o que a pessoa quer ser avisada no
 * sininho e se quer receber por e-mail, na hora ou no resumo diário. Só grava a preferência;
 * quem gera e envia os avisos é a central de notificações.
 */
export function AbaNotificacoes({
  preferencias,
  salvar,
  salvando,
  tipos = IDS_TIPOS_NOTIFICACAO,
}: {
  preferencias: Preferencias;
  salvar: (alteracao: AlteracaoPreferencias) => void;
  salvando: boolean;
  /** Tipos que a pessoa pode receber (os outros nem aparecem). */
  tipos?: readonly TipoNotificacao[];
}) {
  const [horario, setHorario] = useState<string | null>(null);

  function mudar(tipo: TipoNotificacao, parte: Partial<CanalNotificacao>) {
    const canal = { ...canalDoTipo(preferencias.notificacoes, tipo), ...parte };
    salvar({ notificacoes: { ...preferencias.notificacoes, [tipo]: canal } });
  }

  const valorHorario = horario ?? preferencias.resumoHorario;
  const horarioValido = HORARIO.test(valorHorario);

  return (
    <div className="rounded-l border-(length:--border_w) border-line bg-surface">
      <table className="w-full text-[0.9rem]">
        <caption className="sr-only">Como você quer ser avisado de cada assunto</caption>
        <thead>
          <tr className="border-b-(length:--border_w) border-line text-left">
            <th scope="col" className="px-5 py-3 t-label">
              Avisar quando
            </th>
            <th scope="col" className="px-3 py-3 t-label">
              No sininho
            </th>
            <th scope="col" className="px-5 py-3 t-label">
              Por e-mail
            </th>
          </tr>
        </thead>
        <tbody>
          {tipos.map((tipo) => {
            const canal = canalDoTipo(preferencias.notificacoes, tipo);
            const rotulo = TIPOS_NOTIFICACAO[tipo];
            return (
              <tr key={tipo} className="border-b-(length:--border_w) border-line2">
                <th scope="row" className="px-5 py-2.5 text-left font-semibold text-ink">
                  {rotulo}
                </th>
                <td className="px-3 py-2.5">
                  <Interruptor
                    aria-label={`${rotulo}: no sininho`}
                    checked={canal.sistema}
                    disabled={salvando}
                    onCheckedChange={(sistema) => mudar(tipo, { sistema })}
                  />
                </td>
                <td className="px-5 py-2.5">
                  <Selecao
                    aria-label={`${rotulo}: por e-mail`}
                    value={canal.email}
                    disabled={salvando}
                    onChange={(e) =>
                      mudar(tipo, { email: e.target.value as CanalNotificacao['email'] })
                    }
                    className="w-auto min-w-44"
                  >
                    {Object.entries(ENVIOS_EMAIL_NOTIFICACAO).map(([valor, texto]) => (
                      <option key={valor} value={valor}>
                        {texto}
                      </option>
                    ))}
                  </Selecao>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
        <div className="w-48 shrink-0">
          <label htmlFor="resumo-horario" className="text-[0.9rem] font-semibold text-ink">
            Horário do resumo diário
          </label>
          <p className="text-[0.78rem] leading-snug text-ink3">
            Hora de Brasília. Junta num e-mail só os avisos marcados "No resumo diário".
          </p>
        </div>
        <Entrada
          id="resumo-horario"
          type="time"
          value={valorHorario}
          disabled={salvando}
          aria-invalid={!horarioValido}
          onChange={(e) => setHorario(e.target.value)}
          onBlur={() => {
            if (horarioValido && valorHorario !== preferencias.resumoHorario) {
              salvar({ resumoHorario: valorHorario });
            }
            setHorario(null);
          }}
          className="w-32"
        />
      </div>
    </div>
  );
}

import { useState } from 'react';
import {
  AVISOS_LISTA_SOMA,
  PADRAO_AVISOS_SININHO,
  TIPOS_AVISO_CONFIGURAVEIS,
  type AvisosSininho,
  type DestinatarioAviso,
} from '@/shared/avisos-sininho';
import { configuracoesSchema } from '@/shared/configuracoes';
import { TIPOS_NOTIFICACAO } from '@/shared/notificacoes';
import {
  DestinatariosAlerta,
  type OpcoesDestinatarios,
} from '@/client/components/destinatarios-alerta';
import { Button } from '@/client/components/ui/button';
import { useConfiguracao, useSalvarConfiguracao } from './usar-admin';

/**
 * Quem recebe cada aviso do sininho (configuração `avisosSininho`): a regra padrão por permissão
 * ou usuários e cargos escolhidos. Menção vai sempre para quem foi mencionado.
 */
export function QuemRecebeAvisos({ opcoes }: { opcoes: OpcoesDestinatarios }) {
  const { data } = useConfiguracao('avisosSininho');
  const salvar = useSalvarConfiguracao('avisosSininho');
  const [rascunho, setRascunho] = useState<AvisosSininho | null>(null);
  if (!data) return null;

  const v = rascunho ?? data;
  const validado = configuracoesSchema.avisosSininho.safeParse(v);
  const mudar = (tipo: keyof AvisosSininho, lista: DestinatarioAviso[] | null) => {
    const { [tipo]: _antes, ...resto } = v;
    setRascunho(lista ? { ...resto, [tipo]: lista } : resto);
  };

  return (
    <div className="rounded-l border-(length:--border_w) border-line bg-surface p-4.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="t-h3 text-title">Quem recebe cada aviso</h3>
          <p className="mt-1 text-[0.84rem] text-ink2">
            Cada aviso segue a regra padrão ou vai só para os usuários e cargos escolhidos. Menções
            vão sempre para quem foi mencionado.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {rascunho && (
            <Button variant="ghost" size="sm" onClick={() => setRascunho(null)}>
              Desfazer
            </Button>
          )}
          <Button
            size="sm"
            disabled={!rascunho || !validado.success || salvar.isPending}
            onClick={() => {
              if (!validado.success) return;
              salvar.mutate(validado.data, { onSuccess: () => setRascunho(null) });
            }}
          >
            {salvar.isPending ? 'Salvando…' : 'Salvar destinatários'}
          </Button>
        </div>
      </div>
      <ul aria-label="Avisos do sininho" className="mt-3 flex flex-col">
        {TIPOS_AVISO_CONFIGURAVEIS.map((tipo) => {
          const lista = v[tipo];
          return (
            <li key={tipo} className="flex flex-col gap-2 border-t border-line2 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-semibold text-ink">{TIPOS_NOTIFICACAO[tipo]}</h4>
                  {!lista ? (
                    <p className="text-[0.84rem] text-ink3">
                      Padrão: {PADRAO_AVISOS_SININHO[tipo]}.
                    </p>
                  ) : (
                    AVISOS_LISTA_SOMA.includes(tipo) && (
                      <p className="text-[0.84rem] text-ink3">
                        Além dos escolhidos, {PADRAO_AVISOS_SININHO[tipo]} continua recebendo.
                      </p>
                    )
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`${lista ? 'Voltar ao padrão' : 'Escolher destinatários'}: ${TIPOS_NOTIFICACAO[tipo]}`}
                  onClick={() => mudar(tipo, lista ? null : [])}
                >
                  {lista ? 'Voltar ao padrão' : 'Escolher destinatários'}
                </Button>
              </div>
              {lista && (
                <DestinatariosAlerta
                  valor={lista}
                  aoMudar={(nova) =>
                    mudar(
                      tipo,
                      nova.filter(
                        (d): d is DestinatarioAviso => d.tipo === 'usuario' || d.tipo === 'cargo',
                      ),
                    )
                  }
                  opcoes={opcoes}
                  soUsuariosECargos
                  vazio={`Nenhum ainda. Sem destinatário, use "Voltar ao padrão" (${PADRAO_AVISOS_SININHO[tipo]}).`}
                />
              )}
            </li>
          );
        })}
      </ul>
      {!validado.success && (
        <p role="alert" className="text-[0.9rem] font-medium text-err">
          {validado.error.issues[0]?.message ?? 'Confira os destinatários.'}
        </p>
      )}
      {salvar.error && (
        <p role="alert" className="text-[0.9rem] font-medium text-err">
          {salvar.error.message}
        </p>
      )}
    </div>
  );
}

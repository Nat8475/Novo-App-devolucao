import { Camera, FileCode2, FileText, Lock } from 'lucide-react';
import { Link } from 'react-router';
import { useState } from 'react';
import { Aviso } from '@/client/components/ui/aviso';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import type { ConfigEnvio } from '@/client/features/lancamento/previa-emails';
import { cn } from '@/client/lib/utils';
import type { OpcoesEnvio } from './regras-envio';

/** "2026-10-12T14:30" no fuso do computador, para o mínimo do campo. */
function paraCampo(ms: number) {
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
}

/**
 * Assinatura, envio agora ou agendado, "Enviar e-mail" (quando opcional) e os anexos definidos
 * pelo Admin (rodada 3a, tela 2; rodada 8, ambiente de testes).
 */
export function OpcoesEnvioEmail({
  config,
  valor,
  aoMudar,
  temFalta,
  semEscolha = false,
}: {
  config: ConfigEnvio | undefined;
  valor: OpcoesEnvio;
  aoMudar: (valor: OpcoesEnvio) => void;
  /** Alguma NFD de falta (vai para Arquivada depois do e-mail). */
  temFalta: boolean;
  /** Sem a caixa "Enviar e-mail" (ex.: enviar depois, pela lista: o e-mail é o objetivo). */
  semEscolha?: boolean;
}) {
  const { data: usuario } = useSessao();
  // Mínimo do campo: o momento em que a tela abriu (o servidor confere de novo).
  const [agora] = useState(() => paraCampo(Date.now()));
  if (!config) return null;
  const { modoEnvio, anexos } = config.emailNfd;
  const opcional = modoEnvio !== 'sempre' && !semEscolha;

  return (
    <div className="flex flex-col gap-3.5">
      <div>
        <p className="t-label mb-1.5 text-ink2">Assinatura</p>
        <div className="flex items-center gap-3 rounded-m border-(length:--border_w) border-line p-2.5">
          {usuario?.temAssinatura ? (
            <img
              src={`/api/perfil/assinatura/${usuario.id}`}
              alt="Sua assinatura"
              className="h-10 max-w-36 rounded-s bg-white object-contain"
            />
          ) : (
            <span className="text-[0.8rem] text-ink3">
              Sem imagem.{' '}
              <Link to="/perfil" target="_blank" className="font-semibold text-ink2 underline">
                Adicionar no perfil
              </Link>
            </span>
          )}
          <span className="min-w-0 text-[0.84rem]">
            <b className="block truncate">{usuario?.nome || usuario?.email}</b>
            <span className="text-ink3">{usuario?.cargo.nome}</span>
          </span>
        </div>
      </div>

      <fieldset>
        <legend className="t-label mb-1.5 text-ink2">Envio</legend>
        {opcional && (
          <label className="mb-2 flex items-center gap-2 text-[0.88rem]">
            <input
              type="checkbox"
              checked={valor.enviar}
              onChange={(e) => aoMudar({ ...valor, enviar: e.target.checked })}
              className="size-4 accent-(--primary)"
            />
            Enviar e-mail
          </label>
        )}
        <div className={cn('flex gap-4 text-[0.88rem]', !valor.enviar && 'opacity-50')}>
          {[
            { agendar: false, rotulo: 'Enviar agora' },
            { agendar: true, rotulo: 'Agendar' },
          ].map((o) => (
            <label key={o.rotulo} className="flex items-center gap-2">
              <input
                type="radio"
                name="envio"
                disabled={!valor.enviar}
                checked={valor.agendar === o.agendar}
                onChange={() => aoMudar({ ...valor, agendar: o.agendar })}
                className="size-4 accent-(--primary)"
              />
              {o.rotulo}
            </label>
          ))}
        </div>
        {valor.enviar && valor.agendar && (
          <input
            type="datetime-local"
            aria-label="Data e hora do envio"
            value={valor.quando}
            min={agora}
            onChange={(e) => aoMudar({ ...valor, quando: e.target.value })}
            className="mt-2 h-ctl-s w-full rounded-m border-(length:--border_w) border-line bg-surface px-2.5 text-[0.88rem]"
          />
        )}
      </fieldset>

      {valor.enviar && (
        <div>
          <p className="t-label mb-1.5 flex items-center gap-1 text-ink2">
            Anexos <Lock aria-hidden className="size-3" />
            <span className="font-normal normal-case">definido pelo Admin</span>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {[
              { ligado: anexos.fotos, icone: Camera, rotulo: 'Fotos' },
              {
                ligado: anexos.danfe && config.envio.danfeDisponivel,
                icone: FileText,
                rotulo: 'DANFE',
              },
              { ligado: anexos.xml, icone: FileCode2, rotulo: 'XML' },
            ]
              .filter((a) => a.ligado)
              .map(({ icone: Icone, rotulo }) => (
                <span
                  key={rotulo}
                  className="inline-flex items-center gap-1.5 rounded-s border-(length:--border_w) border-line px-2 py-0.5 text-[0.82rem]"
                >
                  <Icone aria-hidden className="size-3.5" />
                  {rotulo}
                </span>
              ))}
          </div>
        </div>
      )}

      {valor.enviar && config.envio.modo === 'nao-configurado' && (
        <Aviso tom="alerta">
          A conta do Gmail que envia os e-mails não está autorizada. As notas serão lançadas, mas o
          e-mail não sai: peça ao administrador para autorizar em Painel Admin › Integrações.
        </Aviso>
      )}
      {valor.enviar && config.envio.ambienteTestes && (
        <Aviso>
          {config.envio.ambienteTestes.length
            ? `Ambiente de testes: os e-mails vão só para ${config.envio.ambienteTestes.join(', ')}.`
            : 'Ambiente de testes: os e-mails são só simulados, ninguém recebe.'}
        </Aviso>
      )}
      {temFalta && (
        <p className="text-[0.8rem] text-ink3">
          {valor.enviar ? (
            <>
              A NFD de falta vai para <b>Arquivada</b> depois do e-mail.
            </>
          ) : (
            'Sem o e-mail, a NFD de falta fica Pendente.'
          )}
        </p>
      )}
    </div>
  );
}

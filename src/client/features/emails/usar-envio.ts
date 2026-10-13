import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ErroApi } from '@/client/lib/api';
import { enviarEmailsDoLancamento, tentarDeNovo, type EstadoEmail } from './enviar-emails';

/**
 * Envia os e-mails do lançamento assim que o resultado aparece e acompanha cada fornecedor.
 * `envio` null = lançado sem e-mail.
 */
export function useEnvioDoLancamento(
  lancamentoId: number,
  envio: { agendadoPara: number | null } | null,
) {
  const queryClient = useQueryClient();
  const [estados, setEstados] = useState<Map<number, EstadoEmail>>(new Map());
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [terminou, setTerminou] = useState(!envio);
  const iniciado = useRef(false);

  const mudar = (fornecedorId: number, estado: EstadoEmail) =>
    setEstados((atuais) => new Map(atuais).set(fornecedorId, estado));

  useEffect(() => {
    if (!envio || iniciado.current) return;
    iniciado.current = true;
    enviarEmailsDoLancamento(lancamentoId, envio.agendadoPara, mudar)
      .catch((erro: unknown) =>
        setErroGeral(
          erro instanceof ErroApi ? erro.message : 'Não foi possível enviar os e-mails.',
        ),
      )
      .finally(() => {
        setTerminou(true);
        void queryClient.invalidateQueries({ queryKey: ['notas'] });
        void queryClient.invalidateQueries({ queryKey: ['lancamentos'] });
      });
  }, [envio, lancamentoId, queryClient]);

  // Não fechar a tela no meio do envio: os anexos estão saindo daqui.
  useEffect(() => {
    if (terminou) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [terminou]);

  async function tentarNovamente(fornecedorId: number) {
    const atual = estados.get(fornecedorId);
    if (atual?.etapa !== 'concluido' || !atual.emailId) return;
    mudar(fornecedorId, { etapa: 'enviando' });
    try {
      const { envios } = await tentarDeNovo(atual.emailId);
      const ultimo = envios[envios.length - 1];
      const falha = envios.find((e) => e.situacao === 'falhou');
      mudar(fornecedorId, {
        ...atual,
        situacao: falha ? 'falhou' : ultimo.situacao,
        modo: ultimo.modo,
        enviadoEm: ultimo.enviadoEm,
        erro: falha?.erro ?? null,
        emailId: falha?.id ?? null,
        faltasArquivadas:
          atual.faltasArquivadas + envios.reduce((s, e) => s + e.faltasArquivadas, 0),
      });
      void queryClient.invalidateQueries({ queryKey: ['notas'] });
    } catch (erro) {
      mudar(fornecedorId, {
        ...atual,
        erro: erro instanceof ErroApi ? erro.message : 'Não foi possível enviar. Tente de novo.',
      });
    }
  }

  return { estados, erroGeral, terminou, tentarNovamente };
}

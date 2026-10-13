import { Eye, Send } from 'lucide-react';
import { formatarMoeda } from '@/shared/formatacao';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { OpcoesEnvioEmail } from '@/client/features/emails/opcoes-envio';
import {
  problemaDoEnvio,
  rotuloDoBotao,
  type OpcoesEnvio,
} from '@/client/features/emails/regras-envio';
import { cn } from '@/client/lib/utils';
import { resumir, textoPendencia, tipoDaNota, type Leitura } from './leituras';
import type { ConfigEnvio } from './previa-emails';
import { CarregandoConfigLancamento } from './carregando-config';

/** Resumo do lançamento, ao lado das notas (rodada 3a, telas 2 e 7). */
export function ResumoLancamento({
  leituras,
  config,
  envio,
  aoMudarEnvio,
  aoVerPrevia,
  lancando,
  erro,
  aoLancar,
}: {
  leituras: Leitura[];
  config: ConfigEnvio | undefined;
  envio: OpcoesEnvio;
  aoMudarEnvio: (envio: OpcoesEnvio) => void;
  aoVerPrevia: () => void;
  lancando: boolean;
  erro: string | null;
  aoLancar: () => void;
}) {
  const resumo = resumir(leituras);
  const primeiraPendente = resumo.comPendencia[0];
  const lidas = leituras.filter((l) => l.estado === 'lida');
  const temRejeicao = lidas.some((l) => tipoDaNota(l) === 'rejeicao');
  const temFalta = lidas.some((l) => tipoDaNota(l) === 'falta');
  const problemaEnvio = problemaDoEnvio(envio);
  const bloqueado =
    resumo.prontas === 0 ||
    resumo.comPendencia.length > 0 ||
    lancando ||
    Boolean(problemaEnvio) ||
    !config;

  return (
    <aside
      aria-label="Resumo"
      className="flex flex-col gap-3.5 self-start rounded-l border-(length:--border_w) border-line bg-surface p-4.5 lg:sticky lg:top-4"
    >
      <h2 className="t-h3 text-title">Resumo</h2>
      <dl>
        <Linha rotulo="Notas prontas" valor={resumo.prontas} />
        {resumo.comPendencia.length > 0 && (
          <Linha rotulo="Falta preencher" valor={resumo.comPendencia.length} ruim />
        )}
        <Linha rotulo="E-mails (um por fornecedor)" valor={resumo.fornecedores} />
        {resumo.consultando > 0 && <Linha rotulo="Consultando" valor={resumo.consultando} />}
        {resumo.atencao > 0 && <Linha rotulo="Precisam de atenção" valor={resumo.atencao} ruim />}
        <Linha rotulo="Valor total" valor={formatarMoeda(resumo.valorCentavos)} />
      </dl>

      {temRejeicao && (
        <Aviso>
          Na rejeição o motivo <b>não vem no XML</b>: está só no papel. Sem ele a nota não é
          lançada.
        </Aviso>
      )}

      <CarregandoConfigLancamento />
      <OpcoesEnvioEmail config={config} valor={envio} aoMudar={aoMudarEnvio} temFalta={temFalta} />

      {envio.enviar && (
        <Button
          variant="secondary"
          className="w-full"
          disabled={!config || resumo.prontas === 0 || resumo.comPendencia.length > 0}
          onClick={aoVerPrevia}
        >
          <Eye aria-hidden />
          Ver prévia{' '}
          {resumo.fornecedores === 1 ? 'do e-mail' : `dos ${resumo.fornecedores} e-mails`}
        </Button>
      )}

      <Button className="h-12 w-full text-[1rem]" disabled={bloqueado} onClick={aoLancar}>
        <Send aria-hidden />
        {lancando ? 'Lançando…' : rotuloDoBotao(resumo.prontas, resumo.fornecedores, envio)}
      </Button>
      {primeiraPendente ? (
        <p className="text-[0.8rem] text-ink3">{textoPendencia(primeiraPendente)}</p>
      ) : (
        problemaEnvio && <p className="text-[0.8rem] text-ink3">{problemaEnvio}</p>
      )}
      {erro && (
        <p role="alert" className="text-[0.84rem] font-medium text-err">
          {erro}
        </p>
      )}
    </aside>
  );
}

function Linha({
  rotulo,
  valor,
  ruim,
}: {
  rotulo: string;
  valor: number | string;
  ruim?: boolean;
}) {
  return (
    <div className="flex justify-between gap-3 border-b border-line2 py-1.5 text-[0.9rem]">
      <dt className={cn(ruim && 'text-err')}>{rotulo}</dt>
      <dd className="font-bold tabular-nums">{valor}</dd>
    </div>
  );
}

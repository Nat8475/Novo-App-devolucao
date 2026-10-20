import { useState } from 'react';
import { PALETA_DESTAQUE } from '@/shared/cor-destaque';
import {
  FORMATOS_EXPORTACAO,
  POSICOES_AVISOS,
  TELAS_INICIAIS,
  type AlteracaoPreferencias,
  type ChavePreferencia,
  type Preferencias,
  type TelaInicial,
} from '@/shared/preferencias';
import { Selecao } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import { itensMenu } from '@/client/app/navegacao';
import type { UsuarioLogado } from '@/client/features/acesso/usar-sessao';
import { cn } from '@/client/lib/utils';
import { LinhaPreferencia, Segmentado } from './controles';

/** Segundos que os avisos ficam na tela (o valor salvo entra na lista se for outro). */
const SEGUNDOS_AVISOS = [3, 5, 8, 10, 15];

type Opcoes<T extends string> = readonly { valor: T; rotulo: string }[];

const opcoesDe = <T extends string>(mapa: Record<T, string>): Opcoes<T> =>
  (Object.entries(mapa) as [T, string][]).map(([valor, rotulo]) => ({ valor, rotulo }));

const POSICAO_MENU: Opcoes<Preferencias['posicaoMenu']> = [
  { valor: 'lateral', rotulo: 'Lateral' },
  { valor: 'topo', rotulo: 'Topo' },
];
const MODO_MENU: Opcoes<Preferencias['modoMenu']> = [
  { valor: 'expandido', rotulo: 'Expandido' },
  { valor: 'recolhido', rotulo: 'Recolhido' },
  { valor: 'oculto', rotulo: 'Oculto' },
];
const DICA_MODO: Record<Preferencias['modoMenu'], string> = {
  expandido: 'ícones e nomes',
  recolhido: 'só os ícones',
  oculto: 'abre ao encostar o mouse na borda',
};
const TEMA: Opcoes<Preferencias['tema']> = [
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'escuro', rotulo: 'Escuro' },
  { valor: 'automatico', rotulo: 'Automático' },
];
const DENSIDADE: Opcoes<Preferencias['densidade']> = [
  { valor: 'confortavel', rotulo: 'Confortável' },
  { valor: 'compacta', rotulo: 'Compacta' },
];
const FONTE: Opcoes<Preferencias['fonte']> = [
  { valor: 'pequena', rotulo: 'Pequena' },
  { valor: 'normal', rotulo: 'Normal' },
  { valor: 'grande', rotulo: 'Grande' },
];
const ANIMACOES: Opcoes<Preferencias['animacoes']> = [
  { valor: 'ligadas', rotulo: 'Ligadas' },
  { valor: 'reduzidas', rotulo: 'Reduzidas' },
];
const DETALHE: Opcoes<Preferencias['detalheNota']> = [
  { valor: 'painel', rotulo: 'Painel lateral' },
  { valor: 'janela', rotulo: 'Janela' },
  { valor: 'pagina', rotulo: 'Página inteira' },
];
const VISAO: Opcoes<Preferencias['visaoNotas']> = [
  { valor: 'tabela', rotulo: 'Tabela' },
  { valor: 'quadro', rotulo: 'Quadro por status' },
];
const LEITURA = [
  { chave: 'leituraSom', rotulo: 'Som' },
  { chave: 'leituraVibracao', rotulo: 'Vibração' },
  { chave: 'leituraContinua', rotulo: 'Leitura contínua' },
] as const;

/** Opções que "Voltar ao padrão" devolve ao padrão (as desta aba). */
export const CHAVES_ABA_PREFERENCIAS: ChavePreferencia[] = [
  'posicaoMenu',
  'modoMenu',
  'tema',
  'corDestaque',
  'densidade',
  'fonte',
  'altoContraste',
  'animacoes',
  'telaInicial',
  'detalheNota',
  'visaoNotas',
  'leituraSom',
  'leituraVibracao',
  'leituraContinua',
  'previaNota',
  'avisosPosicao',
  'avisosSegundos',
  'exportacaoFormato',
];

/** Telas que a pessoa pode abrir (sem permissão, não aparece como tela inicial). */
function telasPermitidas(permissoes: readonly string[]) {
  return (Object.entries(TELAS_INICIAIS) as [TelaInicial, { rotulo: string; caminho: string }][])
    .filter(([, { caminho }]) => {
      const item = itensMenu.find((i) => i.caminho === caminho);
      return !item?.permissoes || item.permissoes.some((p) => permissoes.includes(p));
    })
    .map(([valor, { rotulo }]) => ({ valor, rotulo }));
}

/**
 * Aba Preferências de Meu perfil (requisitos §16.1 e §16.2; rodada 3c, "Preferências"): cada
 * mudança vale na hora. O que tem cadeado foi travado pelo administrador.
 */
export function AbaPreferencias({
  usuario,
  travada,
  salvar,
  salvando,
}: {
  usuario: UsuarioLogado;
  travada: (chave: ChavePreferencia) => boolean;
  salvar: (alteracao: AlteracaoPreferencias) => void;
  salvando: boolean;
}) {
  const p = usuario.preferencias;

  function escolha<K extends ChavePreferencia>(
    chave: K,
    rotulo: string,
    dica: string | undefined,
    opcoes: Opcoes<Preferencias[K] & string>,
  ) {
    const atual = p[chave] as Preferencias[K] & string;
    return (
      <LinhaPreferencia
        rotulo={rotulo}
        dica={dica}
        travada={travada(chave)}
        valorTravado={opcoes.find((o) => o.valor === atual)?.rotulo}
      >
        <Segmentado
          rotulo={rotulo}
          valor={atual}
          opcoes={opcoes}
          desativado={salvando}
          aoMudar={(valor) => salvar({ [chave]: valor })}
        />
      </LinhaPreferencia>
    );
  }

  const telas = telasPermitidas(usuario.permissoes);
  const segundos = [...new Set([...SEGUNDOS_AVISOS, p.avisosSegundos])].sort((a, b) => a - b);

  return (
    <div className="rounded-l border-(length:--border_w) border-line bg-surface px-5">
      {escolha('posicaoMenu', 'Posição do menu', 'Lateral ou no topo', POSICAO_MENU)}
      {escolha('modoMenu', 'Modo do menu', DICA_MODO[p.modoMenu], MODO_MENU)}
      {escolha('tema', 'Tema', p.tema === 'automatico' ? 'segue o computador' : undefined, TEMA)}
      <LinhaPreferencia
        rotulo="Cor de destaque"
        dica="Botão principal, filtro ativo e foco"
        travada={travada('corDestaque')}
        valorTravado={PALETA_DESTAQUE.find((c) => c.cor === p.corDestaque)?.nome ?? p.corDestaque}
      >
        <CorDestaque
          valor={p.corDestaque}
          desativado={salvando}
          aoMudar={(cor) => salvar({ corDestaque: cor })}
        />
      </LinhaPreferencia>
      {escolha('densidade', 'Densidade', 'Compacta mostra mais linhas', DENSIDADE)}
      {escolha('fonte', 'Tamanho da fonte', undefined, FONTE)}
      <LinhaPreferencia
        rotulo="Alto contraste"
        dica="Bordas e textos mais fortes"
        travada={travada('altoContraste')}
        valorTravado={p.altoContraste ? 'Ligado' : 'Desligado'}
      >
        <label className="inline-flex items-center gap-2 text-[0.86rem] text-ink2">
          <Interruptor
            checked={p.altoContraste}
            disabled={salvando}
            onCheckedChange={(v) => salvar({ altoContraste: v })}
          />
          {p.altoContraste ? 'Ligado' : 'Desligado'}
        </label>
      </LinhaPreferencia>
      {escolha('animacoes', 'Animações', undefined, ANIMACOES)}
      <LinhaPreferencia
        rotulo="Tela inicial"
        dica="Abre ao entrar no sistema"
        travada={travada('telaInicial')}
        valorTravado={TELAS_INICIAIS[p.telaInicial].rotulo}
      >
        <Selecao
          aria-label="Tela inicial"
          value={p.telaInicial}
          disabled={salvando}
          onChange={(e) => salvar({ telaInicial: e.target.value as TelaInicial })}
          className="max-w-60"
        >
          {telas.map((t) => (
            <option key={t.valor} value={t.valor}>
              {t.rotulo}
            </option>
          ))}
        </Selecao>
      </LinhaPreferencia>
      {escolha('detalheNota', 'Detalhe da nota', 'Onde abre ao clicar numa nota', DETALHE)}
      {escolha('visaoNotas', 'Visualização das listas', 'Como a lista de notas abre', VISAO)}
      <LinhaPreferencia rotulo="Leitura de código" dica="Na conferência e no lançamento">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.86rem] text-ink2">
          {LEITURA.map(({ chave, rotulo }) => (
            <label key={chave} className="flex items-center gap-2">
              <Interruptor
                checked={p[chave]}
                disabled={salvando}
                onCheckedChange={(v) => salvar({ [chave]: v })}
              />
              {rotulo}
            </label>
          ))}
        </div>
      </LinhaPreferencia>
      <LinhaPreferencia
        rotulo="Prévia ao passar o mouse"
        dica="Resumo da NFD sobre o número"
        travada={travada('previaNota')}
        valorTravado={p.previaNota ? 'Ligada' : 'Desligada'}
      >
        <label className="inline-flex items-center gap-2 text-[0.86rem] text-ink2">
          <Interruptor
            checked={p.previaNota}
            disabled={salvando}
            onCheckedChange={(v) => salvar({ previaNota: v })}
          />
          {p.previaNota ? 'Ligada' : 'Desligada'}
        </label>
      </LinhaPreferencia>
      <LinhaPreferencia rotulo="Avisos na tela" dica="Onde aparecem e por quanto tempo">
        <div className="flex flex-wrap gap-2">
          <Selecao
            aria-label="Posição dos avisos"
            value={p.avisosPosicao}
            disabled={salvando}
            onChange={(e) =>
              salvar({ avisosPosicao: e.target.value as Preferencias['avisosPosicao'] })
            }
            className="w-auto"
          >
            {opcoesDe(POSICOES_AVISOS).map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))}
          </Selecao>
          <Selecao
            aria-label="Tempo dos avisos"
            value={p.avisosSegundos}
            disabled={salvando}
            onChange={(e) => salvar({ avisosSegundos: Number(e.target.value) })}
            className="w-auto"
          >
            {segundos.map((s) => (
              <option key={s} value={s}>
                {s} segundos
              </option>
            ))}
          </Selecao>
        </div>
      </LinhaPreferencia>
      {escolha(
        'exportacaoFormato',
        'Exportação padrão',
        'Formato sugerido ao exportar',
        opcoesDe(FORMATOS_EXPORTACAO),
      )}
    </div>
  );
}

/** Paletas prontas e "Outra cor" (cor livre; o contraste é ajustado na hora). */
function CorDestaque({
  valor,
  desativado,
  aoMudar,
}: {
  valor: string;
  desativado: boolean;
  aoMudar: (cor: string) => void;
}) {
  const livre = !PALETA_DESTAQUE.some((c) => c.cor === valor);
  const [rascunho, setRascunho] = useState<string | null>(null);
  return (
    <div
      role="radiogroup"
      aria-label="Cor de destaque"
      className="flex flex-wrap items-center gap-2"
    >
      {PALETA_DESTAQUE.map((c) => (
        <button
          key={c.cor}
          type="button"
          role="radio"
          aria-checked={valor === c.cor}
          aria-label={c.nome}
          title={c.nome}
          disabled={desativado}
          onClick={() => valor !== c.cor && aoMudar(c.cor)}
          style={c.cor === 'sistema' ? undefined : { backgroundColor: c.cor }}
          className={cn(
            'size-7 rounded-full border-2 border-surface shadow-[0_0_0_1px_var(--line)] aria-checked:shadow-[0_0_0_2px_var(--ink)]',
            c.cor === 'sistema' && 'bg-navy',
          )}
        />
      ))}
      <label
        className={cn(
          'ml-1 inline-flex items-center gap-2 rounded-m px-2 py-1 text-[0.84rem] font-semibold text-ink2',
          livre && 'bg-surface2 text-ink',
        )}
      >
        <input
          type="color"
          value={rascunho ?? (livre ? valor : '#2846a8')}
          disabled={desativado}
          onChange={(e) => setRascunho(e.target.value)}
          onBlur={() => {
            if (rascunho && rascunho !== valor) aoMudar(rascunho);
            setRascunho(null);
          }}
          className="size-7 cursor-pointer rounded-full border-0 bg-transparent p-0"
        />
        Outra cor
      </label>
    </div>
  );
}

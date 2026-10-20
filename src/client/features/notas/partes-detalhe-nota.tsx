import {
  FileCode2,
  FileQuestion,
  FileSearch,
  FileText,
  History,
  ListOrdered,
  Mail,
  Paperclip,
  ScanBarcode,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { formatarTamanho } from '@/shared/arquivos';
import { formatarHora, formatarMoeda } from '@/shared/formatacao';
import { Carregando, Esqueleto } from '@/client/components/carregando';
import { EstadoVazio } from '@/client/components/estado-vazio';
import { BotaoExcluir } from '@/client/features/lixeira/botao-excluir';
import { ErroApi } from '@/client/lib/api';
import { cn } from '@/client/lib/utils';
import { AdicionarFotos } from './adicionar-fotos';
import { dataCurta } from './datas-nota';
import { rotuloNota } from './rotulo-nota';
import type { DetalheDaNota } from './usar-notas';

/** Partes do detalhe da nota usadas no computador e no celular. */

export function Miniaturas({
  fotos,
  excluir,
}: {
  fotos: DetalheDaNota['anexos'];
  /** Mostra o "Excluir" (para a lixeira) em cada foto. */
  excluir?: boolean;
}) {
  return (
    <ul className="flex flex-wrap gap-2">
      {fotos.map((f, i) => (
        <li key={f.id} className="relative">
          {excluir && (
            <div className="absolute top-1 right-1">
              <BotaoExcluir
                entidade="arquivo"
                id={f.id}
                descricao={`a foto ${i + 1} de ${fotos.length}`}
                compacto
              />
            </div>
          )}
          <a href={`/api/arquivos/${f.id}`} target="_blank" rel="noreferrer">
            <img
              src={`/api/arquivos/${f.id}`}
              alt={f.nome}
              loading="lazy"
              className="h-22 w-30 rounded-[8px] border border-line bg-surface2 object-cover"
            />
          </a>
        </li>
      ))}
    </ul>
  );
}

export function Itens({ nota }: { nota: DetalheDaNota }) {
  if (!nota.itens.length) {
    return (
      <EstadoVazio tamanho="bloco" icone={ListOrdered} titulo="Nenhum item">
        {nota.manual ? 'Lançada só com os totais, sem os itens.' : 'A nota não tem itens.'}
      </EstadoVazio>
    );
  }
  return (
    <table className="w-full border-collapse text-[0.875rem]">
      <thead>
        <tr className="border-b border-line">
          <th className="t-label py-2 text-left">Item</th>
          <th className="t-label py-2 text-right">Qtd.</th>
          <th className="t-label py-2 text-right">Valor</th>
        </tr>
      </thead>
      <tbody>
        {nota.itens.map((item, i) => (
          <tr key={i} className="border-b border-line2">
            <td className="py-2 pr-2">
              {item.descricao}
              {item.variacao && <span className="text-ink2"> · {item.variacao}</span>}
              {item.codigo && <span className="block text-[0.78rem] text-ink3">{item.codigo}</span>}
            </td>
            <td className="num py-2 pl-2 whitespace-nowrap">
              {item.quantidade.toLocaleString('pt-BR')} {item.unidade}
            </td>
            <td className="num py-2 pl-2 whitespace-nowrap">
              {formatarMoeda(Math.round(item.valor * 100))}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Anexos({
  nota,
  fotos,
  comunicados,
}: {
  nota: DetalheDaNota;
  fotos: DetalheDaNota['anexos'];
  comunicados: DetalheDaNota['anexos'];
}) {
  // "Adicionar fotos" fica sempre no mesmo lugar: a aba vazia vira aba com fotos sem recriar o
  // botão (e sem perder o aviso "Foto adicionada.").
  const vazia = !nota.anexos.length && !nota.temXml;
  return (
    <div className="flex flex-col gap-5">
      <AdicionarFotos nota={nota} />
      {vazia && (
        <EstadoVazio tamanho="bloco" icone={Paperclip} titulo="Nenhum anexo">
          {nota.tipo === 'falta'
            ? 'Esta nota não tem XML nem comunicado guardados. A falta não precisa de foto.'
            : 'Esta nota não tem fotos, XML nem comunicado guardados.'}
        </EstadoVazio>
      )}
      {fotos.length > 0 && (
        <section>
          <h3 className="t-label mb-2">Fotos ({fotos.length})</h3>
          <Miniaturas fotos={fotos} excluir />
        </section>
      )}
      {!vazia && (
        <section>
          <h3 className="t-label mb-2">Arquivos</h3>
          <ul className="flex flex-col gap-1.5">
            {nota.temXml && (
              <LinhaArquivo
                href={`/api/notas/${nota.id}/xml`}
                icone={FileCode2}
                nome={`XML da nota ${rotuloNota(nota)}`}
              />
            )}
            {comunicados.map((c) => (
              <LinhaArquivo
                key={c.id}
                href={`/api/arquivos/${c.id}`}
                icone={FileText}
                nome={`Comunicado · ${c.nome}`}
                tamanho={c.tamanho}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function LinhaArquivo({
  href,
  icone: Icone,
  nome,
  tamanho,
}: {
  href: string;
  icone: typeof FileText;
  nome: string;
  tamanho?: number;
}) {
  return (
    <li>
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-2.5 rounded-m border border-line px-3 py-2 text-[0.875rem] hover:bg-surface2"
      >
        <Icone aria-hidden className="size-4 text-ink3" />
        <span className="min-w-0 flex-1 truncate">{nome}</span>
        {tamanho !== undefined && (
          <span className="text-[0.8rem] text-ink3">{formatarTamanho(tamanho)}</span>
        )}
      </a>
    </li>
  );
}

const ROTULOS_EVENTO: Record<string, string> = {
  'nota.lancada': 'Nota lançada',
  'nota.completada': 'Completada com o XML',
  'nota.arquivada': 'Arquivada',
  'nota.fotos-adicionadas': 'Fotos adicionadas',
  'nota.vendida': 'Baixa para venda',
  'nota.reaberta': 'Reaberta',
  'nota.localizada-no-cd': 'Localizada no CD',
  'nota.excluida': 'Enviada para a lixeira',
  'nota.restaurada': 'Restaurada da lixeira',
  'nota.arquivo-excluido': 'Arquivo enviado para a lixeira',
  'nota.arquivo-restaurado': 'Arquivo restaurado da lixeira',
  'nota.transferencia-excluida': 'Transferência enviada para a lixeira',
  'nota.transferencia-restaurada': 'Transferência restaurada da lixeira',
  'nota.campos-alterados': 'Campos personalizados alterados',
};

export function Eventos({
  eventos,
  resumido,
}: {
  eventos: DetalheDaNota['eventos'];
  /** No resumo, sem eventos fica só uma linha (na aba Histórico, o bloco de vazio). */
  resumido?: boolean;
}) {
  if (!eventos.length) {
    return resumido ? (
      <p className="text-[0.84rem] text-ink3">Nenhum evento registrado ainda.</p>
    ) : (
      <EstadoVazio tamanho="bloco" icone={History} titulo="Nenhum evento">
        O lançamento, os e-mails e as outras ações desta nota aparecem aqui.
      </EstadoVazio>
    );
  }
  return (
    <ol className="flex flex-col gap-3.5">
      {eventos.map((e, i) => {
        const Icone =
          e.acao === 'nota.lancada' ? ScanBarcode : e.acao === 'nota.arquivada' ? Mail : FileSearch;
        return (
          <li key={i} className="flex gap-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line text-ink3">
              <Icone aria-hidden className="size-3.5" />
            </span>
            <div>
              <p className="text-[0.9rem] font-semibold">{ROTULOS_EVENTO[e.acao] ?? e.acao}</p>
              <p className="text-[0.8rem] text-ink3">
                {dataCurta(e.quando)} · {formatarHora(e.quando)} · {e.por}
                {e.detalhe && ` · ${e.detalhe}`}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Nota que não existe (endereço errado ou link antigo; rodada 7, "Página não encontrada") ou que
 * não pôde ser carregada. Outros erros mostram a mensagem da API.
 */
export function NotaNaoEncontrada({ erro, acoes }: { erro?: Error | null; acoes?: ReactNode }) {
  const naoExiste = !erro || (erro instanceof ErroApi && erro.status === 404);
  return naoExiste ? (
    <EstadoVazio tamanho="bloco" icone={FileQuestion} titulo="Nota não encontrada" acoes={acoes}>
      O endereço não corresponde a nenhuma nota. Pode ser um erro de digitação no número ou um link
      antigo.
    </EstadoVazio>
  ) : (
    <EstadoVazio
      tamanho="bloco"
      icone={FileQuestion}
      titulo="Não foi possível abrir a nota"
      acoes={acoes}
    >
      {erro.message}
    </EstadoVazio>
  );
}

/**
 * Esqueleto do detalhe da nota (design.md §13, "Carregando"): no computador, o cabeçalho, as abas
 * e o quadro de dados (rodada 3a, tela 3); no celular, os cartões (rodada 7).
 */
export function CarregandoDetalheNota({ celular }: { celular?: boolean }) {
  const fotos = (
    <div className="flex gap-2">
      {[0, 1, 2].map((i) => (
        <Esqueleto key={i} className="h-22 w-30 rounded-[8px]" />
      ))}
    </div>
  );
  const eventos = [0, 1].map((i) => (
    <div key={i} className="flex items-center gap-3">
      <Esqueleto className="size-7 shrink-0 rounded-full" />
      <div className="flex flex-1 flex-col gap-1.5">
        <Esqueleto className="w-2/5" />
        <Esqueleto className="h-2.25 w-3/5" />
      </div>
    </div>
  ));

  if (celular) {
    const cartao =
      'flex flex-col gap-3 rounded-[16px] border-(length:--border_w) border-line bg-surface p-3.5';
    return (
      <Carregando rotulo="Carregando a nota…">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 px-0.5 pt-0.5">
            <div className="flex gap-2">
              <Esqueleto className="h-5.5 w-20 rounded-full" />
              <Esqueleto className="h-5.5 w-24 rounded-full" />
            </div>
            <Esqueleto className="h-5 w-3/4" />
            <Esqueleto className="h-2.5 w-1/2" />
          </div>
          <div className={cn(cartao, 'grid grid-cols-2 gap-x-3 gap-y-3')}>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex flex-col gap-1.5">
                <Esqueleto className="h-2.25 w-1/2" />
                <Esqueleto className="w-3/4" />
              </div>
            ))}
          </div>
          <div className={cartao}>
            <Esqueleto className="h-3.5 w-1/4" />
            {fotos}
          </div>
          <div className={cartao}>
            <Esqueleto className="h-3.5 w-1/3" />
            {eventos}
          </div>
        </div>
      </Carregando>
    );
  }

  return (
    <Carregando rotulo="Carregando a nota…" className="px-6 pt-5 pb-4">
      <div className="flex items-center gap-2.5">
        <Esqueleto className="h-7 w-28 rounded-s" />
        <Esqueleto className="h-5.5 w-20 rounded-full" />
        <Esqueleto className="h-5.5 w-24 rounded-full" />
      </div>
      <Esqueleto className="mt-4 h-6 w-3/5" />
      <Esqueleto className="mt-2 h-2.5 w-4/5" />
      <div className="mt-5 flex gap-5 border-b border-line pb-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <Esqueleto key={i} className="w-16" />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 overflow-hidden rounded-l border-(length:--border_w) border-line">
        {Array.from({ length: 9 }, (_, i) => (
          <div
            key={i}
            className="flex flex-col gap-1.5 border-r border-b border-line px-3.5 py-2.5 nth-[3n]:border-r-0 nth-[n+7]:border-b-0"
          >
            <Esqueleto className="h-2.25 w-1/2" />
            <Esqueleto className="w-3/4" />
          </div>
        ))}
      </div>
      <Esqueleto className="mt-5 mb-2 h-2.5 w-16" />
      {fotos}
      <Esqueleto className="mt-5 mb-3 h-2.5 w-28" />
      <div className="flex flex-col gap-3.5">{eventos}</div>
    </Carregando>
  );
}

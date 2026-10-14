import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, ImagePlus } from 'lucide-react';
import { useRef, useState } from 'react';
import { linhasDoCarimbo } from '@/shared/arquivos';
import { formatarNumeroNota } from '@/shared/formatacao';
import { Button } from '@/client/components/ui/button';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import {
  apagarArquivo,
  enviarArquivo,
  useConfigLancamento,
} from '@/client/features/lancamento/usar-lancamento';
import { api, lerResposta } from '@/client/lib/api';
import { prepararFoto } from '@/client/lib/imagem';
import { useToque } from '@/client/lib/usar-tela';
import type { DetalheDaNota } from './usar-notas';

/**
 * Fotos tiradas depois do lançamento (decisão do usuário, 13/10/2026), na aba Anexos: a foto é
 * carimbada e comprimida no navegador como no lançamento, enviada e ligada à nota (fica no
 * histórico). No celular e no tablet, "Tirar foto" abre a câmera. Só para quem lança.
 */
export function AdicionarFotos({ nota }: { nota: DetalheDaNota }) {
  const { data: usuario } = useSessao();
  const config = useConfigLancamento();
  const toque = useToque();
  const queryClient = useQueryClient();
  const camera = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const [progresso, setProgresso] = useState<string | null>(null);

  const adicionar = useMutation({
    mutationFn: async (escolhidas: File[]) => {
      // A foto pode ser escolhida antes de as configurações chegarem.
      const { fotos } = config.data ?? (await config.refetch()).data!;
      const enviadas: number[] = [];
      try {
        for (const [i, arquivo] of escolhidas.entries()) {
          setProgresso(`Enviando ${i + 1} de ${escolhidas.length}…`);
          const linhas = linhasDoCarimbo(fotos.carimbo, {
            momento: new Date(arquivo.lastModified || Date.now()),
            nota: `${nota.documento === 'nf-venda' ? 'NF' : 'NFD'} ${formatarNumeroNota(nota.numero)}`,
            usuario: usuario?.nome || usuario?.email || '',
            fornecedor: nota.fornecedor.razaoSocial,
            filial: nota.fornecedor.filial?.nome ?? null,
          });
          const foto = await prepararFoto(arquivo, linhas, fotos.tamanhoKb);
          const nome = `${arquivo.name.replace(/\.[^.]+$/, '') || 'foto'}.jpg`;
          const enviada = await enviarArquivo(
            new File([foto], nome, { type: 'image/jpeg' }),
            'foto',
          );
          enviadas.push(enviada.id);
        }
        return await lerResposta(
          await api.notas[':id'].fotos.$post({
            param: { id: String(nota.id) },
            json: { fotos: enviadas },
          }),
        );
      } catch (erro) {
        // O que já subiu e não entrou na nota sai do servidor.
        enviadas.forEach(apagarArquivo);
        throw erro;
      } finally {
        setProgresso(null);
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notas'] }),
  });

  const podeLancar = usuario?.permissoes.some((p) => p === 'lancarNfd' || p === 'lancamentoManual');
  if (!podeLancar) return null;

  const escolher = (lista: FileList | null) => {
    const escolhidas = Array.from(lista ?? []);
    if (escolhidas.length) adicionar.mutate(escolhidas);
  };
  const ocupado = adicionar.isPending || !config.data;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {toque && (
          <Button
            variant="secondary"
            size="sm"
            disabled={ocupado}
            onClick={() => camera.current?.click()}
          >
            <Camera aria-hidden />
            Tirar foto
          </Button>
        )}
        <Button
          variant="secondary"
          size="sm"
          disabled={ocupado}
          onClick={() => galeria.current?.click()}
        >
          <ImagePlus aria-hidden />
          {toque ? 'Da galeria' : 'Adicionar fotos'}
        </Button>
        {progresso && (
          <span role="status" className="text-[0.84rem] text-ink2">
            {progresso}
          </span>
        )}
        {adicionar.isSuccess && !adicionar.isPending && (
          <span role="status" className="text-[0.84rem] font-medium text-ok">
            {adicionar.data.adicionadas === 1
              ? 'Foto adicionada.'
              : `${adicionar.data.adicionadas} fotos adicionadas.`}
          </span>
        )}
      </div>
      {adicionar.error && (
        <p role="alert" className="text-[0.84rem] font-medium text-err">
          {adicionar.error.message}
        </p>
      )}
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        aria-label="Tirar foto com a câmera"
        onChange={(e) => {
          escolher(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={galeria}
        type="file"
        accept="image/*"
        multiple
        hidden
        aria-label="Escolher fotos"
        onChange={(e) => {
          escolher(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}

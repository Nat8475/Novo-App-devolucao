import { Check, TriangleAlert, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useState } from 'react';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { rotuloNota } from './rotulo-nota';
import { useCompletarComXml, useXmlEncontrado, type DetalheDaNota } from './usar-notas';

/**
 * "Completar com o XML" (requisitos §7.1; rodada 3a, tela 6): o XML da nota lançada à mão
 * apareceu; o usuário confere as diferenças e escolhe o que atualizar.
 */
export function DialogoCompletarXml({
  nota,
  aoFechar,
}: {
  nota: DetalheDaNota;
  aoFechar: () => void;
}) {
  const busca = useXmlEncontrado(nota.id, true);
  const completar = useCompletarComXml(nota.id);
  const [desmarcados, setDesmarcados] = useState<Set<string>>(new Set());
  const dados = busca.data;
  const diferencas = dados?.situacao === 'encontrado' ? dados.diferencas : [];
  const escolhidos = diferencas.map((d) => d.campo).filter((c) => !desmarcados.has(c));

  async function confirmar(campos: string[]) {
    await completar.mutateAsync(campos);
    aoFechar();
  }

  const titulo = `Completar ${nota.documento === 'nf-venda' ? 'NF' : 'NFD'} ${rotuloNota(nota).replace(/^NF /, '')} com o XML`;

  return (
    <Dialog.Root open onOpenChange={(aberto) => !aberto && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(860px,calc(100vw-32px))] -translate-1/2 rounded-l bg-surface p-6 shadow-[0_24px_60px_-20px_rgba(var(--shadow),0.5)] [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line">
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="t-h3 text-title">{titulo}</Dialog.Title>
            <Dialog.Close
              aria-label="Fechar"
              className="grid size-ctl-s place-items-center rounded-m text-ink2 hover:bg-surface2"
            >
              <X aria-hidden className="size-4.5" />
            </Dialog.Close>
          </div>

          {busca.isPending && (
            <Dialog.Description className="mt-3 text-ink2">
              Buscando o XML da nota…
            </Dialog.Description>
          )}
          {busca.error && (
            <Aviso tom="alerta" className="mt-4">
              {busca.error.message}
            </Aviso>
          )}
          {dados && dados.situacao !== 'encontrado' && (
            <>
              <Dialog.Description className="mt-3 text-ink2">{dados.mensagem}</Dialog.Description>
              <div className="mt-5 flex justify-end gap-2.5">
                <Button variant="ghost" onClick={aoFechar}>
                  Fechar
                </Button>
                {dados.situacao === 'processando' && (
                  <Button onClick={() => void busca.refetch()}>Tentar de novo</Button>
                )}
              </div>
            </>
          )}

          {dados?.situacao === 'encontrado' && (
            <>
              <Dialog.Description className="mt-3 text-[0.92rem] text-ink2">
                O XML desta nota foi encontrado. Confira as diferenças com o que foi digitado e
                escolha o que atualizar.
              </Dialog.Description>
              {dados.fornecedorDiferente && (
                <Aviso tom="alerta" className="mt-3">
                  O fornecedor no XML é outro: <b>{dados.fornecedorDiferente}</b>. Confira a nota; o
                  fornecedor não é trocado por aqui.
                </Aviso>
              )}
              <table className="mt-4 w-full border-collapse text-[0.9rem]">
                <thead>
                  <tr className="border-b border-line">
                    <th className="w-10" />
                    <th className="t-label py-2 text-left">Campo</th>
                    <th className="t-label py-2 text-left">Digitado</th>
                    <th className="t-label py-2 text-left">No XML</th>
                  </tr>
                </thead>
                <tbody>
                  {diferencas.map((d) => {
                    const marcado = !desmarcados.has(d.campo);
                    return (
                      <tr key={d.campo} className="border-b border-line2">
                        <td className="py-2.5 pl-2.5">
                          <input
                            type="checkbox"
                            aria-label={`Atualizar ${d.rotulo.toLowerCase()}`}
                            checked={marcado}
                            onChange={() =>
                              setDesmarcados((atual) => {
                                const novo = new Set(atual);
                                if (!novo.delete(d.campo)) novo.add(d.campo);
                                return novo;
                              })
                            }
                            className="size-4.5 accent-(--primary)"
                          />
                        </td>
                        <td className="py-2.5">{d.rotulo}</td>
                        <td className={marcado ? 'py-2.5 text-ink3 line-through' : 'py-2.5'}>
                          {d.digitado}
                        </td>
                        <td className={marcado ? 'py-2.5 font-semibold' : 'py-2.5 text-ink3'}>
                          {d.noXml}
                        </td>
                      </tr>
                    );
                  })}
                  {dados.iguais.length > 0 && (
                    <tr className="border-b border-line2 text-ink3">
                      <td className="py-2.5 pl-2.5">
                        <Check aria-hidden className="size-4" />
                      </td>
                      <td className="py-2.5">{dados.iguais.join(', ')}</td>
                      <td className="py-2.5" colSpan={2}>
                        iguais
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {completar.error && (
                <p role="alert" className="mt-3 flex gap-1.5 text-[0.84rem] font-medium text-err">
                  <TriangleAlert aria-hidden className="mt-0.5 size-4" />
                  {completar.error.message}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2.5">
                <Button
                  variant="ghost"
                  disabled={completar.isPending}
                  onClick={() => void confirmar([])}
                >
                  Manter o digitado
                </Button>
                <Button
                  disabled={completar.isPending || (!escolhidos.length && diferencas.length > 0)}
                  onClick={() => void confirmar(escolhidos)}
                >
                  {diferencas.length
                    ? `Atualizar ${escolhidos.length} ${escolhidos.length === 1 ? 'campo' : 'campos'}`
                    : 'Confirmar'}
                </Button>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

import { Dialog } from 'radix-ui';
import { Button } from '@/client/components/ui/button';
import { useToque } from '@/client/lib/usar-tela';
import { usePedidoInstalacao } from './instalacao';

/**
 * Aviso de instalar (rodada 4, "Aplicativo instalado", A): no celular, no coletor e no tablet,
 * quando o navegador oferece a instalação. "Agora não" adia por 30 dias.
 */
export function AvisoInstalar() {
  const toque = useToque();
  const { disponivel, instalar, adiar } = usePedidoInstalacao();
  return (
    <Dialog.Root open={toque && disponivel} onOpenChange={(aberto) => !aberto && adiar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[rgba(10,14,38,0.45)]" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-120 rounded-t-[18px] bg-surface px-4 pt-2.5 pb-5">
          <span aria-hidden className="mx-auto mb-4 block h-1 w-10 rounded-full bg-line" />
          <div className="flex items-start gap-3.5">
            <img
              src="/icones/icone-192.png"
              alt=""
              width={56}
              height={56}
              className="size-14 shrink-0 rounded-[14px] border border-line"
            />
            <div>
              <Dialog.Title className="font-bold text-ink">Instalar o RMS Transben</Dialog.Title>
              <Dialog.Description className="mt-0.5 text-[0.875rem] leading-snug text-ink2">
                Abre em tela cheia, com ícone na tela inicial. Sem loja de aplicativos.
              </Dialog.Description>
            </div>
          </div>
          <Button className="mt-4 h-13 w-full text-[1rem]" onClick={() => void instalar()}>
            Instalar
          </Button>
          <Button variant="ghost" className="mt-2 h-11 w-full" onClick={adiar}>
            Agora não
          </Button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

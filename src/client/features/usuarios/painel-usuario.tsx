import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { novoUsuarioSchema } from '@/shared/usuarios';
import { Avatar } from '@/client/components/avatar';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Campo, Entrada, Selecao } from '@/client/components/ui/campo';
import { Interruptor } from '@/client/components/ui/interruptor';
import { PainelLateral } from '@/client/components/ui/painel-lateral';
import { ReapresentarTour } from '@/client/features/ajuda/reapresentar-tour';
import {
  useAlterarUsuario,
  useCriarUsuario,
  type CargoDaLista,
  type UsuarioDaLista,
} from './usar-usuarios';

type Props = {
  /** `null` = novo usuário. */
  usuario: UsuarioDaLista | null;
  cargos: CargoDaLista[];
  aberto: boolean;
  aoFechar: () => void;
};

/** Painel lateral de cadastro e edição de usuário (rodada 3c, "Novo usuário"). */
export function PainelUsuario(props: Props) {
  return props.usuario ? (
    <EditarUsuario {...props} usuario={props.usuario} />
  ) : (
    <NovoUsuarioPainel {...props} />
  );
}

function NovoUsuarioPainel({ cargos, aberto, aoFechar }: Props) {
  const criar = useCriarUsuario();
  const form = useForm<
    z.input<typeof novoUsuarioSchema>,
    unknown,
    z.output<typeof novoUsuarioSchema>
  >({
    resolver: zodResolver(novoUsuarioSchema),
    defaultValues: { email: '', cargoId: undefined },
  });
  const { errors } = form.formState;
  /** Cadastrado, mas o e-mail de acesso liberado não saiu: o painel fica aberto avisando. */
  const [semEmail, setSemEmail] = useState<string | null>(null);
  const fechar = () => {
    setSemEmail(null);
    aoFechar();
  };

  const enviar = form.handleSubmit((dados) => {
    setSemEmail(null);
    criar.mutate(dados, {
      onSuccess: (resposta) => {
        form.reset();
        if (resposta.emailEnviado) fechar();
        else setSemEmail(dados.email);
      },
    });
  });

  return (
    <PainelLateral
      aberto={aberto}
      aoFechar={fechar}
      titulo="Novo usuário"
      rodape={
        <>
          <Button type="submit" form="form-novo-usuario" disabled={criar.isPending}>
            {criar.isPending ? 'Cadastrando…' : 'Cadastrar'}
          </Button>
          <Button variant="ghost" onClick={fechar}>
            Cancelar
          </Button>
        </>
      }
    >
      <form id="form-novo-usuario" onSubmit={enviar} noValidate className="flex flex-col gap-5">
        <Campo
          id="email"
          rotulo="E-mail da conta Google"
          erro={errors.email?.message}
          dica="Pode ser conta da empresa ou Gmail pessoal. Só entra quem estiver cadastrado aqui."
        >
          <Entrada
            id="email"
            type="email"
            autoComplete="off"
            autoFocus
            aria-invalid={Boolean(errors.email)}
            {...form.register('email')}
          />
        </Campo>
        <Campo id="cargo" rotulo="Cargo" erro={errors.cargoId?.message}>
          <Selecao
            id="cargo"
            defaultValue=""
            aria-invalid={Boolean(errors.cargoId)}
            {...form.register('cargoId', { valueAsNumber: true })}
          >
            <option value="" disabled>
              Escolha o cargo
            </option>
            {cargos.map((cargo) => (
              <option key={cargo.id} value={cargo.id}>
                {cargo.nome}
              </option>
            ))}
          </Selecao>
        </Campo>
        <Aviso>
          Nome e foto vêm do Google no primeiro acesso. A pessoa recebe um e-mail avisando que já
          pode entrar.
        </Aviso>
        {semEmail && (
          <Aviso tom="alerta">
            {semEmail} foi cadastrado, mas o e-mail avisando que já pode entrar não saiu. Avise a
            pessoa por outro meio; o motivo está em Painel Admin › Histórico de e-mails.
          </Aviso>
        )}
        {criar.error && (
          <p role="alert" className="text-[0.9rem] font-medium text-err">
            {criar.error.message}
          </p>
        )}
      </form>
    </PainelLateral>
  );
}

function EditarUsuario({ usuario, cargos, aberto, aoFechar }: Props & { usuario: UsuarioDaLista }) {
  const alterar = useAlterarUsuario();
  const [cargoId, setCargoId] = useState(usuario.cargo.id);
  const [ativo, setAtivo] = useState(usuario.ativo);
  const desativando = usuario.ativo && !ativo;
  const mudou = cargoId !== usuario.cargo.id || ativo !== usuario.ativo;

  function salvar() {
    alterar.mutate(
      {
        id: usuario.id,
        ...(cargoId !== usuario.cargo.id ? { cargoId } : {}),
        ...(ativo !== usuario.ativo ? { ativo } : {}),
      },
      { onSuccess: aoFechar },
    );
  }

  return (
    <PainelLateral
      aberto={aberto}
      aoFechar={aoFechar}
      titulo="Editar usuário"
      rodape={
        <>
          <Button onClick={salvar} disabled={!mudou || alterar.isPending}>
            {alterar.isPending ? 'Salvando…' : 'Salvar'}
          </Button>
          <Button variant="ghost" onClick={aoFechar}>
            Cancelar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3 rounded-l border-(length:--border_w) border-line bg-surface2 px-4 py-3">
          <Avatar
            nome={usuario.nome || usuario.email}
            fotoUrl={usuario.fotoUrl}
            className="size-9.5"
          />
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">
              {usuario.nome || 'Aguardando o primeiro acesso'}
            </p>
            <p className="truncate text-[0.84rem] text-ink3">{usuario.email}</p>
          </div>
        </div>

        <Campo id="cargo" rotulo="Cargo">
          <Selecao id="cargo" value={cargoId} onChange={(e) => setCargoId(Number(e.target.value))}>
            {cargos.map((cargo) => (
              <option key={cargo.id} value={cargo.id}>
                {cargo.nome}
              </option>
            ))}
          </Selecao>
        </Campo>

        <ReapresentarTour usuarioId={usuario.id} />

        <div className="flex items-center justify-between gap-4">
          <div>
            <p id="rotulo-ativo" className="text-[0.9rem] font-semibold text-ink">
              Acesso ativo
            </p>
            <p className="text-[0.8rem] text-ink3">Desativado, não consegue entrar no sistema.</p>
          </div>
          <Interruptor aria-labelledby="rotulo-ativo" checked={ativo} onCheckedChange={setAtivo} />
        </div>

        {desativando && (
          <Aviso tom="alerta">
            Ao salvar, as sessões abertas deste usuário são encerradas na hora, e a foto e a
            assinatura dele são apagadas. Nome e e-mail continuam na auditoria.
          </Aviso>
        )}

        {alterar.error && (
          <p role="alert" className="text-[0.9rem] font-medium text-err">
            {alterar.error.message}
          </p>
        )}
      </div>
    </PainelLateral>
  );
}

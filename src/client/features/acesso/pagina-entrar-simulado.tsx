import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/client/components/ui/button';
import { api } from '@/client/lib/api';
import { LayoutAcesso } from './layout-acesso';
import { CHAVE_SESSAO } from './usar-sessao';

const classeCampo =
  'h-ctl w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 text-ink focus-visible:border-focus';

/**
 * Substitui a tela do Google enquanto o login real não está configurado.
 * Passa pelas mesmas regras do login com Google (cadastro, ativo, auditoria).
 */
export function PaginaEntrarSimulado() {
  const [parametros] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [nome, setNome] = useState('');
  const [chave, setChave] = useState('');
  const { data: config } = useQuery({
    queryKey: ['auth-config'],
    queryFn: async () => (await api.auth.config.$get()).json(),
  });
  const pedirChave = config?.pedirChaveSimulado === true;

  const entrar = useMutation({
    mutationFn: async () => {
      const resposta = await api.auth.simulado.$post({
        json: {
          email,
          nome,
          manterConectado: parametros.get('manter') === '1',
          ...(pedirChave ? { chave } : {}),
        },
      });
      const dados = await resposta.json();
      if ('erro' in dados) throw new Error(dados.erro);
      return dados.destino;
    },
    onSuccess: async (destino) => {
      await queryClient.invalidateQueries({ queryKey: CHAVE_SESSAO });
      navigate(destino, { replace: true });
    },
  });

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    entrar.mutate();
  }

  return (
    <LayoutAcesso>
      <form onSubmit={enviar} className="flex flex-col gap-5" noValidate>
        <div>
          <p className="t-label">Login simulado</p>
          <h1 className="t-h2 mt-1 text-[2.2rem] text-title">Escolha a conta</h1>
          <p className="mt-2 text-ink2">
            Faz o papel da tela do Google. Valem as mesmas regras: só entra e-mail cadastrado e
            ativo.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-[0.84rem] font-semibold text-ink2">
            E-mail
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            autoFocus
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={classeCampo}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="nome" className="text-[0.84rem] font-semibold text-ink2">
            Nome (opcional)
          </label>
          <input
            id="nome"
            autoComplete="name"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className={classeCampo}
          />
        </div>

        {pedirChave && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="chave" className="text-[0.84rem] font-semibold text-ink2">
              Chave do ambiente de testes
            </label>
            <input
              id="chave"
              type="password"
              autoComplete="current-password"
              required
              value={chave}
              onChange={(e) => setChave(e.target.value)}
              className={classeCampo}
            />
          </div>
        )}

        {entrar.error && (
          <p role="alert" className="text-[0.9rem] font-medium text-err">
            {entrar.error.message}
          </p>
        )}

        <Button type="submit" disabled={entrar.isPending} className="h-12">
          {entrar.isPending ? 'Entrando…' : 'Entrar'}
        </Button>
        <Link to="/entrar" className="text-center text-[0.9rem] text-ink2">
          Voltar
        </Link>
      </form>
    </LayoutAcesso>
  );
}

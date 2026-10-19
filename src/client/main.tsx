import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import './styles/global.css';

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { prepararAplicativo } from './app/aplicativo/instalacao';
import { router } from './app/rotas';
import { CHAVE_SESSAO } from './features/acesso/usar-sessao';
import { CoresDosStatus } from './features/status/cores-dos-status';
import { ErroApi } from './lib/api';

// Sessão que terminou no meio do uso (401): volta para o login.
function aoErrar(erro: Error) {
  if (erro instanceof ErroApi && erro.status === 401) queryClient.setQueryData(CHAVE_SESSAO, null);
}

const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: aoErrar }),
  mutationCache: new MutationCache({ onError: aoErrar }),
});

prepararAplicativo();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <CoresDosStatus />
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);

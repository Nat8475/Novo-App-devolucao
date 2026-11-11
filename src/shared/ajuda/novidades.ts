/**
 * "O que há de novo" na ajuda (requisitos §19.7). Os desenvolvedores acrescentam um item no topo
 * a cada entrega, na linguagem de quem usa o sistema (glossário e tom de design.md §16).
 * O que a pessoa já viu é contado por item (`preferencias.novidadesVistas`): como a lista só
 * cresce no topo, as últimas N são as vistas. Por isso, não tire nem reordene itens antigos.
 */

import type { Preferencias } from '../preferencias';

export type Novidade = {
  data: string;
  titulo: string;
  texto: string;
};

/** Da mais recente para a mais antiga. */
export const NOVIDADES: Novidade[] = [
  {
    data: '2026-11-10',
    titulo: 'Cargas grandes sem erro',
    texto:
      'Transferências com muitas notas, lançamentos com muitas fotos e a escolha de muitas notas para o e-mail agora funcionam sem o aviso "Erro inesperado". A busca também aceita textos longos, como a chave de acesso colada com espaços. Se duas pessoas mexem na mesma transferência ao mesmo tempo, o sistema avisa em vez de gravar duas vezes. Os avisos do sininho passam a se atualizar a cada 30 segundos.',
  },
  {
    data: '2026-10-22',
    titulo: 'Produtividade junto das metas',
    texto:
      'Em Painel Admin, a produtividade de cada pessoa agora fica no topo de "Produtividade e metas", logo antes das metas. O consumo dos serviços (Meu DANFE, e-mails, armazenamento e PDFs) já aparecia nos cartões de Integrações e fica só lá.',
  },
  {
    data: '2026-10-22',
    titulo: 'Telas sem vão vazio embaixo',
    texto:
      'Em algumas telas (como Cargos e permissões, no celular e no computador), a página inteira podia subir e deixar um espaço vazio embaixo do menu. Agora só o conteúdo rola e o menu fica sempre inteiro.',
  },
  {
    data: '2026-10-22',
    titulo: 'E-mail de NFD mais limpo',
    texto:
      'Em Painel Admin › Modelos e envio, o e-mail de NFD ganhou o visual "Simples": o mesmo padrão, com menos caixas e cores, os números na faixa azul e os anexos listados uma vez só, no fim. O visual "Cartões" continua disponível. Use "Ver prévia" para comparar.',
  },
  {
    data: '2026-10-21',
    titulo: 'Onde você está conectado',
    texto:
      'Em Meu perfil você vê os aparelhos em que está conectado e pode encerrar a sessão de um celular ou coletor perdido.',
  },
  {
    data: '2026-10-21',
    titulo: 'Cancelar envio agendado',
    texto:
      'Agendou um e-mail ou relatório por engano? Use "Cancelar envio" na aba E-mails da nota ou em Histórico de e-mails. Só quem agendou ou o administrador pode cancelar.',
  },
  {
    data: '2026-10-21',
    titulo: 'Sininho em dia',
    texto:
      'Os avisos chegam no sininho e na tela Avisos sem precisar recarregar a página, e o número de não lidos acompanha o que você abre.',
  },
  {
    data: '2026-10-21',
    titulo: 'Relatório por e-mail com resumo',
    texto:
      'O e-mail do relatório mostra o período e os números principais, com o PDF anexo. O PDF é gerado na hora do envio, com os dados daquele momento.',
  },
  {
    data: '2026-10-21',
    titulo: 'Metas no Modo TV',
    texto:
      'O painel Mês atual mostra a meta do tempo médio, e as metas que estão perto de serem cumpridas aparecem com "falta pouco".',
  },
  {
    data: '2026-10-20',
    titulo: 'Tabelas do seu jeito',
    texto:
      'Em Meu perfil › Preferências: escolha e ordene as colunas da lista de notas, quantas notas por página, linhas zebradas, cabeçalho e primeira coluna fixos.',
  },
  {
    data: '2026-10-20',
    titulo: 'Enviar relatório por e-mail',
    texto:
      'Na tela Relatórios, use "Enviar por e-mail" para mandar o PDF agora ou numa data e hora. Quem tem a permissão "Gerar e enviar relatórios" vê o botão.',
  },
  {
    data: '2026-10-20',
    titulo: 'Fale com o administrador pela ajuda',
    texto:
      'No painel de ajuda (F1), escreva para o administrador: a mensagem chega no sininho dele. Ali também ficam os atalhos de teclado.',
  },
  {
    data: '2026-10-20',
    titulo: 'Arraste para mudar a ordem',
    texto:
      'Os blocos do Dashboard (Editar painel) agora mudam de ordem arrastando. As setas continuam funcionando.',
  },
  {
    data: '2026-10-20',
    titulo: 'E-mail de boas-vindas para quem é cadastrado',
    texto:
      'Ao cadastrar um usuário, ele recebe um e-mail avisando que já pode entrar com a conta Google.',
  },
  {
    data: '2026-10-20',
    titulo: 'Avisos no sininho e por e-mail',
    texto:
      'Menções, NFDs novas, entregas confirmadas pela filial, prazos vencendo e e-mails com falha chegam no sininho. Em Meu perfil › Notificações, escolha o que quer receber também por e-mail.',
  },
  {
    data: '2026-10-20',
    titulo: 'Sistema do seu jeito',
    texto:
      'Em Meu perfil › Preferências: tema claro ou escuro, tamanho da letra, menu, tela inicial e atalhos de teclado. Aperte ? para ver os atalhos.',
  },
  {
    data: '2026-10-20',
    titulo: 'Dashboard e relatórios em PDF',
    texto:
      'O Dashboard mostra a situação das notas e a análise do período. Os relatórios saem em PDF e podem chegar por e-mail, no dia e horário marcados.',
  },
  {
    data: '2026-10-20',
    titulo: 'Exportar a lista de notas',
    texto:
      'Na lista de notas, use "Exportar" para levar as notas filtradas para o Excel, CSV ou PDF, escolhendo os campos.',
  },
  {
    data: '2026-10-19',
    titulo: 'Aviso geral e manutenção',
    texto:
      'Quando houver uma manutenção programada, o sistema avisa uma hora antes numa faixa no topo da tela.',
  },
];

type Vistas = Pick<Preferencias, 'novidadesVistas' | 'novidadesVistasEm'>;

/**
 * Quantas novidades a pessoa ainda não viu: as primeiras da lista (marca "Novo"; com alguma, o
 * botão de ajuda ganha a bolinha). Sem a contagem, converte a preferência antiga: contam como
 * vistas as novidades com data até `novidadesVistasEm`.
 */
export function novidadesNaoVistas(
  { novidadesVistas, novidadesVistasEm }: Vistas,
  novidades: readonly Novidade[] = NOVIDADES,
) {
  const vistas =
    novidadesVistas ??
    (novidadesVistasEm === null ? 0 : novidades.filter((n) => n.data <= novidadesVistasEm).length);
  return Math.max(0, novidades.length - vistas);
}

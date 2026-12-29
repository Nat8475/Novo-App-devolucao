// Gera o SQL com dados fictícios para apresentar o sistema no ambiente de testes
// (docs/deploy.md, "Dados de demonstração"). Só escreve o SQL; quem grava é o wrangler:
//
//   node scripts/dados-demonstracao.mjs > demonstracao.sql
//   npx wrangler d1 execute DB --remote --env testes --file demonstracao.sql
//
// Todos os ids começam em 1001: não mexe no que já existe e, se rodar duas vezes, o banco recusa
// a segunda (id repetido) em vez de duplicar. As datas são contadas a partir de hoje.
import {
  calcularConferencia,
  digitoVerificadorGs1,
  fraseDivergencia,
} from '../src/shared/conferencia.ts';
import { calcularDigitoChave } from '../src/shared/nfe/chave-acesso.ts';

const AGORA = Date.now();
const DIA = 86_400_000;
const HORA = 3_600_000;
const PRIMEIRO_ID = 1001;
const DIAS_DE_HISTORICO = 240;

// ---- Sorteio com semente fixa: a mesma data gera sempre os mesmos dados ----
let semente = 20261;
function sorteio() {
  semente = (semente + 0x6d2b79f5) | 0;
  let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
}
const entre = (min, max) => min + Math.floor(sorteio() * (max - min + 1));
const chance = (p) => sorteio() < p;
const escolher = (lista) => lista[entre(0, lista.length - 1)];
const digitos = (n) => Array.from({ length: n }, () => entre(0, 9)).join('');

// ---- SQL ----
const comandos = [];
const contadores = new Map();
function valorSql(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (v?.sql) return v.sql;
  return `'${(typeof v === 'string' ? v : JSON.stringify(v)).replaceAll("'", "''")}'`;
}
function gravar(tabela, linha) {
  comandos.push(
    `INSERT INTO ${tabela} (${Object.keys(linha).join(', ')}) VALUES (${Object.values(linha).map(valorSql).join(', ')});`,
  );
}
/** Insere com o próximo id da faixa da demonstração e devolve o id. */
function inserir(tabela, linha) {
  const id = contadores.get(tabela) ?? PRIMEIRO_ID;
  contadores.set(tabela, id + 1);
  gravar(tabela, { id, ...linha });
  return id;
}

// ---- Datas (Brasília, UTC−3) ----
const diaIso = (ms) => new Date(ms - 3 * HORA).toISOString().slice(0, 10);
const meioDia = (dia) => Date.parse(`${dia}T12:00:00Z`);
const noHorario = (ms, hora) =>
  Date.parse(`${diaIso(ms)}T00:00:00-03:00`) + hora * HORA + entre(0, 59) * 60_000;
const diaCurto = (dia) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
const util = (ms) => {
  let dia = ms;
  while ([0, 6].includes(new Date(dia - 3 * HORA).getUTCDay())) dia += DIA;
  return dia;
};
const HOJE = diaIso(AGORA);

// ---- Documentos ----
function cnpj(raiz, ordem = '0001') {
  const digito = (base) => {
    let peso = base.length - 7;
    let soma = 0;
    for (const n of base) {
      soma += Number(n) * peso;
      peso = peso === 2 ? 9 : peso - 1;
    }
    return soma % 11 < 2 ? 0 : 11 - (soma % 11);
  };
  const base = raiz + ordem;
  const primeiro = digito(base);
  return `${base}${primeiro}${digito(base + primeiro)}`;
}
const CODIGO_UF = { SC: '42', PR: '41', SP: '35', RS: '43', MG: '31' };
function chaveAcesso(uf, ms, emitente, serie, numero) {
  const base = [
    CODIGO_UF[uf],
    diaIso(ms).slice(2, 4) + diaIso(ms).slice(5, 7),
    emitente,
    '55',
    String(serie).padStart(3, '0'),
    String(numero).padStart(9, '0'),
    '1',
    digitos(8),
  ].join('');
  return base + calcularDigitoChave(base);
}

// ---- Pessoas ----
const PERMISSOES_OPERACAO = [
  'lancarNfd',
  'lancamentoManual',
  'gerenciarTransferencias',
  'registrarEntrega',
  'conferencia',
  'baixaVenda',
  'reabertura',
  'lixeira',
  'gerenciarRelatorios',
  'consultar',
  'exportar',
  'publicarVisoes',
  'cadastrarFornecedores',
  'catalogoProdutos',
  'cadastrarFiliais',
];
// O visitante usa o sistema, mas não vê usuários, auditoria, integrações nem o Painel Admin.
const cargoVisitante = inserir('cargos', {
  nome: 'Visitante da demonstração',
  permissoes: PERMISSOES_OPERACAO,
});
const cargoAnalista = inserir('cargos', {
  nome: 'Analista de retorno',
  permissoes: PERMISSOES_OPERACAO,
});
const cargoConferente = inserir('cargos', {
  nome: 'Conferente de retorno',
  permissoes: ['conferencia', 'registrarEntrega', 'consultar'],
});
const usuario = (nome, email, cargo) => ({
  nome,
  email,
  id: inserir('usuarios', { email, nome, cargo_id: cargo, criado_em: AGORA - 300 * DIA }),
});
// O e-mail tem de ser o EMAIL_VISITANTE de src/worker/auth/modo.ts.
const visitante = usuario('Visitante', 'visitante@demonstracao.example', cargoVisitante);
const equipe = [
  usuario('Marina Cardoso', 'marina.cardoso@demonstracao.example', cargoAnalista),
  usuario('Diego Prado', 'diego.prado@demonstracao.example', cargoAnalista),
  usuario('Renata Voss', 'renata.voss@demonstracao.example', cargoAnalista),
];
const conferentes = [
  usuario('Jonas Klein', 'jonas.klein@demonstracao.example', cargoConferente),
  usuario('Paulo Teles', 'paulo.teles@demonstracao.example', cargoConferente),
];

function auditar(quem, quando, acao, entidade, entidadeId, depois, antes = null) {
  gravar('auditoria', {
    ocorrido_em: quando,
    usuario_id: quem?.id ?? null,
    usuario_email: quem?.email ?? null,
    usuario_nome: quem?.nome ?? null,
    acao,
    entidade,
    entidade_id: String(entidadeId),
    antes,
    depois,
  });
}

// ---- Cadastros ----
const filiais = [
  ['D1', 'Matriz Barra Velha', 'Barra Velha', 'SC'],
  ['D2', 'Filial Itajaí', 'Itajaí', 'SC'],
  ['D3', 'Filial Curitiba', 'Curitiba', 'PR'],
  ['D4', 'Filial Guarulhos', 'Guarulhos', 'SP'],
  ['D5', 'Filial Caxias do Sul', 'Caxias do Sul', 'RS'],
].map(([codigo, nome, cidade, uf], i) => ({
  nome,
  id: inserir('filiais', {
    codigo,
    nome,
    cnpj: cnpj('90100200', String(i + 1).padStart(4, '0')),
    endereco: `Rodovia da Demonstração, ${100 * (i + 1)}`,
    cidade,
    uf,
    emails: [`filial.${codigo.toLowerCase()}@demonstracao.example`],
    // Só pode haver uma Matriz: se o banco já tem, esta entra como filial comum.
    matriz:
      i === 0 ? { sql: '(SELECT NOT EXISTS (SELECT 1 FROM filiais WHERE matriz = 1))' } : false,
  }),
}));
const comerciais = ['Carla Menezes', 'Rodrigo Althoff', 'Beatriz Nunes', 'Fábio Zanella'].map(
  (nome) =>
    inserir('comerciais', {
      nome,
      email: `${nome
        .normalize('NFD')
        .replace(/[^a-zA-Z ]/g, '')
        .toLowerCase()
        .replace(' ', '.')}@demonstracao.example`,
    }),
);

const PRODUTOS = {
  Utilidades: [
    'Jogo de Potes 5 Peças',
    'Garrafa Térmica 1L',
    'Escorredor de Louça Inox',
    'Conjunto de Facas 6 Peças',
    'Organizador Multiuso',
    'Lixeira com Pedal 12L',
  ],
  Têxtil: [
    'Toalha de Banho Felpuda',
    'Jogo de Cama Queen 4 Peças',
    'Edredom Casal Dupla Face',
    'Cortina Blackout 2,80m',
    'Tapete Sala 1,50x2,00',
    'Travesseiro Toque de Pluma',
  ],
  Vidros: [
    'Taça de Vinho 450ml',
    'Jarra de Vidro 1,5L',
    'Travessa Refratária Oval',
    'Copo Long Drink 350ml',
    'Boleira com Tampa',
    'Porta-Mantimentos Vidro',
  ],
  Eletro: [
    'Liquidificador 1000W',
    'Sanduicheira Antiaderente',
    'Ventilador de Mesa 40cm',
    'Ferro a Vapor',
    'Cafeteira Elétrica 30 Xícaras',
    'Batedeira 5 Velocidades',
  ],
  Brinquedos: [
    'Blocos de Montar 120 Peças',
    'Boneca Articulada',
    'Carrinho Fricção',
    'Quebra-Cabeça 500 Peças',
    'Jogo de Tabuleiro Família',
    'Pista de Corrida',
  ],
  Móveis: [
    'Cadeira Dobrável',
    'Mesa Lateral Redonda',
    'Prateleira Decorativa 80cm',
    'Banqueta Alta',
    'Sapateira 4 Portas',
    'Rack Compacto',
  ],
};
const VARIACOES = ['AZUL', 'PRETO', 'BRANCO', 'CINZA', 'VERDE', 'SORTIDO', 'BEGE'];
const fornecedores = [
  ['Plásticos Rio Claro Ltda', 'Utilidades', 'Joinville', 'SC', 1],
  ['Têxtil Vale Verde S.A.', 'Têxtil', 'Blumenau', 'SC', 1],
  ['Vidraria Serra Alta Ltda', 'Vidros', 'Caxias do Sul', 'RS', 4],
  ['Eletro Pinhais Indústria Ltda', 'Eletro', 'Pinhais', 'PR', 2],
  ['Brinquedos Arco da Serra Ltda', 'Brinquedos', 'São Bento do Sul', 'SC', 1],
  ['Móveis Campo Largo Ltda', 'Móveis', 'Campo Largo', 'PR', 2],
  ['Casa & Cor Utilidades Ltda', 'Utilidades', 'Guarulhos', 'SP', 3],
  ['Malhas Encosta do Sol Ltda', 'Têxtil', 'Brusque', 'SC', 1],
  ['Cristais Monte Belo Ltda', 'Vidros', 'Poços de Caldas', 'MG', 3],
  ['Eletrodomésticos Aurora S.A.', 'Eletro', 'Campinas', 'SP', 3],
  ['Estofados Planalto Ltda', 'Móveis', 'Lages', 'SC', 0],
  ['Lar Prático Importadora Ltda', 'Utilidades', 'Itajaí', 'SC', 1],
].map(([razaoSocial, linha, cidade, uf, filial], i) => {
  const documento = cnpj(String(90_300_100 + i * 1_117));
  const codigoHavan = String(90_001_000 + i);
  const apelido = razaoSocial
    .normalize('NFD')
    .replace(/[^a-zA-Z ]/g, '')
    .split(' ')[0]
    .toLowerCase();
  const dados = {
    razaoSocial,
    cnpj: documento,
    cidade,
    uf,
    codigoHavan,
    inscricaoEstadual: digitos(9),
    logradouro: 'Rua das Indústrias',
    numero: String(100 + i * 35),
    bairro: 'Distrito Industrial',
  };
  const id = inserir('fornecedores', {
    cnpj: documento,
    raiz_cnpj: documento.slice(0, 8),
    razao_social: razaoSocial,
    inscricao_estadual: dados.inscricaoEstadual,
    endereco: `${dados.logradouro}, ${dados.numero} · ${dados.bairro}`,
    cidade,
    uf,
    codigo_havan: codigoHavan,
    filial_id: filiais[filial].id,
    emails: [`devolucao.${apelido}${i}@demonstracao.example`],
    freetime_dias: i % 5 === 0 ? 20 : null,
    alerta: {
      desligado: false,
      prazoDias: i % 4 === 0 ? 45 : null,
      prazoPorTipo: null,
      frequencia: null,
    },
    origem: 'nfd',
    dados_do_xml: true,
    criado_em: AGORA - (DIAS_DE_HISTORICO + 5) * DIA,
  });
  gravar('fornecedores_comerciais', {
    fornecedor_id: id,
    comercial_id: comerciais[i % comerciais.length],
  });
  const produtos = PRODUTOS[linha].map((descricao, k) => {
    const codigo = `${900_100 + i * 10 + k}-${k + 1}`;
    const pecas = escolher([4, 6, 12]);
    const semDigito = `1789${String(9_000_000 + i * 100 + k).padStart(9, '0')}`;
    const gtin = semDigito + digitoVerificadorGs1(semDigito);
    const produtoId = inserir('produtos', {
      fornecedor_id: id,
      codigo,
      descricao: descricao.toUpperCase(),
      pecas_por_embalagem: pecas,
      categoria: linha,
    });
    gravar('produtos_gtins', { produto_id: produtoId, gtin, criado_por: conferentes[0].id });
    return {
      id: produtoId,
      codigo,
      descricao: descricao.toUpperCase(),
      pecas,
      gtin,
      preco: entre(1290, 18_990) / 100,
    };
  });
  return { ...dados, id, produtos };
});

// ---- Notas ----
const HAVAN = {
  razaoSocial: 'HAVAN S.A.',
  cnpj: '79379491002399',
  inscricaoEstadual: '256127468',
  logradouro: 'ROD BR 101',
  numero: '1019',
  bairro: 'SAO CRISTOVAO',
  cidade: 'BARRA VELHA',
  uf: 'SC',
};
const MOTIVOS = {
  falta: ['FALTA DE MERCADORIA NA CARGA', 'QUANTIDADE MENOR QUE A NOTA'],
  avaria: ['PRODUTO QUEBRADO', 'EMBALAGEM DANIFICADA', 'PRODUTO TROCADO', 'PRODUTO COM DEFEITO'],
  rejeicao: [
    'Pedido em desacordo',
    'Mercadoria sem agendamento',
    'Preço divergente do pedido',
    'Pedido cancelado pela loja',
  ],
};
const escapar = (texto) => texto.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
function xmlDaNota(n, fornecedor) {
  const nfd = n.documento === 'nfd';
  const pessoa = (tag, endereco, p) =>
    `<${tag}><CNPJ>${p.cnpj}</CNPJ><xNome>${escapar(p.razaoSocial)}</xNome><${endereco}><xLgr>${p.logradouro}</xLgr><nro>${p.numero}</nro><xBairro>${p.bairro}</xBairro><xMun>${p.cidade}</xMun><UF>${p.uf}</UF><xPais>BRASIL</xPais></${endereco}><IE>${p.inscricaoEstadual}</IE></${tag}>`;
  const quando = `${new Date(n.emissao - 3 * HORA).toISOString().slice(0, 19)}-03:00`;
  const total = (n.valorCentavos / 100).toFixed(2);
  const itens = n.itens
    .map(
      (item, i) =>
        `<det nItem="${i + 1}"><prod><cProd>${item.codigo}</cProd><cEAN>SEM GTIN</cEAN><xProd>${escapar(item.descricao)}</xProd><NCM>39241000</NCM><CFOP>${nfd ? '5202' : '5102'}</CFOP><uCom>PC</uCom><qCom>${item.quantidade}.0000</qCom><vUnCom>${(item.valor / item.quantidade).toFixed(4)}</vUnCom><vProd>${item.valor.toFixed(2)}</vProd></prod>${nfd ? `<impostoDevol><pDevol>${n.percentual}</pDevol></impostoDevol>` : ''}<infAdProd>${item.variacao}</infAdProd></det>`,
    )
    .join('');
  const natureza = nfd
    ? `DEVOL DE MERCAD PARA FORN/TRANSP(${n.tipo === 'falta' ? 'FALTA' : 'AVARIA'})`
    : 'VENDA DE MERCADORIA';
  return `<?xml version="1.0" encoding="UTF-8"?><nfeProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe"><NFe><infNFe Id="NFe${n.chave}" versao="4.00"><ide><cUF>${n.chave.slice(0, 2)}</cUF><natOp>${natureza}</natOp><mod>55</mod><serie>${n.serie}</serie><nNF>${n.numero}</nNF><dhEmi>${quando}</dhEmi><dhSaiEnt>${quando}</dhSaiEnt><tpNF>1</tpNF><tpEmis>1</tpEmis><tpAmb>1</tpAmb><finNFe>${nfd ? 4 : 1}</finNFe>${nfd ? `<NFref><refNFe>${n.nfOrigem.chave}</refNFe></NFref>` : ''}</ide>${pessoa('emit', 'enderEmit', nfd ? HAVAN : fornecedor)}${pessoa('dest', 'enderDest', nfd ? fornecedor : HAVAN)}${itens}<total><ICMSTot><vBC>0.00</vBC><vICMS>0.00</vICMS><vProd>${total}</vProd><vNF>${total}</vNF></ICMSTot></total><transp><modFrete>1</modFrete><vol><qVol>${n.volumes}</qVol><esp>CAIXAS</esp><pesoL>${n.pesoLiquido}</pesoL><pesoB>${n.pesoBruto}</pesoB></vol></transp><infAdic><infCpl>${escapar(n.infCpl)}</infCpl></infAdic></infNFe></NFe><protNFe versao="4.00"><infProt><chNFe>${n.chave}</chNFe><dhRecbto>${quando}</dhRecbto><nProt>${digitos(15)}</nProt><cStat>100</cStat><xMotivo>Autorizado o uso da NF-e</xMotivo></infProt></protNFe></nfeProc>`;
}

let numeroNfd = 3_410_200;
let numeroVenda = 51_300;
function criarNota(fornecedor, entrada) {
  const r = sorteio();
  const tipo = r < 0.32 ? 'falta' : r < 0.8 ? 'avaria' : 'rejeicao';
  const nfd = tipo !== 'rejeicao';
  const emissao = noHorario(entrada - (chance(0.75) ? 0 : entre(1, 3)) * DIA, 7);
  numeroVenda += entre(1, 9);
  numeroNfd += entre(1, 14);
  const chaveVenda = chaveAcesso(
    fornecedor.uf,
    emissao - (nfd ? 12 * DIA : 0),
    fornecedor.cnpj,
    1,
    numeroVenda,
  );
  const quantidadeItens = entre(1, 3);
  const inicio = entre(0, fornecedor.produtos.length - 1);
  let volumes = 0;
  const itens = Array.from({ length: quantidadeItens }, (_, k) => {
    const p = fornecedor.produtos[(inicio + k) % fornecedor.produtos.length];
    const caixas = entre(1, tipo === 'rejeicao' ? 9 : 4);
    volumes += caixas;
    const quantidade = caixas * p.pecas;
    return {
      codigo: p.codigo,
      descricao: p.descricao,
      variacao: escolher(VARIACOES),
      quantidade,
      unidade: 'PC',
      valor: Math.round(quantidade * p.preco * 100) / 100,
    };
  });
  const pesoLiquido = Math.round(volumes * (3 + sorteio() * 6) * 10) / 10;
  const motivo = escolher(MOTIVOS[tipo]);
  const n = {
    tipo,
    documento: nfd ? 'nfd' : 'nf-venda',
    chave: nfd ? chaveAcesso('SC', emissao, HAVAN.cnpj, 1, numeroNfd) : chaveVenda,
    numero: nfd ? numeroNfd : numeroVenda,
    serie: 1,
    emissao,
    entrada,
    itens,
    volumes,
    pesoLiquido,
    pesoBruto: Math.round(pesoLiquido * 1.08 * 10) / 10,
    valorCentavos: itens.reduce((s, i) => s + Math.round(i.valor * 100), 0),
    percentual: entre(5, 100),
    motivo,
    nfOrigem: { chave: chaveVenda, numero: numeroVenda, serie: 1, cnpjEmitente: fornecedor.cnpj },
    pallets: tipo === 'falta' ? null : entre(1, 4),
    observacoes: chance(0.15)
      ? escolher([
          'Caixas molhadas na lateral.',
          'Conferir lacre antes da saída.',
          'Fornecedor avisado por telefone.',
        ])
      : '',
    status: 'pendente',
    saidaEm: null,
    vendaId: null,
    excluidoEm: null,
    historico: [],
  };
  n.infCpl = nfd
    ? `Ref. acerto de ${tipo === 'falta' ? 'faltas' : 'avarias'} da NF: ${numeroVenda} do fornecedor: ${fornecedor.razaoSocial.toUpperCase()} (${fornecedor.codigoHavan})-Motivo: ${motivo}- TBN Ent: ${fornecedor.codigoHavan}`
    : `Pedido ${digitos(6)}`;
  return n;
}

// Histórico de lançamentos: dias úteis, um pouco mais movimento nos meses recentes.
const notas = [];
const lancamentos = [];
for (let atras = DIAS_DE_HISTORICO; atras >= 0; atras--) {
  const dia = AGORA - atras * DIA;
  if (util(dia) !== dia) continue;
  const vezes = chance(0.85)
    ? chance(0.35 + (0.2 * (DIAS_DE_HISTORICO - atras)) / DIAS_DE_HISTORICO)
      ? 2
      : 1
    : 0;
  for (let v = 0; v < vezes; v++) {
    const entrada = noHorario(dia, 8 + v * 5 + entre(0, 2));
    if (entrada > AGORA - HORA) continue;
    const quem = escolher(equipe);
    const lancamento = {
      quem,
      entrada,
      id: inserir('lancamentos', { usuario_id: quem.id, criado_em: entrada }),
      notas: [],
    };
    // Os primeiros fornecedores devolvem mais: o ranking do dashboard fica com cara de verdade.
    const fornecedor = fornecedores[Math.floor(sorteio() ** 1.6 * fornecedores.length)];
    for (let k = entre(1, 3); k > 0; k--) {
      const n = criarNota(fornecedor, entrada);
      n.id = PRIMEIRO_ID + notas.length;
      Object.assign(n, { fornecedor, quem, lancamento });
      notas.push(n);
      lancamento.notas.push(n);
    }
    lancamentos.push(lancamento);
  }
}

const anotar = (n, quem, quando, acao, depois, antes) =>
  n.historico.push([quem, quando, acao, depois, antes]);

// Falta não volta ao fornecedor: arquiva depois do e-mail (requisitos §8.1).
for (const n of notas.filter((n) => n.tipo === 'falta')) {
  const enviado = n.entrada + 12 * 60_000;
  if (AGORA - n.entrada < DIA) continue;
  n.status = 'arquivada';
  anotar(
    n,
    n.quem,
    enviado,
    'nota.arquivada',
    { status: 'arquivada', detalhe: 'depois do e-mail de NFD' },
    { status: 'pendente' },
  );
}

// ---- Transferências, vendas e notas paradas ----
const MOTORISTAS = [
  'Adilson Reis',
  'Cláudio Farias',
  'Everton Luz',
  'Márcio Dorneles',
  'Sandro Pires',
  'Valdir Krause',
];
const RECEBEDORES = [
  'Almoxarifado · Rosana',
  'Portaria · Gilberto',
  'Recebimento · Tânia',
  'Expedição · Leandro',
];
const transferencias = [];
const confirmar = [];

function transferir(grupo, criadaEm, { cancelada = false } = {}) {
  const fornecedor = grupo[0].fornecedor;
  const quem = escolher(equipe);
  const tipoFrete = escolher(['Tabela', 'Tabela', 'Valor + ICMS', 'Valor', 'Cortesia']);
  const filial =
    filiais.find((_, i) => i === fornecedores.indexOf(fornecedor) % filiais.length && i > 0) ??
    null;
  const pallets = grupo.reduce((s, n) => s + n.pallets, 0);
  const id = PRIMEIRO_ID + transferencias.length;
  const codigo = `TR-${String(id).padStart(6, '0')}`;
  const t = {
    id,
    linha: {
      id,
      fornecedor_id: fornecedor.id,
      status: 'em-transferencia',
      tipo_frete: tipoFrete,
      frete_centavos: tipoFrete.startsWith('Valor') ? entre(180, 1900) * 100 : null,
      agendada_para: 0,
      transportadora: 'Transben Transportes',
      pedido: chance(0.4) ? digitos(6) : '',
      motorista: escolher(MOTORISTAS),
      frota: [String(entre(2100, 2990)), String(entre(1100, 1990))],
      pallets,
      filial_id: filial?.id ?? null,
      criado_por: quem.id,
      criado_em: criadaEm,
      atualizado_em: criadaEm,
    },
    grupo,
    quem,
    codigo,
    fornecedor,
  };
  transferencias.push(t);
  let agendada = diaIso(util(criadaEm + entre(2, 6) * DIA));
  const nfds = `${grupo.length} ${grupo.length === 1 ? 'NFD' : 'NFDs'}`;
  auditar(quem, criadaEm, 'transferencia.criada', 'transferencia', id, {
    detalhe: `${nfds} · agendada para ${diaCurto(agendada)}`,
    notas: grupo.map((n) => n.id),
    tipoFrete,
    filialId: filial?.id ?? null,
  });
  for (const n of grupo) {
    anotar(
      n,
      quem,
      criadaEm,
      'nota.em-transferencia',
      {
        status: 'em-transferencia',
        transferenciaId: id,
        detalhe: `na ${codigo}, agendada para ${diaCurto(agendada)}`,
      },
      { status: 'pendente' },
    );
    n.status = 'em-transferencia';
  }

  if (cancelada) {
    const quando = criadaEm + 5 * HORA;
    const motivo = escolher(['Veículo em manutenção', 'Fornecedor pediu para aguardar']);
    Object.assign(t.linha, {
      status: 'cancelada',
      agendada_para: meioDia(agendada),
      cancelada_em: quando,
      motivo_cancelamento: motivo,
      atualizado_em: quando,
    });
    auditar(
      quem,
      quando,
      'transferencia.cancelada',
      'transferencia',
      id,
      { status: 'cancelada', motivo, detalhe: `motivo: ${motivo}` },
      { status: 'em-transferencia' },
    );
    for (const n of grupo) {
      anotar(
        n,
        quem,
        quando,
        'nota.transferencia-cancelada',
        {
          status: 'pendente',
          transferenciaId: id,
          detalhe: `${codigo} cancelada · motivo: ${motivo}`,
        },
        { status: 'em-transferencia' },
      );
      n.status = 'pendente';
    }
    return;
  }

  const reagendarEm = noHorario(criadaEm + DIA, 10);
  if (chance(0.15) && reagendarEm < AGORA) {
    const nova = diaIso(util(meioDia(agendada) + entre(2, 4) * DIA));
    const motivo = escolher([
      'Fornecedor sem doca livre',
      'Atraso na rota',
      'Pedido do fornecedor',
    ]);
    const detalhe = `de ${diaCurto(agendada)} para ${diaCurto(nova)} · motivo: ${motivo}`;
    auditar(
      quem,
      reagendarEm,
      'transferencia.reagendada',
      'transferencia',
      id,
      { agendadaPara: nova, motivo, detalhe },
      { agendadaPara: agendada },
    );
    for (const n of grupo)
      anotar(n, quem, reagendarEm, 'nota.transferencia-reagendada', {
        transferenciaId: id,
        detalhe: `${codigo} ${detalhe}`,
      });
    agendada = nova;
  }
  t.linha.agendada_para = meioDia(agendada);

  const entrega = noHorario(meioDia(agendada), 15);
  const conferidaEm = noHorario(meioDia(agendada) - DIA, 14);
  if (chance(0.82) && conferidaEm > criadaEm && conferidaEm < AGORA) conferir(t, conferidaEm);

  // Dos últimos dias, algumas passam da data sem entrega registrada (aba Vencidas).
  const vencida = agendada < HOJE && AGORA - entrega < 6 * DIA && chance(0.45);
  if (entrega > AGORA || vencida) {
    if (vencida && filial && confirmar.length < 2) confirmar.push({ t, agendada, filial });
    return;
  }
  const recebedor = escolher(RECEBEDORES);
  Object.assign(t.linha, {
    status: 'concluida',
    entregue_em: meioDia(agendada),
    recebedor,
    atualizado_em: entrega,
  });
  auditar(
    quem,
    entrega,
    'transferencia.entregue',
    'transferencia',
    id,
    {
      status: 'concluida',
      entregueEm: agendada,
      recebedor,
      observacao: '',
      comprovantes: 0,
      confirmacaoId: null,
      detalhe: `em ${diaCurto(agendada)} · recebido por ${recebedor}`,
    },
    { status: 'em-transferencia' },
  );
  for (const n of grupo) {
    anotar(
      n,
      quem,
      entrega,
      'nota.devolvida',
      {
        status: 'devolvido',
        transferenciaId: id,
        detalhe: `entregue pela ${codigo} em ${diaCurto(agendada)}`,
      },
      { status: 'em-transferencia' },
    );
    Object.assign(n, { status: 'devolvido', saidaEm: meioDia(agendada) });
  }
  t.entregueEm = entrega;
}

const depoisDasNotas = [];
function conferir(t, quando) {
  const quem = escolher(conferentes);
  const divergente = chance(0.12);
  const leituras = [];
  const catalogo = new Map(t.fornecedor.produtos.map((p) => [p.codigo, p]));
  for (const n of t.grupo) {
    for (const item of n.itens) {
      const p = catalogo.get(item.codigo);
      for (let c = item.quantidade / p.pecas; c > 0; c--) {
        leituras.push({
          gtin: p.gtin,
          serie: digitos(9),
          codigoItem: p.codigo,
          pecas: p.pecas,
          manual: false,
          repetida: false,
          notaId: n.id,
          produtoId: p.id,
        });
      }
    }
  }
  if (divergente) leituras.pop();
  const itens = t.grupo.flatMap((n) =>
    n.itens.map((i) => ({
      notaId: n.id,
      numeroNota: n.numero,
      codigo: i.codigo,
      descricao: i.descricao,
      quantidade: i.quantidade,
    })),
  );
  const resumo = calcularConferencia(
    itens,
    leituras,
    new Map(t.fornecedor.produtos.map((p) => [p.codigo, p.pecas])),
  );
  const volumes = t.grupo.reduce((s, n) => s + n.volumes, 0);
  const caixas = `${resumo.caixasLidas} de ${volumes} ${volumes === 1 ? 'caixa' : 'caixas'}`;
  const fim = quando + leituras.length * 9000;
  depoisDasNotas.push(() => {
    const id = inserir('conferencias', {
      transferencia_id: t.id,
      status: 'concluida',
      resultado: { ...resumo, volumes, observacao: '' },
      divergente: resumo.divergente,
      iniciada_por: quem.id,
      iniciada_em: quando,
      concluida_por: quem.id,
      concluida_em: fim,
    });
    leituras.forEach((l, i) =>
      gravar('conferencias_leituras', {
        conferencia_id: id,
        id_cliente: `demo-${id}-${i}`,
        codigo: l.gtin,
        gtin: l.gtin,
        serie: l.serie,
        produto_id: l.produtoId,
        nota_id: l.notaId,
        codigo_item: l.codigoItem,
        pecas: l.pecas,
        lida_em: quando + i * 9000,
        usuario_id: quem.id,
      }),
    );
    auditar(quem, quando, 'conferencia.iniciada', 'transferencia', t.id, { conferenciaId: id });
    auditar(
      quem,
      fim,
      resumo.divergente ? 'conferencia.divergente' : 'conferencia.concluida',
      'transferencia',
      t.id,
      {
        conferenciaId: id,
        detalhe: resumo.divergente
          ? `${fraseDivergencia(resumo)} (${caixas})`
          : `Tudo confere com as NFDs (${caixas})`,
      },
    );
  });
}

function vender(grupo, quando) {
  const quem = escolher(equipe);
  const motivo = escolher([
    'Autorizada pelo fornecedor',
    'Não compensa devolver',
    'Fornecedor vai emitir débito',
  ]);
  const dia = diaIso(quando);
  const numeroDocumento = digitos(5);
  const valorCentavos = Math.round(grupo.reduce((s, n) => s + n.valorCentavos, 0) * 0.55);
  const id = inserir('vendas', {
    motivo,
    valor_centavos: valorCentavos,
    data: meioDia(dia),
    numero_documento: numeroDocumento,
    criado_por: quem.id,
    criado_em: quando,
  });
  for (const n of grupo) {
    anotar(
      n,
      quem,
      quando,
      'nota.vendida',
      {
        status: 'venda',
        motivo,
        valorCentavos,
        data: dia,
        numeroDocumento,
        detalhe: `documento ${numeroDocumento} · ${motivo.toLowerCase()}`,
      },
      { status: 'pendente' },
    );
    Object.assign(n, { status: 'venda', vendaId: id, saidaEm: meioDia(dia) });
  }
}

const grupos = [];
for (const fornecedor of fornecedores) {
  const doFornecedor = notas.filter((n) => n.fornecedor === fornecedor && n.tipo !== 'falta');
  while (doFornecedor.length) grupos.push(doFornecedor.splice(0, entre(1, 4)));
}
grupos.sort((a, b) => a.at(-1).entrada - b.at(-1).entrada);
for (const grupo of grupos) {
  const ultima = grupo.at(-1).entrada;
  const idade = (AGORA - ultima) / DIA;
  if (idade > 32 && idade < 75 && chance(0.18)) continue; // nota parada além do prazo
  const quando = noHorario(util(ultima + entre(3, 14) * DIA), entre(9, 12));
  if (quando > AGORA - HORA) continue;
  if (idade > 20 && chance(0.09)) {
    vender(grupo, quando);
    continue;
  }
  if (chance(0.06) && quando + 2 * DIA < AGORA - HORA) {
    transferir(grupo, quando, { cancelada: true });
    transferir(
      grupo,
      noHorario(util(quando + 2 * DIA), 11) > AGORA
        ? AGORA - HORA
        : noHorario(util(quando + 2 * DIA), 11),
    );
  } else {
    transferir(grupo, quando);
  }
}

// Reaberturas: a carga voltou; a transferência continua no histórico (requisitos §8.3).
const reabertas = new Map();
for (const t of transferencias
  .filter((t) => t.entregueEm && AGORA - t.entregueEm < 60 * DIA && AGORA - t.entregueEm > 4 * DIA)
  .slice(0, 4)) {
  const n = t.grupo[0];
  const quando = noHorario(util(t.entregueEm + DIA), 9);
  const motivo = 'Fornecedor recusou o recebimento';
  Object.assign(n, { status: 'pendente', saidaEm: null });
  reabertas.set(`${t.id}-${n.id}`, quando);
  anotar(
    n,
    t.quem,
    quando,
    'nota.reaberta',
    {
      status: 'pendente',
      motivo,
      transferenciaId: t.id,
      detalhe: `${motivo} (a ${t.codigo} continua no histórico)`,
    },
    { status: 'devolvido' },
  );
  auditar(t.quem, quando, 'transferencia.nota-reaberta', 'transferencia', t.id, {
    notaId: n.id,
    motivo,
    detalhe: `NFD ${n.numero.toLocaleString('pt-BR')} · ${motivo}`,
  });
}

// Lixeira.
for (const n of notas
  .filter((n) => n.status === 'pendente' && !n.historico.length && AGORA - n.entrada > 2 * DIA)
  .slice(-3)) {
  const motivo = 'Lançada em duplicidade';
  Object.assign(n, {
    excluidoEm: AGORA - 20 * HORA,
    excluidoPor: n.quem.id,
    motivoExclusao: motivo,
  });
  anotar(n, n.quem, n.excluidoEm, 'nota.excluida', { motivo, detalhe: `motivo: ${motivo}` });
}

// ---- Grava notas, transferências e o que depende delas ----
for (const n of notas) {
  gravar('xmls_notas', {
    chave: n.chave,
    xml: xmlDaNota(n, n.fornecedor),
    origem: 'meu-danfe',
    obtido_em: n.entrada,
    obtido_por: n.quem.id,
  });
  gravar('notas', {
    id: n.id,
    lancamento_id: n.lancamento.id,
    chave: n.chave,
    documento: n.documento,
    tipo: n.tipo,
    status: n.status,
    numero: n.numero,
    serie: n.serie,
    emissao: n.emissao,
    cnpj_emitente: n.documento === 'nfd' ? HAVAN.cnpj : n.fornecedor.cnpj,
    fornecedor_id: n.fornecedor.id,
    nf_origem: n.nfOrigem,
    motivo: n.motivo,
    percentual_devolvido: n.documento === 'nfd' ? n.percentual : null,
    itens: n.itens,
    volumes: n.volumes,
    especie: 'CAIXAS',
    peso_bruto: n.pesoBruto,
    peso_liquido: n.pesoLiquido,
    modalidade_frete: '1',
    valor_centavos: n.valorCentavos,
    pallets: n.pallets,
    observacoes: n.observacoes,
    venda_id: n.vendaId,
    saida_em: n.saidaEm,
    excluido_em: n.excluidoEm,
    excluido_por: n.excluidoPor ?? null,
    motivo_exclusao: n.motivoExclusao ?? '',
    criado_por: n.quem.id,
    criado_em: n.entrada,
    atualizado_em: n.historico.at(-1)?.[1] ?? n.entrada,
  });
  for (const [quem, quando, acao, depois, antes] of n.historico)
    auditar(quem, quando, acao, 'nota', n.id, depois, antes);
}
for (const l of lancamentos) {
  auditar(l.quem, l.entrada, 'lancamento.criado', 'lancamento', l.id, {
    codigo: `LAN-${String(l.id).padStart(6, '0')}`,
    notas: l.notas.map((n) => ({ chave: n.chave, numero: n.numero, tipo: n.tipo })),
  });
}
for (const t of transferencias) {
  gravar('transferencias', t.linha);
  for (const n of t.grupo)
    gravar('transferencias_notas', {
      transferencia_id: t.id,
      nota_id: n.id,
      reaberta_em: reabertas.get(`${t.id}-${n.id}`) ?? null,
    });
}
for (const fazer of depoisDasNotas) fazer();

// ---- E-mails (só o registro: nenhum saiu e o conteúdo não fica guardado) ----
function email(tipo, dados, listaNotas) {
  const n = (contadores.get('emails') ?? PRIMEIRO_ID) - PRIMEIRO_ID;
  const id = inserir('emails', {
    tipo,
    modo: 'simulado',
    separador: `demo${n}`,
    message_id: `<demo-${n}@demonstracao.example>`,
    ...dados,
  });
  for (const nota of listaNotas) gravar('emails_notas', { email_id: id, nota_id: nota.id });
  return id;
}
lancamentos.forEach((l, i) => {
  if (AGORA - l.entrada < DIA) return;
  const fornecedor = l.notas[0].fornecedor;
  const falhou = i === lancamentos.length - 9;
  const quando = l.entrada + 12 * 60_000;
  email(
    'nfd',
    {
      lancamento_id: l.id,
      fornecedor_id: fornecedor.id,
      assunto: `NFD ${l.notas.map((n) => n.numero).join(', ')} · ${fornecedor.razaoSocial}`,
      para: ['retorno@demonstracao.example'],
      situacao: falhou ? 'falhou' : 'enviado',
      enviado_em: falhou ? null : quando,
      erro: falhou ? 'O Gmail não respondeu. Tente de novo.' : null,
      anexos: { fotos: 0, comunicados: 0, danfes: l.notas.length, xmls: l.notas.length },
      tamanho: 90_000 * l.notas.length,
      criado_por: l.quem.id,
      criado_em: quando,
      atualizado_em: quando,
    },
    l.notas,
  );
});
for (const t of transferencias) {
  const quando = t.linha.criado_em + 6 * 60_000;
  const id = email(
    'transferencia',
    {
      transferencia_id: t.id,
      fornecedor_id: t.fornecedor.id,
      assunto: `Transferência ${t.codigo} · ${t.fornecedor.razaoSocial}`,
      para: ['retorno@demonstracao.example'],
      situacao: 'enviado',
      enviado_em: quando,
      criado_por: t.quem.id,
      criado_em: quando,
      atualizado_em: quando,
    },
    t.grupo,
  );
  auditar(t.quem, quando, 'email.enviado', 'transferencia', t.id, {
    emailId: id,
    tipo: 'transferencia',
    modo: 'simulado',
    detalhe: 'Transferência · para 1 destinatário · simulado',
  });
}

// ---- Confirmações da filial esperando validação ----
for (const { t, agendada, filial } of confirmar) {
  const quando = noHorario(meioDia(agendada), 16);
  // Hash sem token conhecido: o link não abre, só a confirmação aparece.
  const link = inserir('links_filial', {
    transferencia_id: t.id,
    token_hash: `demonstracao-${t.id}`,
    expira_em: AGORA + 10 * DIA,
    aberto_em: quando,
    criado_por: t.quem.id,
    criado_em: t.linha.criado_em,
  });
  inserir('confirmacoes_filial', {
    transferencia_id: t.id,
    link_id: link,
    entregue_em: meioDia(agendada),
    recebedor: escolher(RECEBEDORES),
    observacoes: 'Entregue sem ressalvas.',
    situacao: 'aguardando',
    criado_em: quando,
  });
  auditar(null, quando, 'filial.confirmou', 'transferencia', t.id, {
    detalhe: `${filial.nome} · aguardando validação`,
  });
  for (const pessoa of [visitante, t.quem]) {
    inserir('notificacoes', {
      usuario_id: pessoa.id,
      tipo: 'entrega-confirmada',
      texto: `${filial.nome} confirmou a entrega da ${t.codigo}. Falta validar.`,
      link: `/transferencias/${t.id}`,
      entidade: 'transferencia',
      entidade_id: t.id,
      criado_em: quando,
    });
  }
}

// ---- Comentários e avisos do visitante ----
const abertas = notas.filter((n) => n.status === 'pendente' && !n.excluidoEm);
const CONVERSAS = [
  'Fornecedor pediu fotos das caixas antes de liberar a coleta.',
  'Falei com o comercial, retorno até sexta.',
  'Volume separado na doca 3.',
  'Aguardando o fornecedor confirmar o endereço de entrega.',
];
abertas.slice(-12).forEach((n, i) => {
  const quando = Math.min(n.entrada + entre(2, 20) * HORA, AGORA - (13 - i) * 10 * 60_000);
  const mencionar = i >= 9;
  const texto = `${mencionar ? '@Visitante ' : ''}${CONVERSAS[i % CONVERSAS.length]}`;
  const autor = escolher(equipe);
  inserir('comentarios', {
    entidade: 'nota',
    entidade_id: n.id,
    texto,
    mencoes: mencionar ? [visitante.id] : [],
    autor_id: autor.id,
    criado_em: quando,
  });
  if (mencionar) {
    inserir('notificacoes', {
      usuario_id: visitante.id,
      tipo: 'mencao',
      texto: `${autor.nome} mencionou você em ${n.documento === 'nfd' ? 'NFD' : 'NF'} ${n.numero.toLocaleString('pt-BR')}: “${texto}”`,
      link: `/notas/${n.id}`,
      entidade: 'nota',
      entidade_id: n.id,
      autor_id: autor.id,
      criado_em: quando,
    });
  }
});
const ultimo = lancamentos.at(-1);
inserir('notificacoes', {
  usuario_id: visitante.id,
  tipo: 'nfd-nova',
  texto: `${ultimo.notas.length} ${ultimo.notas.length === 1 ? 'NFD lançada' : 'NFDs lançadas'} por ${ultimo.quem.nome}.`,
  link: '/notas',
  entidade: 'lancamento',
  entidade_id: ultimo.id,
  autor_id: ultimo.quem.id,
  dados: { quantidade: ultimo.notas.length },
  criado_em: ultimo.entrada,
});

// ---- Visões publicadas ----
const filtros = (extra) => ({
  aba: 'pendentes',
  entrada: 'todas',
  lancamento: 'todos',
  ordem: 'parada',
  ...extra,
});
for (const [nome, dados, layout] of [
  ['Avarias pendentes', filtros({ tipo: 'avaria' }), 'tabela'],
  ['Rejeições pendentes', filtros({ tipo: 'rejeicao' }), 'tabela'],
  ['Quadro geral', filtros({ aba: 'todas' }), 'quadro'],
]) {
  inserir('visoes', { nome, dono_id: equipe[0].id, filtros: dados, layout, alcance: 'todos' });
}

process.stdout.write(`${comandos.join('\n')}\n`);

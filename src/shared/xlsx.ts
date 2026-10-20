/**
 * Planilha do Excel (.xlsx) sem biblioteca (requisitos §12, "Exportação em Excel"): o mínimo do
 * formato (uma ou mais abas, textos e números, primeira linha em negrito) num ZIP sem compressão.
 * Texto vai como texto (nunca como fórmula).
 */

export type CelulaXlsx = string | number | null;
export type AbaXlsx = { nome: string; linhas: CelulaXlsx[][] };

const codificador = new TextEncoder();

const TABELA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const b of bytes) crc = TABELA_CRC[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** ZIP sem compressão ("stored"): o .xlsx é só um ZIP com os XMLs. */
export function zipar(arquivos: { nome: string; conteudo: Uint8Array }[]): Uint8Array<ArrayBuffer> {
  const partes: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let posicao = 0;
  for (const { nome, conteudo } of arquivos) {
    const nomeBytes = codificador.encode(nome);
    const crc = crc32(conteudo);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // nomes em UTF-8
    local.setUint16(12, 0x0021, true); // 01/01/1980
    local.setUint32(14, crc, true);
    local.setUint32(18, conteudo.length, true);
    local.setUint32(22, conteudo.length, true);
    local.setUint16(26, nomeBytes.length, true);
    partes.push(new Uint8Array(local.buffer), nomeBytes, conteudo);

    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(14, 0x0021, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, conteudo.length, true);
    c.setUint32(24, conteudo.length, true);
    c.setUint16(28, nomeBytes.length, true);
    c.setUint32(42, posicao, true);
    central.push(new Uint8Array(c.buffer), nomeBytes);
    posicao += 30 + nomeBytes.length + conteudo.length;
  }
  const tamanhoCentral = central.reduce((s, p) => s + p.length, 0);
  const fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true);
  fim.setUint16(8, arquivos.length, true);
  fim.setUint16(10, arquivos.length, true);
  fim.setUint32(12, tamanhoCentral, true);
  fim.setUint32(16, posicao, true);
  const todas = [...partes, ...central, new Uint8Array(fim.buffer)];
  const saida = new Uint8Array(todas.reduce((s, p) => s + p.length, 0));
  let i = 0;
  for (const p of todas) {
    saida.set(p, i);
    i += p.length;
  }
  return saida;
}

const escaparXml = (texto: string) =>
  texto
    // Caracteres de controle não cabem no XML.
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Coluna do Excel: 0 → A, 26 → AA. */
export function nomeColuna(indice: number): string {
  let nome = '';
  for (let n = indice + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    nome = String.fromCharCode(65 + ((n - 1) % 26)) + nome;
  }
  return nome;
}

function planilha(linhas: CelulaXlsx[][]): string {
  const corpo = linhas
    .map((linha, l) => {
      const celulas = linha
        .map((valor, c) => {
          const ref = `${nomeColuna(c)}${l + 1}`;
          const estilo = l === 0 ? ' s="1"' : '';
          if (valor == null || valor === '') return '';
          if (typeof valor === 'number' && Number.isFinite(valor)) {
            return `<c r="${ref}"${estilo}><v>${valor}</v></c>`;
          }
          return `<c r="${ref}"${estilo} t="inlineStr"><is><t xml:space="preserve">${escaparXml(String(valor))}</t></is></c>`;
        })
        .join('');
      return `<row r="${l + 1}">${celulas}</row>`;
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${corpo}</sheetData></worksheet>`;
}

/** Nome de aba aceito pelo Excel: até 31 caracteres, sem `[]:*?/\`, sem repetir. */
function nomesDasAbas(abas: AbaXlsx[]): string[] {
  const usados = new Set<string>();
  return abas.map((a, i) => {
    let nome =
      a.nome
        .replace(/[[\]:*?/\\]/g, ' ')
        .trim()
        .slice(0, 31) || `Aba ${i + 1}`;
    while (usados.has(nome.toLowerCase())) nome = `${nome.slice(0, 28)} ${i + 1}`;
    usados.add(nome.toLowerCase());
    return nome;
  });
}

export function gerarXlsx(abas: AbaXlsx[]): Uint8Array<ArrayBuffer> {
  const nomes = nomesDasAbas(abas);
  const xml = (texto: string) => codificador.encode(texto);
  const cabecalho = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return zipar([
    {
      nome: '[Content_Types].xml',
      conteudo: xml(
        `${cabecalho}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
      ),
    },
    {
      nome: '_rels/.rels',
      conteudo: xml(
        `${cabecalho}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      ),
    },
    {
      nome: 'xl/workbook.xml',
      conteudo: xml(
        `${cabecalho}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${nomes.map((n, i) => `<sheet name="${escaparXml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
      ),
    },
    {
      nome: 'xl/_rels/workbook.xml.rels',
      conteudo: xml(
        `${cabecalho}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${abas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
      ),
    },
    {
      nome: 'xl/styles.xml',
      conteudo: xml(
        `${cabecalho}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`,
      ),
    },
    ...abas.map((a, i) => ({
      nome: `xl/worksheets/sheet${i + 1}.xml`,
      conteudo: xml(planilha(a.linhas)),
    })),
  ]);
}

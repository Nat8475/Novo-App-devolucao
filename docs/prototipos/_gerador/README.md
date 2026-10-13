# Gerador dos protótipos

Scripts que geram os protótipos HTML de `docs/prototipos/`. Ficam versionados para qualquer sessão continuar o trabalho de design.

## Preparar (uma vez por ambiente)

```bash
G=docs/prototipos/_gerador
mkdir -p /tmp/pkgs && cd /tmp/pkgs
for p in @fontsource/barlow @fontsource/barlow-condensed @fontsource/archivo @fontsource/ibm-plex-mono \
         @fontsource/ibm-plex-sans-condensed @fontsource/inter lucide-static; do npm pack $p --silent; done
mkdir -p ex && for f in *.tgz; do d=ex/${f%.tgz}; mkdir -p $d; tar xzf $f -C $d; done
```

`PK=/tmp/pkgs/ex` (fontes e ícones). O logo (`logo-final.png`), o selo (`tb.png`) e o papel timbrado do comunicado (`timbrado.jpg`, extraído do modelo da Transben) estão nesta pasta.

## Gerar

Rodar de dentro desta pasta (os scripts importam `rodada2.py`):

| Script | Saída | Comando |
|---|---|---|
| `gerar_email.py` | e-mail de NFD | `python3 gerar_email.py logo-final.png ../` |
| `rodada1.py` | rodada 1 | `python3 rodada1.py $PK logo-final.png ../rodada-1` |
| `rodada2.py` | rodada 2 (base do design system: tokens, componentes, estrutura) | `python3 rodada2.py $PK logo-final.png ../rodada-2` |
| `rodada3a.py` | rodada 3a | `python3 rodada3a.py $PK logo-final.png ../rodada-3a ../email-nfd-1-nota.html` |
| `rodada3b.py` | rodada 3b | `python3 rodada3b.py $PK logo-final.png ../rodada-3b` |
| `rodada3c.py` | rodada 3c | `python3 rodada3c.py $PK logo-final.png ../rodada-3c` |
| `rodada4a.py` … `rodada4c.py` | rodada 4 (telas) | `python3 rodada4a.py $PK logo-final.png ../rodada-4` (idem 4b, 4c) |
| `rodada4d.py` | rodada 4 (documentos) | `PYTHONPATH=$LIB python3 rodada4d.py $PK logo-final.png ../rodada-4` — precisa de `pip install --target $LIB qrcode python-barcode` |
| `gerar_email4.py` | e-mails da Fase 2 | `python3 gerar_email4.py logo-final.png ../rodada-4/emails` |
| `rodada5a.py` … `rodada5c.py` | rodada 5 | `python3 rodada5a.py $PK logo-final.png ../rodada-5` (idem 5c; o 5b importa o `rodada4d.py`, então precisa do `PYTHONPATH=$LIB`) |
| `gerar_email6.py` | e-mails da rodada 6 | `python3 gerar_email6.py logo-final.png ../rodada-6-emails-e-pdfs/emails` |
| `rodada6_pdfs.py` | HTML A4 de todos os PDFs | `PYTHONPATH=$LIB python3 rodada6_pdfs.py $PK logo-final.png ../rodada-6-emails-e-pdfs` |
| `rodada6_indice.py` | catálogo (`index.html`) | `python3 rodada6_indice.py $PK logo-final.png ../rodada-6-emails-e-pdfs` |
| `rodada7a.py` … `rodada7c.py` | rodada 7 | `python3 rodada7a.py $PK logo-final.png ../rodada-7` (idem 7b, 7c) |
| `rodada8.py` | rodada 8 | `python3 rodada8.py $PK logo-final.png ../rodada-8` (lê os e-mails das rodadas 4 e 6 para a simulação do modo escuro) |
| `opcoes_email.py` · `opcoes_pdf.py` · `opcoes_indice.py` | 3 opções de visual | `python3 opcoes_email.py logo-final.png ../rodada-6-emails-e-pdfs/opcoes/emails` · `PYTHONPATH=$LIB python3 opcoes_pdf.py $PK logo-final.png ../rodada-6-emails-e-pdfs/opcoes` (depois converter `opcoes/html` em PDF como acima) · `python3 opcoes_indice.py $PK logo-final.png ../rodada-6-emails-e-pdfs/opcoes` |

Novas rodadas reutilizam `rodada2.py` (tokens, CSS dos componentes, `page()`, `controles()`) e o `shell()` de `rodada3a.py`.

## Imagens

A partir da rodada 7, as capturas usam o Playwright (já instalado no ambiente) e recortam cada `.frame` pelo próprio elemento:

```bash
NODE_PATH=$(npm root -g) node shot.js $(realpath ../rodada-7/1-acesso-e-erros.html) /tmp/r7-1      # um PNG 1440×900 por quadro
NODE_PATH=$(npm root -g) node qa.js $(realpath ..) /tmp/qa                                       # todas as telas em tema escuro, alto contraste e fonte grande
```

Antes da rodada 7:

Capturas com o Chromium em modo headless (`--window-size=1520,<altura>`), recortando cada quadro de 1440×900 pela faixa vermelha do topo. Depois da aprovação, as imagens vão para `imagens/` da rodada.

## PDFs da rodada 6

Depois do `rodada6_pdfs.py`, cada HTML vira PDF com o Chromium (mesmo motor do Cloudflare Browser Rendering):

```bash
D=../rodada-6-emails-e-pdfs
for f in $D/html/*.html; do
  chromium --headless=new --no-pdf-header-footer --print-to-pdf=$D/pdf/$(basename $f .html).pdf file://$(realpath $f)
done
```

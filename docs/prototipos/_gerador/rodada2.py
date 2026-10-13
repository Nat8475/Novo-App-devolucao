"""Rodada 2 de design (direção Frota): fundamentos, componentes e estrutura."""
import base64
import os
import re
import sys
from html import escape

PK, LOGO, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)
ICONS = f'{PK}/lucide-static-1.52.0/package/icons'
LOGO_SRC = 'data:image/png;base64,' + base64.b64encode(open(LOGO, 'rb').read()).decode()
TB_SRC = 'data:image/png;base64,' + base64.b64encode(open(os.path.join(os.path.dirname(LOGO), 'tb.png'), 'rb').read()).decode()


def font_face(family, pkg, prefix, weights):
    css = ''
    for w in weights:
        data = base64.b64encode(open(f'{PK}/{pkg}/package/files/{prefix}-latin-{w}-normal.woff2', 'rb').read()).decode()
        css += (f"@font-face{{font-family:'{family}';font-weight:{w};font-display:swap;"
                f"src:url(data:font/woff2;base64,{data}) format('woff2')}}\n")
    return css


FONTS = (font_face('Barlow', 'fontsource-barlow-5.3.0', 'barlow', [400, 500, 600, 700]) +
         font_face('Barlow Condensed', 'fontsource-barlow-condensed-5.3.0', 'barlow-condensed', [600, 700]))


def icon(name, size=18, cls='i'):
    svg = open(f'{ICONS}/{name}.svg', encoding='utf-8').read()
    inner = re.search(r'>(.*)</svg>', re.sub(r'<!--.*?-->', '', svg, flags=re.S), re.S).group(1)
    inner = re.sub(r'\s+', ' ', inner).strip()
    return (f'<svg class="{cls}" width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
            f'stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{inner}</svg>')


def brl(v):
    return 'R$ ' + f'{v:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')


def num(v):
    return f'{v:,}'.replace(',', '.')


GOOGLE = ''  # não usado nesta rodada

# ═════════════════════════════ TOKENS ═════════════════════════════
TEMAS = {
    'claro': dict(
        title='#17215A', bg='#EEF0F5', surface='#FFFFFF', surface2='#F6F7FA', line='#DDE1EB', line2='#EBEDF3',
        ink='#11173A', ink2='#4B5373', ink3='#646B8A',
        navy='#17215A', navy2='#212D72', blue='#3B509E', red='#DB1920',
        side='#17215A', sideink='#D5DAF2', sidemut='#8F99CF', sidehover='rgba(255,255,255,.07)', sideact='#FFFFFF', sideactink='#17215A',
        primary='#17215A', primary2='#212D72', onprimary='#FFFFFF', sel='#E9EDFB', focus='#3B509E',
        pend=('#2846A8', '#EAF0FF'), transf=('#0F6B64', '#E3F4F2'), dev=('#1C6E37', '#E6F4EA'), venda=('#6A3A9E', '#F2ECFA'),
        arq=('#4F5670', '#ECEEF3'), canc=('#8E2449', '#FBEDF2'),
        falta='#1D4ED8', avaria='#9A5506', rej='#B42318',
        ok=('#1C6E37', '#E6F4EA'), warn=('#8F4E05', '#FFF3E0'), err=('#B42318', '#FEEFEC'), info=('#2846A8', '#EAF0FF'),
        shadow='17,23,58', border_w='1px'),
    'escuro': dict(
        title='#E8EBF8', bg='#0A0E26', surface='#121839', surface2='#171E45', line='#283163', line2='#1E2650',
        ink='#E8EBF8', ink2='#B4BBDB', ink3='#9198C2',
        navy='#05081C', navy2='#0B1030', blue='#8EA2F5', red='#E5343A',
        side='#05081C', sideink='#C9CFEE', sidemut='#7F88BE', sidehover='rgba(255,255,255,.06)', sideact='#1F2A66', sideactink='#FFFFFF',
        primary='#4256C2', primary2='#4D62D4', onprimary='#FFFFFF', sel='#1C2558', focus='#8EA2F5',
        pend=('#AFC2FF', '#1B2A66'), transf=('#7FDCD0', '#0E3B3A'), dev=('#8FE0A8', '#123A23'), venda=('#D2B6F7', '#33224F'),
        arq=('#C2C7DD', '#262C4A'), canc=('#F7A8C2', '#4A1830'),
        falta='#9DB6FF', avaria='#FFC27A', rej='#FF9E92',
        ok=('#8FE0A8', '#123A23'), warn=('#FFC27A', '#3D2A0C'), err=('#FF9E92', '#4A1A16'), info=('#AFC2FF', '#1B2A66'),
        shadow='0,0,0', border_w='1px'),
    'alto-contraste': dict(
        title='#000A3D', bg='#FFFFFF', surface='#FFFFFF', surface2='#FFFFFF', line='#000000', line2='#000000',
        ink='#000000', ink2='#1A1A1A', ink3='#2E2E2E',
        navy='#000A3D', navy2='#000A3D', blue='#000A5C', red='#B00010',
        side='#000A3D', sideink='#FFFFFF', sidemut='#E0E4FF', sidehover='rgba(255,255,255,.14)', sideact='#FFFFFF', sideactink='#000A3D',
        primary='#000A3D', primary2='#000000', onprimary='#FFFFFF', sel='#FFF3B0', focus='#000000',
        pend=('#0B2A8F', '#FFFFFF'), transf=('#00504A', '#FFFFFF'), dev=('#0B4F22', '#FFFFFF'), venda=('#4A1F7A', '#FFFFFF'),
        arq=('#000000', '#FFFFFF'), canc=('#6B0E30', '#FFFFFF'),
        falta='#0B2A8F', avaria='#6B3A00', rej='#8A0F0F',
        ok=('#0B4F22', '#FFFFFF'), warn=('#6B3A00', '#FFFFFF'), err=('#8A0F0F', '#FFFFFF'), info=('#0B2A8F', '#FFFFFF'),
        shadow='0,0,0', border_w='2px'),
}


def tema_css(nome, t):
    sel = ':root,[data-tema="claro"]' if nome == 'claro' else f'[data-tema="{nome}"]'
    pares = ''.join(f'--{k}:{v[0]};--{k}-bg:{v[1]};' for k, v in t.items() if isinstance(v, tuple))
    simples = ''.join(f'--{k}:{v};' for k, v in t.items() if not isinstance(v, tuple))
    return f'{sel}{{{simples}{pares}}}\n'


TOKENS_CSS = ''.join(tema_css(n, t) for n, t in TEMAS.items()) + '''
:root{
  --font:'Barlow',system-ui,sans-serif; --display:'Barlow Condensed','Barlow',sans-serif;
  --fs:16px;
  --sp1:4px;--sp2:8px;--sp3:12px;--sp4:16px;--sp5:20px;--sp6:24px;--sp8:32px;--sp10:40px;--sp12:48px;--sp16:64px;
  --r-plate:5px;--r-s:6px;--r-m:8px;--r-l:12px;--r-pill:999px;
  --ctl:40px;--ctl-s:34px;--row:56px;--cell-x:12px;
  --dur-fast:120ms;--dur:200ms;--dur-slow:300ms;--ease:cubic-bezier(.2,.8,.2,1);
}
[data-densidade="compacta"]{--ctl:34px;--ctl-s:28px;--row:40px;--cell-x:10px}
[data-fonte="pequena"]{--fs:15px}
[data-fonte="grande"]{--fs:18px}
@media (prefers-reduced-motion:reduce){:root{--dur-fast:0ms;--dur:0ms;--dur-slow:0ms}}
[data-animacoes="reduzidas"]{--dur-fast:0ms;--dur:0ms;--dur-slow:0ms}
'''

BASE_CSS = '''
*,*::before,*::after{box-sizing:border-box}
html{font-size:var(--fs)}
body{margin:0;font-family:var(--font);color:var(--ink);background:var(--bg);-webkit-font-smoothing:antialiased}
button,input,select,textarea{font:inherit;color:inherit}
button{cursor:pointer}
a{color:inherit}
::selection{background:var(--sel);color:var(--ink)}
:focus-visible{outline:2px solid var(--focus);outline-offset:2px}
[data-tema="alto-contraste"] :focus-visible{outline:3px solid #000;outline-offset:2px;box-shadow:0 0 0 6px #FFD400}
*{scrollbar-color:var(--line) transparent;scrollbar-width:thin}
.i{flex:none}
.num{text-align:right;font-variant-numeric:tabular-nums}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
/* tipografia */
.t-display{font-family:var(--display);font-weight:700;font-size:2.5rem;line-height:1;text-transform:uppercase;letter-spacing:.005em}
.t-h2{font-family:var(--display);font-weight:700;font-size:1.75rem;line-height:1.1;text-transform:uppercase}
.t-h3{font-family:var(--display);font-weight:600;font-size:1.25rem;line-height:1.2;text-transform:uppercase;letter-spacing:.02em}
.t-body{font-size:.9375rem;line-height:1.5}
.t-small{font-size:.875rem;line-height:1.45}
.t-caption{font-size:.78rem;line-height:1.4;color:var(--ink3)}
.t-label{font-family:var(--display);font-weight:600;font-size:.78rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink3)}
.t-number{font-weight:600;font-size:2rem;line-height:1;font-variant-numeric:tabular-nums}
'''

COMP_CSS = '''
/* botões */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:var(--ctl);padding:0 16px;border-radius:var(--r-m);border:var(--border_w) solid transparent;font-weight:600;font-size:.9rem;white-space:nowrap;transition:background var(--dur-fast) var(--ease),border-color var(--dur-fast) var(--ease)}
.btn-primary{background:var(--primary);color:var(--onprimary)}
.btn-primary:hover{background:var(--primary2)}
.btn-secondary{background:var(--surface);border-color:var(--line);color:var(--ink)}
.btn-secondary:hover{background:var(--surface2)}
.btn-ghost{background:transparent;color:var(--ink2)}
.btn-ghost:hover{background:var(--surface2);color:var(--ink)}
.btn-danger{background:var(--err);color:#fff}
[data-tema="escuro"] .btn-danger{background:#C2382C}
.btn-sm{height:var(--ctl-s);padding:0 12px;font-size:.84rem}
.btn[disabled]{opacity:1;background:var(--surface2);color:var(--ink3);border:var(--border_w) dashed var(--line);box-shadow:none;cursor:not-allowed}
.btn.is-loading{position:relative;color:transparent!important}
.btn.is-loading::after{content:"";position:absolute;width:16px;height:16px;border-radius:50%;border:2px solid var(--onprimary);border-right-color:transparent;animation:spin .8s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.icon-btn{display:inline-grid;place-items:center;width:var(--ctl);height:var(--ctl);border-radius:var(--r-m);border:0;background:transparent;color:var(--ink2)}
.icon-btn:hover{background:var(--surface2);color:var(--ink)}
/* campos */
.field{display:flex;flex-direction:column;gap:6px;min-width:0}
.field>label{font-size:.84rem;font-weight:600;color:var(--ink2)}
.input{display:flex;align-items:center;gap:8px;height:var(--ctl);padding:0 12px;border:var(--border_w) solid var(--line);border-radius:var(--r-m);background:var(--surface);color:var(--ink);transition:border-color var(--dur-fast) var(--ease),box-shadow var(--dur-fast) var(--ease)}
.input input,.input select{border:0;outline:0;background:transparent;flex:1;min-width:0;height:100%}
.input .i{color:var(--ink3)}
.input:focus-within{border-color:var(--focus);box-shadow:0 0 0 3px color-mix(in srgb,var(--focus) 22%,transparent)}
.input.is-error{border-color:var(--err)}
.input.is-disabled{background:var(--surface2);color:var(--ink3)}
.prefix{color:var(--ink3);font-weight:500}
.hint{font-size:.8rem;color:var(--ink3)}
.hint.err{color:var(--err);font-weight:500}
textarea.ta{min-height:84px;padding:10px 12px;border:var(--border_w) solid var(--line);border-radius:var(--r-m);background:var(--surface);resize:vertical}
.chips-in{display:flex;flex-wrap:wrap;gap:6px;min-height:var(--ctl);padding:5px 8px;border:var(--border_w) solid var(--line);border-radius:var(--r-m);background:var(--surface);align-items:center}
.mchip{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 6px 0 10px;border-radius:var(--r-s);background:var(--surface2);border:1px solid var(--line);font-size:.84rem}
.mchip button{border:0;background:transparent;color:var(--ink3);width:18px;height:18px;display:grid;place-items:center}
/* seleção */
input[type=checkbox],input[type=radio]{accent-color:var(--primary);width:16px;height:16px;margin:0}
.check{display:inline-flex;align-items:center;gap:8px;font-size:.9rem}
.switch{display:inline-flex;align-items:center;gap:10px;font-size:.9rem}
.switch .track{width:38px;height:22px;border-radius:999px;background:color-mix(in srgb,var(--ink3) 45%,var(--surface));position:relative;transition:background var(--dur) var(--ease)}
.switch .track::after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform var(--dur) var(--ease)}
.switch.on .track{background:var(--primary)}
.switch.on .track::after{transform:translateX(16px)}
.seg{display:inline-flex;border:var(--border_w) solid var(--line);border-radius:var(--r-m);background:var(--surface);padding:3px}
.seg button{height:calc(var(--ctl) - 10px);padding:0 10px;border:0;border-radius:6px;background:transparent;font-size:.84rem;font-weight:600;color:var(--ink2);display:inline-flex;align-items:center;gap:6px}
.seg button.on{background:var(--surface2);color:var(--ink);box-shadow:inset 0 0 0 1px var(--line)}
/* placa da NFD, tipos e status */
.plate{display:inline-block;font-family:var(--display);font-weight:700;font-size:1rem;letter-spacing:.04em;color:var(--navy);border:1.5px solid var(--navy);border-radius:var(--r-plate);padding:2px 7px 1px;font-variant-numeric:tabular-nums;background:var(--surface);line-height:1.3}
[data-tema="escuro"] .plate{color:var(--ink);border-color:#6F7DC4}
.tipo{display:inline-block;font-family:var(--display);font-weight:600;font-size:.84rem;letter-spacing:.06em;text-transform:uppercase}
.tipo-falta{color:var(--falta)}.tipo-avaria{color:var(--avaria)}.tipo-rejeicao{color:var(--rej)}
.status{display:inline-flex;align-items:center;gap:7px;font-size:.84rem;font-weight:600;padding:4px 10px 4px 8px;border-radius:999px;white-space:nowrap}
.status::before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor}
[data-tema="alto-contraste"] .status{border:2px solid currentColor}
.st-pendente{color:var(--pend);background:var(--pend-bg)}
.st-transf{color:var(--transf);background:var(--transf-bg)}
.st-devolvido{color:var(--dev);background:var(--dev-bg)}
.st-venda{color:var(--venda);background:var(--venda-bg)}
.st-arquivada{color:var(--arq);background:var(--arq-bg)}
.st-cancelada{color:var(--canc);background:var(--canc-bg)}
.late{display:inline-block;color:var(--err);background:var(--err-bg);padding:3px 8px;border-radius:6px;font-weight:700;font-variant-numeric:tabular-nums}
/* visões, chips de filtro */
.views{display:flex;gap:2px;border-bottom:1px solid var(--line)}
.view{display:inline-flex;align-items:center;gap:8px;padding:10px 14px 12px;border:0;background:transparent;font-weight:600;font-size:.9rem;color:var(--ink2);position:relative}
.view .cnt{font-size:.78rem;font-weight:500;color:var(--ink3);background:var(--surface2);padding:1px 7px;border-radius:999px;font-variant-numeric:tabular-nums}
.view.on{color:var(--ink)}
.view.on::after{content:"";position:absolute;left:10px;right:10px;bottom:-1px;height:3px;background:var(--red);border-radius:3px 3px 0 0}
.view.on .cnt{background:var(--primary);color:var(--onprimary)}
.chip{display:inline-flex;align-items:center;gap:6px;height:var(--ctl-s);padding:0 12px;border-radius:var(--r-m);border:var(--border_w) solid var(--line);background:var(--surface);font-size:.84rem;font-weight:500;color:var(--ink2)}
.chip.on{background:var(--primary);border-color:var(--primary);color:var(--onprimary)}
/* tabela */
.tw{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);overflow:hidden}
.grid{width:100%;border-collapse:separate;border-spacing:0;font-size:.875rem}
.grid th{background:var(--surface2);font-family:var(--display);font-weight:600;font-size:.78rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink3);padding:10px var(--cell-x);border-bottom:var(--border_w) solid var(--line);text-align:left;white-space:nowrap}
.grid th.num{text-align:right}
.grid th .sort{display:inline-flex;align-items:center;gap:4px;color:var(--ink)}
.grid td{padding:0 var(--cell-x);height:var(--row);border-bottom:1px solid var(--line2);white-space:nowrap;vertical-align:middle}
.grid tbody tr:hover td{background:var(--surface2)}
.grid tr.sel td{background:var(--sel)}
.grid tr:last-child td{border-bottom:0}
.forn{display:block;font-weight:600}
.sub{display:block;font-size:.78rem;color:var(--ink3);font-variant-numeric:tabular-nums}
[data-densidade="compacta"] .sub{display:none}
/* avisos */
.toast{display:flex;align-items:flex-start;gap:12px;width:380px;padding:14px 16px;border-radius:var(--r-l);background:var(--surface);border:var(--border_w) solid var(--line);box-shadow:0 16px 40px -12px rgba(var(--shadow),.32)}
.toast .ti{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;flex:none}
.toast.ok .ti{background:var(--ok-bg);color:var(--ok)}
.toast.err .ti{background:var(--err-bg);color:var(--err)}
.toast strong{display:block;font-size:.9rem}
.toast span{display:block;font-size:.84rem;color:var(--ink2);margin-top:2px;line-height:1.45}
.alert{display:flex;gap:12px;padding:12px 14px;border-radius:var(--r-m);font-size:.875rem;line-height:1.5}
.alert .i{margin-top:1px}
.alert.warn{background:var(--warn-bg);color:var(--warn)}
.alert.info{background:var(--info-bg);color:var(--info)}
.alert.err{background:var(--err-bg);color:var(--err)}
[data-tema="alto-contraste"] .alert{border:2px solid currentColor}
.alert b{font-weight:700}
.banner{display:flex;align-items:center;gap:10px;padding:8px 16px;background:var(--warn-bg);color:var(--warn);font-size:.875rem;font-weight:500;border-bottom:1px solid color-mix(in srgb,var(--warn) 30%,transparent)}
.testenv{display:flex;align-items:center;justify-content:center;gap:10px;height:28px;background:repeating-linear-gradient(-45deg,#FFD400 0 14px,#111 14px 28px);color:#111;font-family:var(--display);font-weight:700;letter-spacing:.14em;font-size:.84rem}
.testenv span{background:#FFD400;padding:0 10px}
/* camadas */
.panel{background:var(--surface);border-left:var(--border_w) solid var(--line);box-shadow:-24px 0 60px -30px rgba(var(--shadow),.45)}
.modal{background:var(--surface);border-radius:var(--r-l);box-shadow:0 30px 80px -20px rgba(var(--shadow),.45);border:var(--border_w) solid var(--line)}
.pop{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);box-shadow:0 12px 32px -10px rgba(var(--shadow),.28)}
.scrim{background:rgba(10,14,38,.45)}
/* leitura */
.scan{display:flex;align-items:center;gap:12px;height:64px;padding:0 16px;border:2px solid var(--primary);border-radius:var(--r-l);background:var(--surface)}
.scan input{flex:1;border:0;outline:0;background:transparent;font-size:1.15rem;font-variant-numeric:tabular-nums;letter-spacing:.02em}
.scan .i{color:var(--primary)}
.scan-state{display:inline-flex;align-items:center;gap:6px;font-family:var(--display);font-weight:600;font-size:.84rem;letter-spacing:.08em;text-transform:uppercase;padding:3px 10px;border-radius:999px}
.scan-state.wait{background:var(--info-bg);color:var(--info)}
.reads{display:flex;flex-direction:column}
.read{display:grid;grid-template-columns:28px 1fr auto;gap:12px;align-items:center;padding:10px 4px;border-bottom:1px solid var(--line2);font-size:.875rem}
.read .ri{width:28px;height:28px;border-radius:50%;display:grid;place-items:center}
.read.ok .ri{background:var(--ok-bg);color:var(--ok)}
.read.err .ri{background:var(--err-bg);color:var(--err)}
.read.dup .ri{background:var(--warn-bg);color:var(--warn)}
.read code{font-family:var(--font);font-variant-numeric:tabular-nums;font-weight:600}
.read small{display:block;color:var(--ink3);font-size:.78rem}
/* estados */
.empty{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;padding:32px 24px}
.empty .ei{width:48px;height:48px;border-radius:12px;background:var(--surface2);display:grid;place-items:center;color:var(--ink3);margin-bottom:6px}
.empty strong{font-family:var(--display);font-size:1.15rem;text-transform:uppercase;letter-spacing:.02em}
.empty p{margin:0;color:var(--ink2);font-size:.875rem;max-width:36ch;line-height:1.5}
.skel{background:linear-gradient(90deg,var(--line2) 0%,var(--surface2) 50%,var(--line2) 100%);background-size:200% 100%;animation:sh 1.4s linear infinite;border-radius:6px;height:12px}
@keyframes sh{to{background-position:-200% 0}}
/* linha do tempo */
.tl{list-style:none;margin:0;padding:0}
.tl li{display:grid;grid-template-columns:28px 1fr;gap:12px;position:relative;padding-bottom:16px}
.tl li::before{content:"";position:absolute;left:13px;top:28px;bottom:0;width:2px;background:var(--line)}
.tl li:last-child::before{display:none}
.tl .dot{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--surface2);color:var(--ink2);border:1px solid var(--line)}
.tl .dot.red{background:var(--navy);color:#fff;border-color:var(--navy)}
.tl b{font-weight:600;font-size:.875rem}
.tl span{display:block;font-size:.8rem;color:var(--ink3);margin-top:2px}
kbd{font-family:var(--font);font-size:.75rem;color:var(--ink3);border:1px solid var(--line);border-radius:5px;padding:1px 6px;background:var(--surface)}
'''

PAGE_CSS = '''
body{background:var(--bg)}
.wrap{max-width:1360px;margin:0 auto;padding:40px 40px 80px}
.ph{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;padding-bottom:20px;border-bottom:3px solid var(--red);margin-bottom:28px}
.ph .t-display{color:var(--title)}
.ph p{margin:10px 0 0;color:var(--ink2);max-width:70ch;line-height:1.55}
.ctrls{display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:flex-end}
.ctrls .lbl{font-size:.78rem;color:var(--ink3);margin-right:-4px}
section.blk{margin-top:44px}
section.blk>h2{margin:0 0 6px}
section.blk>.lead{margin:0 0 18px;color:var(--ink2);font-size:.9375rem;line-height:1.55;max-width:80ch}
.card{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);padding:20px}
.g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}
.g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}
.row{display:flex;gap:12px;flex-wrap:wrap;align-items:center}
.stack{display:flex;flex-direction:column;gap:14px}
.cap{font-size:.78rem;color:var(--ink3);margin-top:8px}
'''


def page(title, body, extra_css='', script='', attrs=''):
    return f'''<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<style>{FONTS}{TOKENS_CSS}{BASE_CSS}{COMP_CSS}{PAGE_CSS}{extra_css}</style></head>
<body{attrs}>{body}
<script>
// Parâmetros da URL definem tema, densidade e fonte (para prévia e capturas)
// Tabela mais larga que a tela (ex.: fonte grande): primeira coluna fixa e aviso de rolagem
function cdvTabelas(){{document.querySelectorAll('.tw').forEach(t=>{{const r=t.scrollWidth>t.clientWidth+2;t.classList.toggle('rola',r);
 const h=t.previousElementSibling,tem=h&&h.classList.contains('tw-hint');if(r&&!tem){{const d=document.createElement('div');d.className='tw-hint';d.textContent='⟷ Role para o lado para ver mais colunas';t.before(d)}}if(!r&&tem)h.remove();}})}}
(function(){{const p=new URLSearchParams(location.search);const b=document.documentElement;
['tema','densidade','fonte'].forEach(k=>{{if(p.get(k))b.dataset[k]=p.get(k)}});
document.querySelectorAll('[data-set]').forEach(btn=>{{const [k,v]=btn.dataset.set.split(':');
 const sync=()=>btn.setAttribute('aria-pressed',(b.dataset[k]||btn.dataset.default)===v);
 btn.addEventListener('click',()=>{{b.dataset[k]=v;document.querySelectorAll('[data-set^="'+k+':"]').forEach(x=>x.setAttribute('aria-pressed',x===btn));setTimeout(cdvTabelas,50)}});sync();}});
cdvTabelas();addEventListener('resize',cdvTabelas);if(document.fonts)document.fonts.ready.then(cdvTabelas);
}})();
{script}
</script></body></html>'''


def controles():
    def grupo(k, opcoes, padrao):
        bts = ''.join(f'<button data-set="{k}:{v}" data-default="{padrao}">{r}</button>' for v, r in opcoes)
        return f'<div class="seg ctl-seg" role="group" aria-label="{k}">{bts}</div>'
    return ('<div class="ctrls">'
            + grupo('tema', [('claro', 'Claro'), ('escuro', 'Escuro'), ('alto-contraste', 'Alto contraste')], 'claro')
            + grupo('densidade', [('confortavel', 'Confortável'), ('compacta', 'Compacta')], 'confortavel')
            + grupo('fonte', [('pequena', 'A−'), ('normal', 'A'), ('grande', 'A+')], 'normal')
            + '</div>')


# Revisão de acessibilidade (rodada 7): regras que valem para todas as telas
A11Y_CSS = '''
[data-tema="alto-contraste"] .tag,[data-tema="alto-contraste"] .status{border:1.5px solid currentColor}
[data-tema="alto-contraste"] .alert{border:2px solid currentColor;color:var(--ink)}
[data-tema="alto-contraste"] .alert .i{color:currentColor}
[data-tema="alto-contraste"] .btn[disabled]{opacity:1;background:var(--surface)!important;color:var(--ink)!important;border:2px dashed var(--ink)!important}
[data-tema="alto-contraste"] .switch .track{background:var(--surface);box-shadow:inset 0 0 0 2px var(--ink)}
[data-tema="alto-contraste"] .switch .track::after{background:var(--ink);box-shadow:none}
[data-tema="alto-contraste"] .switch.on .track{background:var(--primary);box-shadow:none}
[data-tema="alto-contraste"] .switch.on .track::after{background:#fff}
.tw{overflow-x:auto}
.tw.rola th:first-child,.tw.rola td:first-child{position:sticky;left:0;z-index:1;background:var(--surface)}
.tw-hint{display:flex;justify-content:flex-end;align-items:center;gap:6px;font-size:.8rem;font-weight:600;color:var(--info);margin:0 0 6px}
:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
[data-fonte="grande"] .emp{grid-template-columns:1fr}
'''

CTRL_CSS = A11Y_CSS + '.ctl-seg button[aria-pressed="true"]{background:var(--primary);color:var(--onprimary)}'

# ═════════════════════════════ 1. FUNDAMENTOS ═════════════════════════════


def lum(h):
    h = h.lstrip('#')
    r, g, b = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)


def cr(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True)
    return (la + 0.05) / (lb + 0.05)


def painel_tema(nome, t):
    rotulo = {'claro': 'Claro', 'escuro': 'Escuro', 'alto-contraste': 'Alto contraste'}[nome]

    def sw(cor, nomecor, sobre=None):
        txt = '#FFFFFF' if lum(cor) < .35 else '#11173A'
        c = f'{cr(cor, sobre):.1f}:1' if sobre else ''
        return (f'<div class="sw"><div class="sw-c" style="background:{cor};color:{txt}">{c}</div>'
                f'<div class="sw-n">{nomecor}</div><div class="sw-h">{cor.upper()}</div></div>')

    neutros = (sw(t['bg'], 'Fundo') + sw(t['surface'], 'Superfície') + sw(t['line'], 'Borda') +
               sw(t['ink'], 'Texto', t['surface']) + sw(t['ink2'], 'Texto 2', t['surface']) + sw(t['ink3'], 'Texto 3', t['surface']))
    marca = sw(t['navy'], 'Marinho (menu)') + sw(t['primary'], 'Ação principal') + sw(t['red'], 'Vermelho (marca)')
    status = ''.join(
        f'<span class="status st-{c}">{n}</span>' for c, n in
        [('pendente', 'Pendente'), ('transf', 'Em Transferência'), ('devolvido', 'Devolvido'), ('venda', 'Venda'),
         ('arquivada', 'Arquivada'), ('cancelada', 'Cancelada')])
    tipos = ''.join(f'<span class="tipo tipo-{c}">{n}</span>' for c, n in [('falta', 'Falta'), ('avaria', 'Avaria'), ('rejeicao', 'Rejeição')])
    sem = ''.join(f'<div class="alert {c}">{icon(i, 16)}<span><b>{n}.</b> {txt}</span></div>' for c, i, n, txt in [
        ('info', 'info', 'Informação', 'Consulta ao Meu DANFE em andamento.'),
        ('warn', 'triangle-alert', 'Atenção', 'NFD já tem e-mail enviado.'),
        ('err', 'circle-x', 'Erro', 'Meu DANFE sem saldo.')])
    return f'''<div class="tp" data-tema="{nome}">
  <div class="tp-head"><span class="t-h3">{rotulo}</span><span class="t-caption">contraste do texto sobre a superfície</span></div>
  <div class="t-label">Marca</div><div class="sws">{marca}</div>
  <div class="t-label">Neutros</div><div class="sws">{neutros}</div>
  <div class="t-label">Status da nota e da transferência</div><div class="row">{status}</div>
  <div class="t-label">Tipo de nota</div><div class="row" style="gap:18px">{tipos}<span class="plate">3.199.447</span><span class="late">57 d</span></div>
  <div class="t-label">Mensagens</div><div class="stack" style="gap:8px">{sem}</div>
</div>'''


def fundamentos():
    temas = ''.join(painel_tema(n, t) for n, t in TEMAS.items())
    acentos = [('Marinho Transben (padrão)', '#17215A'), ('Azul', '#2846A8'), ('Verde', '#1C6E37'), ('Vinho', '#7A1F3D'), ('Grafite', '#2E3342')]
    acc = ''.join(f'''<div class="acc" style="--primary:{c};--primary2:{c}">
      <div class="row" style="gap:8px"><button class="btn btn-primary btn-sm">{icon("scan-barcode", 16)}Novo lançamento</button><span class="chip on">Pendente</span></div>
      <div class="cap">{n} · {c} · contraste {cr("#FFFFFF", c):.1f}:1</div></div>''' for n, c in acentos)
    tipos = [('Título de página', 't-display', 'Barlow Condensed 700 · 40/40 · maiúsculas', 'Notas'),
             ('Título de seção', 't-h2', 'Barlow Condensed 700 · 28/31 · maiúsculas', 'Transferências do dia'),
             ('Subtítulo', 't-h3', 'Barlow Condensed 600 · 20/24 · maiúsculas', 'Dados da NFD'),
             ('Número de destaque', 't-number', 'Barlow 600 · 32 · algarismos tabulares', 'R$ 486.312,40'),
             ('Texto', 't-body', 'Barlow 400 · 15/22', 'Lançamento de NFDs, transferências para as filiais e devolução aos fornecedores.'),
             ('Texto menor', 't-small', 'Barlow 400 · 14/20', 'Têxtil Vale Azul Ltda · 11.222.333/0001-81 · Filial 3'),
             ('Rótulo de tabela', 't-label', 'Barlow Condensed 600 · 12,5 · espaçado', 'Parada há'),
             ('Legenda', 't-caption', 'Barlow 400 · 12,5', 'Atualizado há 2 minutos')]
    tip = ''.join(f'<div class="ty"><div class="ty-m"><b>{n}</b><span>{m}</span></div><div class="{c}">{ex}</div></div>' for n, c, m, ex in tipos)
    esp = ''.join(f'<div class="spc"><span style="width:{v}px"></span><b>{v}</b></div>' for v in [4, 8, 12, 16, 20, 24, 32, 40, 48, 64])

    def mini(dens):
        rows = [(3184052, 'Avaria', 'Têxtil Vale Azul Ltda', 57, 18240.50, 'pendente', 'Pendente'),
                (3191402, 'Avaria', 'Fiação Itajaí S.A.', 36, 1985.40, 'transf', 'Em Transferência'),
                (3195530, 'Avaria', 'Cerâmica Alto Vale', 27, 9874.30, 'pendente', 'Pendente')]
        tr = ''.join(f'<tr><td><span class="plate">{num(a)}</span></td><td><span class="tipo tipo-avaria">{b}</span></td>'
                     f'<td><span class="forn">{c}</span><span class="sub">11.222.333/0001-81 · F3</span></td>'
                     f'<td class="num">{"<span class=late>"+str(d)+" d</span>" if d > 30 else str(d)+" d"}</td><td class="num">{brl(e)}</td>'
                     f'<td><span class="status st-{f}">{g}</span></td></tr>' for a, b, c, d, e, f, g in rows)
        return (f'<div data-densidade="{dens}"><div class="tw"><table class="grid"><thead><tr><th>NFD</th><th>Tipo</th><th>Fornecedor</th>'
                f'<th class="num">Parada há</th><th class="num">Valor</th><th>Status</th></tr></thead><tbody>{tr}</tbody></table></div>'
                f'<div class="row" style="margin-top:12px"><button class="btn btn-primary">Salvar</button><button class="btn btn-secondary">Cancelar</button>'
                f'<div class="input" style="width:220px">{icon("search", 16)}<input placeholder="Buscar"></div></div></div>')
    css = CTRL_CSS + '''
.tps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.tp{background:var(--bg);color:var(--ink);border-radius:var(--r-l);padding:18px;display:flex;flex-direction:column;gap:10px;border:1px solid var(--line)}
.tp-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding-bottom:8px;border-bottom:1px solid var(--line)}
.tp .t-label{margin-top:6px}
.sws{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.sw-c{height:44px;border-radius:8px;border:1px solid rgba(0,0,0,.08);display:flex;align-items:flex-end;justify-content:flex-end;padding:4px 6px;font-size:.72rem;font-weight:600;font-variant-numeric:tabular-nums}
.sw-n{font-size:.78rem;font-weight:600;margin-top:5px}
.sw-h{font-size:.72rem;color:var(--ink3);font-variant-numeric:tabular-nums}
.accs{display:grid;grid-template-columns:repeat(5,1fr);gap:16px}
.ty{display:grid;grid-template-columns:260px 1fr;gap:24px;align-items:baseline;padding:14px 0;border-bottom:1px solid var(--line2)}
.ty:last-child{border-bottom:0}
.ty-m b{display:block;font-size:.875rem}.ty-m span{display:block;font-size:.78rem;color:var(--ink3);margin-top:2px}
.spc{display:flex;align-items:center;gap:12px;margin:6px 0}
.spc span{display:block;height:12px;background:var(--navy);border-radius:2px}
[data-tema="escuro"] .spc span{background:var(--blue)}
.spc b{font-size:.78rem;color:var(--ink3);font-variant-numeric:tabular-nums}
.dens{display:grid;grid-template-columns:220px minmax(0,1fr);gap:20px;align-items:start}
.rad{display:flex;gap:16px;flex-wrap:wrap}
.rad div{width:110px;height:72px;background:var(--surface2);border:1.5px solid var(--navy);display:flex;align-items:flex-end;padding:6px 8px;font-size:.78rem;font-weight:600}
.elv{display:grid;grid-template-columns:repeat(3,1fr);gap:24px}
.elv div{background:var(--surface);border-radius:var(--r-l);padding:18px;font-size:.875rem;min-height:96px}
.elv b{display:block;margin-bottom:4px}
.mot{width:100%;border-collapse:collapse;font-size:.875rem}
.mot td,.mot th{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line2)}
.mot th{font-family:var(--display);font-weight:600;font-size:.78rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink3)}
'''
    body = f'''<div class="wrap">
<div class="ph"><div><div class="t-display">Fundamentos</div><p>Rodada 2 · direção Frota. Cores nos três temas, cor de destaque do usuário, tipografia, espaçamento, densidade, formas, elevação e movimento.</p></div>{controles()}</div>

<section class="blk"><h2 class="t-h2">Cores e temas</h2>
<p class="lead">Os três temas lado a lado. Todos os textos passam no contraste mínimo AA (4,5:1). O vermelho é só da marca (faixas e aba ativa); erros e atrasos usam outro tom. Status e tipos têm sempre texto; no alto contraste, ganham borda.</p>
<div class="tps">{temas}</div></section>

<section class="blk"><h2 class="t-h2">Cor de destaque do usuário</h2>
<p class="lead">Cada pessoa pode trocar a cor de ação (botão principal, filtro ativo, foco). O marinho Transben é o padrão. O sistema só aceita cores com contraste suficiente com o texto branco e gera as variações sozinho; o Admin pode travar a cor para todos.</p>
<div class="card"><div class="accs">{acc}</div></div></section>

<section class="blk"><h2 class="t-h2">Tipografia</h2>
<p class="lead">Barlow Condensed para títulos e rótulos (o letreiro do caminhão); Barlow para textos e números, sempre com algarismos tabulares para alinhar valores. Os tamanhos crescem ou diminuem juntos com a preferência de fonte (A−, A, A+).</p>
<div class="card">{tip}</div></section>

<section class="blk"><h2 class="t-h2">Espaçamento e densidade</h2>
<p class="lead">Escala de 4 em 4 px. Duas densidades: na compacta, linhas de tabela caem de 56 para 40 px, campos de 40 para 34 px, e a segunda linha de informação (CNPJ, filial) some para caber mais notas na tela.</p>
<div class="dens"><div class="card"><div class="t-label" style="margin-bottom:10px">Escala</div>{esp}</div>
<div class="stack"><div class="card"><div class="t-label" style="margin-bottom:10px">Confortável</div>{mini("confortavel")}</div>
<div class="card"><div class="t-label" style="margin-bottom:10px">Compacta</div>{mini("compacta")}</div></div></div></section>

<section class="blk"><h2 class="t-h2">Formas e elevação</h2>
<p class="lead">Cantos pequenos e retos, como chapa de baú. Cada elemento tem <b>borda ou sombra</b>, nunca as duas: superfícies do dia a dia usam borda; camadas por cima (menus, painéis, janelas) usam sombra.</p>
<div class="g2"><div class="card"><div class="rad"><div style="border-radius:5px">Placa · 5</div><div style="border-radius:6px">Chip · 6</div><div style="border-radius:8px">Controle · 8</div><div style="border-radius:12px">Painel · 12</div></div></div>
<div class="card" style="background:var(--bg)"><div class="elv"><div style="border:1px solid var(--line)"><b>Plano</b>Tabelas, cartões, campos. Só borda.</div><div class="pop" style="border:0"><b>Flutuante</b>Menus, busca rápida, notificações.</div><div class="modal" style="border:0"><b>Sobreposto</b>Painel lateral e janelas.</div></div></div></div></section>

<section class="blk"><h2 class="t-h2">Movimento</h2>
<p class="lead">Animação só para mudar de estado, selecionar, confirmar ou carregar. Com "animações reduzidas" (ou a preferência do sistema operacional), tudo fica instantâneo.</p>
<div class="card"><table class="mot"><thead><tr><th>Uso</th><th>Duração</th><th>Curva</th></tr></thead><tbody>
<tr><td>Passar o mouse, pressionar</td><td>120 ms</td><td>saída suave</td></tr>
<tr><td>Mudança de estado (selecionar linha, abrir filtro)</td><td>200 ms</td><td>saída suave</td></tr>
<tr><td>Painel lateral, janela, menu oculto abrindo</td><td>300 ms</td><td>saída suave</td></tr>
<tr><td>Menu oculto: espera para abrir (lateral / topo)</td><td>150 ms / 250 ms</td><td>—</td></tr>
<tr><td>Menu oculto: espera para fechar</td><td>300 ms</td><td>—</td></tr>
<tr><td>Leitura de código certa / errada</td><td>Lampejo de 400 ms + som</td><td>—</td></tr>
</tbody></table></div></section>
</div>'''
    return page('Rodada 2 · Fundamentos', body, css)


# ═════════════════════════════ 2. COMPONENTES ═════════════════════════════
def componentes():
    css = CTRL_CSS + '''
.demo-shell{position:relative;height:420px;border-radius:var(--r-l);overflow:hidden;border:var(--border_w) solid var(--line);background:var(--bg)}
.demo-shell .panel{position:absolute;top:0;right:0;bottom:0;width:420px;padding:20px 22px;overflow:auto}
.demo-shell .scrim{position:absolute;inset:0}
.ph-row{display:flex;justify-content:space-between;align-items:center;gap:10px}
.kv{display:grid;grid-template-columns:120px 1fr;gap:6px 12px;font-size:.875rem;margin-top:14px}
.kv dt{color:var(--ink3)}.kv dd{margin:0;font-weight:500}
.cmdk{width:560px}
.cmdk .q{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--line);font-size:1rem}
.cmdk .q input{border:0;outline:0;background:transparent;flex:1}
.cmdk .grp{padding:8px 8px}
.cmdk .grp .t-label{padding:6px 8px}
.cmdk .it{display:flex;align-items:center;gap:10px;padding:9px 8px;border-radius:8px;font-size:.9rem}
.cmdk .it.on{background:var(--sel)}
.cmdk .it small{margin-left:auto;color:var(--ink3);font-size:.78rem}
.notif{width:380px}
.notif .nh{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;border-bottom:1px solid var(--line)}
.notif .ni{display:grid;grid-template-columns:8px 1fr;gap:12px;padding:12px 16px;border-bottom:1px solid var(--line2);font-size:.875rem;line-height:1.45}
.notif .ni i{width:8px;height:8px;border-radius:50%;background:var(--red);margin-top:6px}
.notif .ni.read i{background:transparent}
.notif .ni small{display:block;color:var(--ink3);font-size:.78rem;margin-top:2px}
.flash-ok{animation:flok 1.6s var(--ease) infinite}
@keyframes flok{0%,60%,100%{box-shadow:0 0 0 0 transparent}10%{box-shadow:0 0 0 6px color-mix(in srgb,var(--ok) 35%,transparent)}}
'''
    toast = (f'<div class="toast ok"><div class="ti">{icon("check", 16)}</div><div><strong>E-mail enviado</strong><span>3 NFDs de Têxtil Vale Azul Ltda para 4 destinatários.</span></div></div>'
             f'<div class="toast err"><div class="ti">{icon("x", 16)}</div><div><strong>Não foi possível consultar a nota</strong><span>Meu DANFE sem saldo. Recarregue a conta ou envie o XML manualmente.</span></div></div>')
    body = f'''<div class="wrap">
<div class="ph"><div><div class="t-display">Componentes</div><p>Rodada 2 · direção Frota. Use os botões ao lado para ver tudo nos três temas, nas duas densidades e nos três tamanhos de fonte.</p></div>{controles()}</div>

<section class="blk"><h2 class="t-h2">Botões</h2>
<p class="lead">Um botão principal por área. Vermelho não é usado em botão: ações perigosas têm o próprio tom de erro e sempre pedem confirmação.</p>
<div class="card stack">
<div class="row"><button class="btn btn-primary">{icon("scan-barcode", 16)}Novo lançamento</button><button class="btn btn-secondary">{icon("download", 16)}Exportar</button><button class="btn btn-ghost">Cancelar</button><button class="btn btn-danger">{icon("trash-2", 16)}Excluir</button><button class="btn btn-primary is-loading">Enviando</button><button class="btn btn-primary" disabled>Enviar e-mail</button></div>
<div class="row"><button class="btn btn-primary btn-sm">Salvar</button><button class="btn btn-secondary btn-sm">{icon("truck", 16)}Programar transferência</button><button class="icon-btn" aria-label="Mais ações">{icon("ellipsis")}</button><button class="icon-btn" aria-label="Colunas">{icon("columns-3")}</button></div>
</div></section>

<section class="blk"><h2 class="t-h2">Campos</h2>
<p class="lead">Rótulo sempre visível acima do campo. O erro aparece embaixo, dizendo o que houve e o que fazer.</p>
<div class="card"><div class="g3">
<div class="field"><label>Motorista</label><div class="input"><input value="Carlos Eduardo"></div></div>
<div class="field"><label>Valor do frete</label><div class="input"><span class="prefix">R$</span><input class="num" value="1.250,00" style="text-align:left"></div></div>
<div class="field"><label>Data de agendamento</label><div class="input">{icon("calendar", 16)}<input value="15/10/2026"></div></div>
<div class="field"><label>Filial</label><div class="input"><select><option>Filial 3 – Brusque</option></select></div><span class="hint">Pré-preenchida com a filial do fornecedor.</span></div>
<div class="field"><label>Placa ou nº da frota</label><div class="input is-error"><input value="ABC-12"></div><span class="hint err">Placa incompleta. Use o formato ABC-1D23 ou o nº da frota.</span></div>
<div class="field"><label>Fornecedor</label><div class="input is-disabled"><input value="Têxtil Vale Azul Ltda" disabled></div><span class="hint">Vem do XML da NFD.</span></div>
<div class="field" style="grid-column:span 2"><label>E-mails de contato</label><div class="chips-in"><span class="mchip">logistica@valeazul.com.br<button aria-label="Remover">{icon("x", 12)}</button></span><span class="mchip">compras@valeazul.com.br<button aria-label="Remover">{icon("x", 12)}</button></span><input style="border:0;outline:0;background:transparent;flex:1;min-width:120px;height:28px" placeholder="Adicionar e-mail"></div></div>
<div class="field"><label>Observações</label><textarea class="ta">Caixas com lacre rompido.</textarea></div>
</div>
<div class="row" style="margin-top:20px;gap:28px"><label class="check"><input type="checkbox" checked>Incluir contatos do fornecedor em cópia</label><label class="check"><input type="radio" name="r" checked>Enviar agora</label><label class="check"><input type="radio" name="r">Agendar</label><span class="switch on"><span class="track"></span>Alerta de nota parada</span>
<div class="seg"><button class="on">{icon("table-2", 16)}Tabela</button><button>{icon("square-kanban", 16)}Quadro</button></div></div>
</div></section>

<section class="blk"><h2 class="t-h2">Leitura de código</h2>
<p class="lead">O campo de leitura fica sempre em foco no lançamento e na conferência. Cada leitura dá retorno imediato (cor, ícone, som e vibração conforme a preferência) e o campo já fica pronto para a próxima.</p>
<div class="g2"><div class="card stack">
<div class="scan flash-ok">{icon("scan-barcode", 24)}<input placeholder="Leia o DANFE ou digite a chave" aria-label="Leitura de código"><span class="scan-state wait">Aguardando</span><button class="icon-btn" aria-label="Usar câmera">{icon("camera")}</button></div>
<div class="reads">
<div class="read ok"><div class="ri">{icon("check", 16)}</div><div><code>4226 0979 3794 9100 2399 5500 1003 1994 4711 7439 9813</code><small>NFD 3.199.447 · Avaria · Têxtil Vale Azul Ltda</small></div><span class="tipo tipo-avaria">Avaria</span></div>
<div class="read dup"><div class="ri">{icon("copy", 16)}</div><div><code>4226 0979 3794 9100 2399 5500 1003 1977 6913 7771 4920</code><small>Já lida nesta lista · ignorada</small></div><span class="t-caption">Repetida</span></div>
<div class="read err"><div class="ri">{icon("x", 16)}</div><div><code>4226 0979 3794 9100 2399 5500 1003 1984 0521 0001 2203</code><small>Esta NFD já foi lançada em 02/10 por Ana Souza</small></div><a href="#" class="t-small" style="color:var(--info);font-weight:600">Ver nota</a></div>
</div></div>
<div class="card stack"><div class="t-label">Conferência · contagem por item</div>
<div class="tw"><table class="grid"><thead><tr><th>Produto</th><th class="num">Esperado</th><th class="num">Lido</th><th>Situação</th></tr></thead><tbody>
<tr><td><span class="forn">Escorredor louças 41 cm</span><span class="sub">445612-1 · 6 PC por caixa</span></td><td class="num">60</td><td class="num">60</td><td><span class="status st-devolvido">Conferido</span></td></tr>
<tr><td><span class="forn">Jogo de cama queen 3 pçs</span><span class="sub">900002-5 · 3 PC por caixa</span></td><td class="num">225</td><td class="num">219</td><td><span class="status st-cancelada">Falta 6</span></td></tr>
<tr><td><span class="forn">Toalha banho 70×140</span><span class="sub">Código novo · vincular ao item</span></td><td class="num">—</td><td class="num">12</td><td><span class="status st-venda">Vincular</span></td></tr>
</tbody></table></div>
<div class="alert warn">{icon("wifi-off", 16)}<span><b>Sem internet.</b> 8 leituras guardadas neste aparelho; serão enviadas quando a conexão voltar.</span></div>
</div></div></section>

<section class="blk"><h2 class="t-h2">Placa, tipos e status</h2>
<div class="card stack">
<div class="row" style="gap:20px"><span class="plate">3.199.447</span><span class="tipo tipo-falta">Falta</span><span class="tipo tipo-avaria">Avaria</span><span class="tipo tipo-rejeicao">Rejeição</span><span class="late">57 d</span></div>
<div class="row"><span class="status st-pendente">Pendente</span><span class="status st-transf">Em Transferência</span><span class="status st-devolvido">Devolvido</span><span class="status st-venda">Venda</span><span class="status st-arquivada">Arquivada</span><span class="status st-cancelada">Cancelada</span></div>
<div class="t-caption">Nomes e cores de status e tipo são editáveis no Admin. O sistema confere o contraste antes de salvar.</div>
</div></section>

<section class="blk"><h2 class="t-h2">Visões, filtros e tabela</h2>
<div class="card stack">
<div class="views"><button class="view">Todas<span class="cnt">312</span></button><button class="view on">Pendentes<span class="cnt">128</span></button><button class="view">Paradas<span class="cnt">17</span></button><button class="view">Avarias · Filial 3<span class="cnt">41</span></button></div>
<div class="row"><button class="chip on">Status: Pendente ×</button><button class="chip">Tipo: todos {icon("chevron-down", 14)}</button><button class="chip">Fornecedor {icon("chevron-down", 14)}</button><button class="chip">Entrada: últimos 90 dias {icon("chevron-down", 14)}</button></div>
<div class="tw"><table class="grid"><thead><tr><th style="width:40px"><input type="checkbox" aria-label="Todas"></th><th>NFD</th><th>Tipo</th><th>Fornecedor</th><th class="num"><span class="sort">Parada há {icon("arrow-down", 14)}</span></th><th class="num">Valor</th><th>Status</th></tr></thead><tbody>
<tr class="sel"><td><input type="checkbox" checked aria-label="Selecionar"></td><td><span class="plate">3.184.052</span></td><td><span class="tipo tipo-avaria">Avaria</span></td><td><span class="forn">Têxtil Vale Azul Ltda</span><span class="sub">11.222.333/0001-81 · F3</span></td><td class="num"><span class="late">57 d</span></td><td class="num">{brl(18240.50)}</td><td><span class="status st-pendente">Pendente</span></td></tr>
<tr><td><input type="checkbox" aria-label="Selecionar"></td><td><span class="plate">3.186.117</span></td><td><span class="tipo tipo-rejeicao">Rejeição</span></td><td><span class="forn">Metalúrgica Serra Leste</span><span class="sub">22.333.444/0001-81 · F1</span></td><td class="num"><span class="late">48 d</span></td><td class="num">{brl(41892)}</td><td><span class="status st-pendente">Pendente</span></td></tr>
<tr><td><input type="checkbox" aria-label="Selecionar"></td><td><span class="plate">3.191.402</span></td><td><span class="tipo tipo-avaria">Avaria</span></td><td><span class="forn">Fiação Itajaí S.A.</span><span class="sub">44.555.666/0001-81 · F2</span></td><td class="num">36 d</td><td class="num">{brl(1985.40)}</td><td><span class="status st-transf">Em Transferência</span></td></tr>
</tbody></table></div></div></section>

<section class="blk"><h2 class="t-h2">Avisos</h2>
<div class="g2"><div class="card stack">{toast}</div>
<div class="card stack" style="padding:0;overflow:hidden">
<div class="banner">{icon("megaphone", 16)}<span><b>Aviso geral:</b> sistema em manutenção hoje às 18h por 15 minutos.</span></div>
<div class="testenv"><span>AMBIENTE DE TESTES</span></div>
<div style="padding:16px" class="stack">
<div class="alert warn">{icon("triangle-alert", 16)}<span><b>Fornecedor novo.</b> Têxtil Vale Azul Ltda foi criado a partir da NFD e está com o cadastro incompleto: falta a filial e os e-mails.</span></div>
<div class="alert info">{icon("info", 16)}<span>Esta NFD já tem e-mail enviado em 18/09 às 14:32.</span></div>
</div></div></div></section>

<section class="blk"><h2 class="t-h2">Camadas</h2>
<p class="lead">O detalhe da nota abre num painel lateral por cima da lista (ou em janela ou página, conforme a preferência). Ações destrutivas pedem confirmação dizendo o que vai acontecer.</p>
<div class="g2">
<div class="demo-shell"><div class="scrim"></div><div class="panel">
<div class="ph-row"><span class="plate">3.199.447</span><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>
<div class="t-h3" style="margin-top:12px">Têxtil Vale Azul Ltda</div>
<div class="row" style="margin-top:8px"><span class="tipo tipo-avaria">Avaria</span><span class="status st-pendente">Pendente</span></div>
<dl class="kv"><dt>NF de origem</dt><dd>21.005 · 100% devolvido</dd><dt>Entrada</dt><dd>18/09/2026 · parada há 20 dias</dd><dt>Volumes</dt><dd>75 caixas · 234,0 kg · 2 pallets</dd><dt>Valor</dt><dd>{brl(11283.75)}</dd><dt>Motivo</dt><dd>Devolução – produto trocado</dd></dl>
<div class="t-label" style="margin-top:18px;margin-bottom:10px">Linha do tempo</div>
<ul class="tl"><li><span class="dot">{icon("mail", 14)}</span><div><b>E-mail de NFD enviado</b><span>18/09 · 14:32 · Ana Souza</span></div></li><li><span class="dot">{icon("scan-barcode", 14)}</span><div><b>NFD lançada</b><span>18/09 · 14:20 · Ana Souza · 4 fotos</span></div></li></ul>
</div></div>
<div class="demo-shell" style="display:grid;place-items:center"><div class="scrim"></div><div class="modal" style="position:relative;width:440px;padding:24px">
<div class="t-h3">Cancelar transferência TR-000123?</div>
<p class="t-body" style="color:var(--ink2);margin:10px 0 0">As 3 NFDs voltam para <b>Pendente</b> e um aviso de cancelamento é enviado na mesma conversa de e-mail da transferência.</p>
<div class="field" style="margin-top:16px"><label>Motivo</label><div class="input"><input value="Caminhão indisponível"></div></div>
<div class="row" style="justify-content:flex-end;margin-top:20px"><button class="btn btn-ghost">Voltar</button><button class="btn btn-danger">Cancelar transferência</button></div>
</div></div></div></section>

<section class="blk"><h2 class="t-h2">Busca rápida e notificações</h2>
<div class="g2"><div class="pop cmdk"><div class="q">{icon("search")}<input value="vale azul"><kbd>Esc</kbd></div>
<div class="grp"><div class="t-label">Notas</div><div class="it on"><span class="plate">3.199.447</span>Avaria · Têxtil Vale Azul Ltda<small>Pendente</small></div><div class="it"><span class="plate">3.184.052</span>Avaria · Têxtil Vale Azul Ltda<small>Pendente</small></div></div>
<div class="grp" style="border-top:1px solid var(--line2)"><div class="t-label">Fornecedores</div><div class="it">{icon("building-2", 16)}Têxtil Vale Azul Ltda<small>11.222.333/0001-81</small></div></div></div>
<div class="pop notif"><div class="nh"><span class="t-h3">Notificações</span><button class="btn btn-ghost btn-sm">Marcar todas como lidas</button></div>
<div class="ni"><i></i><div><b>Bruno Lima</b> mencionou você na NFD 3.184.052<small>há 5 min</small></div></div>
<div class="ni"><i></i><div>17 notas paradas há mais de 30 dias<small>hoje · 08:00</small></div></div>
<div class="ni read"><i></i><div>Entrega da TR-000118 confirmada pela Filial 3 via link<small>ontem · 16:42</small></div></div></div></div></section>

<section class="blk"><h2 class="t-h2">Estados</h2>
<div class="g3">
<div class="card"><div class="empty"><div class="ei">{icon("inbox", 22)}</div><strong>Nenhuma nota pendente</strong><p>Tudo devolvido por aqui. Novas NFDs aparecem assim que forem lançadas.</p><button class="btn btn-primary btn-sm" style="margin-top:8px">{icon("scan-barcode", 16)}Novo lançamento</button></div></div>
<div class="card stack"><div class="t-label">Carregando</div><div class="skel" style="width:60%"></div><div class="skel"></div><div class="skel" style="width:80%"></div><div class="skel" style="width:70%"></div><div class="skel" style="width:90%"></div></div>
<div class="card"><div class="empty"><div class="ei">{icon("lock", 22)}</div><strong>Sem permissão</strong><p>Seu cargo não permite programar transferências. Fale com o administrador do sistema.</p></div></div>
</div></section>
</div>'''
    return page('Rodada 2 · Componentes', body, css)


# ═════════════════════════════ 3. ESTRUTURA ═════════════════════════════
NAV = [('Operação', [('scan-barcode', 'Lançamento', None), ('inbox', 'Notas', '128'), ('truck', 'Transferências', '24'), ('clipboard-check', 'Conferência', None)]),
       ('Gestão', [('layout-dashboard', 'Dashboard', None), ('file-text', 'Relatórios', None)]),
       ('Cadastros', [('building-2', 'Fornecedores', '3'), ('users', 'Filiais e comerciais', None)]),
       ('Sistema', [('settings', 'Painel Admin', None)])]
FAV = [('star', 'Avarias · Filial 3')]


def nav_items():
    out = '<div class="nav-group nav-fav"><div class="nav-label">Favoritos</div>' + ''.join(
        f'<a class="nav-item" href="#" title="{n}">{icon(i)}<span class="nav-text">{n}</span></a>' for i, n in FAV) + '</div>'
    for g, itens in NAV:
        out += f'<div class="nav-group"><div class="nav-label">{g}</div>'
        for ic, n, b in itens:
            a = ' is-active' if n == 'Notas' else ''
            out += (f'<a class="nav-item{a}" href="#" title="{n}"{" aria-current=page" if a else ""}>{icon(ic)}<span class="nav-text">{n}</span>'
                    f'{f"<span class=nav-count>{b}</span>" if b else ""}</a>')
        out += '</div>'
    return out


def conteudo():
    rows = [(3184052, 'avaria', 'Avaria', 'Têxtil Vale Azul Ltda', '11.222.333/0001-81 · F3', 57, 18240.50, 'pendente', 'Pendente'),
            (3186117, 'rejeicao', 'Rejeição', 'Metalúrgica Serra Leste', '22.333.444/0001-81 · F1', 48, 41892.00, 'pendente', 'Pendente'),
            (3191402, 'avaria', 'Avaria', 'Fiação Itajaí S.A.', '44.555.666/0001-81 · F2', 36, 1985.40, 'transf', 'Em Transferência'),
            (3195530, 'avaria', 'Avaria', 'Cerâmica Alto Vale', '66.777.888/0001-81 · F4', 27, 9874.30, 'pendente', 'Pendente'),
            (3199447, 'avaria', 'Avaria', 'Têxtil Vale Azul Ltda', '11.222.333/0001-81 · F3', 20, 11283.75, 'pendente', 'Pendente'),
            (3202880, 'rejeicao', 'Rejeição', 'Fiação Itajaí S.A.', '44.555.666/0001-81 · F2', 13, 22650.90, 'pendente', 'Pendente'),
            (3206744, 'avaria', 'Avaria', 'Plásticos Rio Novo', '55.666.777/0001-81 · F1', 5, 2045.10, 'pendente', 'Pendente')]
    tr = ''.join(f'<tr><td><span class="plate">{num(a)}</span></td><td><span class="tipo tipo-{b}">{c}</span></td><td><span class="forn">{d}</span><span class="sub">{e}</span></td>'
                 f'<td class="num">{"<span class=late>"+str(f)+" d</span>" if f > 30 else str(f)+" d"}</td><td class="num">{brl(g)}</td><td><span class="status st-{h}">{i}</span></td></tr>'
                 for a, b, c, d, e, f, g, h, i in rows)
    return f'''<div class="pg"><div class="pg-head"><div><h1 class="t-display" style="margin:0;color:var(--title)">Notas</h1>
<div class="t-small" style="color:var(--ink2);margin-top:6px"><b style="color:var(--ink)">128 pendentes</b> · 17 paradas · <b style="color:var(--ink)">R$ 486.312,40</b> aguardando devolução</div></div>
<div class="row"><button class="btn btn-secondary">{icon("download", 16)}Exportar</button><button class="btn btn-primary">{icon("scan-barcode", 16)}Novo lançamento</button></div></div>
<div class="views"><button class="view">Todas<span class="cnt">312</span></button><button class="view on">Pendentes<span class="cnt">128</span></button><button class="view">Paradas<span class="cnt">17</span></button><button class="view">Em transferência<span class="cnt">24</span></button></div>
<div class="tw" style="margin-top:14px"><table class="grid"><thead><tr><th>NFD</th><th>Tipo</th><th>Fornecedor</th><th class="num">Parada há</th><th class="num">Valor</th><th>Status</th></tr></thead><tbody>{tr}</tbody></table></div></div>'''


def estrutura():
    css = CTRL_CSS + '''
.demo-ctrls{display:flex;gap:16px;flex-wrap:wrap;align-items:center;margin-bottom:14px}
.demo-ctrls .grp{display:flex;align-items:center;gap:8px}
.demo-ctrls .grp>span{font-size:.84rem;font-weight:600;color:var(--ink2)}
.demo-ctrls button[aria-pressed="true"]{background:var(--primary);color:var(--onprimary)}
.hint-bar{font-size:.84rem;color:var(--ink2);margin:0 0 14px;line-height:1.5}
/* moldura do sistema */
.shell{position:relative;width:100%;height:760px;border-radius:var(--r-l);overflow:hidden;border:var(--border_w) solid var(--line);background:var(--bg);display:grid;grid-template-columns:var(--sw,252px) minmax(0,1fr);grid-template-rows:auto 1fr;box-shadow:0 30px 70px -40px rgba(var(--shadow),.5)}
.shell .topband{grid-column:1/-1;height:4px;background:var(--red)}
.shell .side{grid-row:2;background:var(--side);color:var(--sideink);display:flex;flex-direction:column;padding:18px 12px 14px;overflow:hidden;transition:width var(--dur-slow) var(--ease),transform var(--dur-slow) var(--ease),box-shadow var(--dur-slow) var(--ease);z-index:5}
.brand{display:flex;align-items:center;gap:10px;padding:0 6px 4px;min-height:44px}
.brand img{height:30px;width:auto;background:#fff;padding:6px 8px;border-radius:6px;display:block}
.brand .tb{display:none;width:40px;height:40px;border-radius:8px;background:#fff;align-items:center;justify-content:center;overflow:hidden}
.brand .tb img{height:30px;width:auto;padding:0;background:transparent;border-radius:0}
.brand-sub{font-family:var(--display);font-weight:700;font-size:.84rem;letter-spacing:.08em;text-transform:uppercase;color:#fff;padding:12px 6px 0;white-space:nowrap}
.side nav{flex:1;overflow:auto;margin-top:4px}
.nav-group{margin-top:14px}
.nav-label{font-family:var(--display);font-weight:600;font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;color:var(--sidemut);padding:0 10px 6px;white-space:nowrap}
.nav-item{display:flex;align-items:center;gap:11px;padding:8px 10px;border-radius:8px;font-weight:500;font-size:.9rem;color:var(--sideink);text-decoration:none;white-space:nowrap;position:relative}
.nav-item .i{color:var(--sidemut)}
.nav-item:hover{background:var(--sidehover);color:#fff}
.nav-item.is-active{background:var(--sideact);color:var(--sideactink);font-weight:600}
.nav-item.is-active .i{color:var(--red)}
.nav-text{flex:1}
.nav-count{font-size:.75rem;color:var(--sidemut);font-variant-numeric:tabular-nums}
.nav-item.is-active .nav-count{color:var(--sideactink)}
.side-foot{display:flex;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.12);padding:12px 6px 0;margin-top:8px;white-space:nowrap}
.avatar{width:32px;height:32px;border-radius:50%;background:var(--red);color:#fff;display:grid;place-items:center;font-weight:700;font-size:.78rem;flex:none}
.who{flex:1;min-width:0}.who b{display:block;font-size:.84rem;color:#fff}.who span{display:block;font-size:.75rem;color:var(--sidemut)}
.side .icon-btn{color:var(--sidemut);width:32px;height:32px}
.side .icon-btn:hover{background:var(--sidehover);color:#fff}
.pin.on{color:#fff}
.main{grid-row:2;grid-column:-2/-1;display:flex;flex-direction:column;min-width:0;min-height:0}
.top{display:flex;align-items:center;gap:14px;height:60px;padding:0 24px;background:var(--surface);border-bottom:var(--border_w) solid var(--line);flex:none}
.top .search{display:flex;align-items:center;gap:10px;height:38px;padding:0 12px;border-radius:8px;background:var(--bg);color:var(--ink3);width:420px}
.top .search input{border:0;outline:0;background:transparent;flex:1;color:var(--ink)}
.top .right{margin-left:auto;display:flex;align-items:center;gap:6px}
.bell{position:relative}
.bell::after{content:"";position:absolute;top:8px;right:8px;width:7px;height:7px;border-radius:50%;background:var(--red);box-shadow:0 0 0 2px var(--surface)}
.pg{flex:1;overflow:hidden;padding:22px 24px}
.pg-head{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:14px}
/* recolhido */
.shell[data-modo="recolhido"]{--sw:76px}
.shell[data-modo="recolhido"] .side .nav-text,.shell[data-modo="recolhido"] .side .nav-count,.shell[data-modo="recolhido"] .brand-sub,.shell[data-modo="recolhido"] .nav-label,.shell[data-modo="recolhido"] .who,.shell[data-modo="recolhido"] .side-foot .icon-btn{display:none}
.shell[data-modo="recolhido"] .nav-group{border-top:1px solid rgba(255,255,255,.1);padding-top:10px}
.shell[data-modo="recolhido"] .nav-item{justify-content:center;padding:10px}
.shell[data-modo="recolhido"] .brand img.full{display:none}
.shell[data-modo="recolhido"] .brand .tb{display:flex}
.shell[data-modo="recolhido"] .side-foot{justify-content:center}
.shell[data-modo="recolhido"] .side .pin{display:none}
.shell[data-modo="recolhido"] .brand{justify-content:center}
/* oculto (lateral) */
.shell[data-pos="lateral"][data-modo="oculto"]{--sw:0px}
.shell[data-pos="lateral"][data-modo="oculto"] .side{position:absolute;left:0;top:4px;bottom:0;width:252px;transform:translateX(-100%)}
.shell[data-pos="lateral"][data-modo="oculto"].is-open .side{transform:none;box-shadow:24px 0 60px -20px rgba(0,0,0,.45)}
.hot{position:absolute;z-index:6;display:none}
.shell[data-pos="lateral"][data-modo="oculto"] .hot-l{display:block;left:0;top:4px;bottom:0;width:10px}
.hot-l::after{content:"";position:absolute;left:0;top:50%;width:4px;height:64px;margin-top:-32px;border-radius:0 4px 4px 0;background:var(--navy);opacity:.55}
/* topo */
.shell[data-pos="topo"]{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto 1fr}
.shell[data-pos="topo"] .side{display:none}
.shell[data-pos="topo"] .main{grid-row:3}
.topnav{display:none;grid-row:2;grid-column:1/-1;min-width:0;overflow:hidden;background:var(--side);color:var(--sideink);align-items:center;gap:6px;padding:0 18px;height:60px;z-index:5;transition:transform var(--dur-slow) var(--ease),box-shadow var(--dur-slow) var(--ease)}
.shell[data-pos="topo"] .topnav{display:flex}
.topnav .brand{padding:0 12px 0 0;min-height:0}
.topnav .nav-item{padding:8px 12px}
.topnav .sep{width:1px;height:24px;background:rgba(255,255,255,.14);margin:0 6px}
.topnav .end{margin-left:auto;display:flex;align-items:center;gap:8px}
.shell[data-pos="topo"][data-modo="recolhido"] .topnav{height:46px}
.shell[data-pos="topo"][data-modo="recolhido"] .topnav .nav-text{display:none}
.shell[data-pos="topo"][data-modo="recolhido"] .topnav .nav-item{padding:7px 9px}
.shell[data-pos="topo"][data-modo="recolhido"] .topnav .brand img{height:24px;padding:4px 6px}
.shell[data-pos="topo"][data-modo="oculto"] .topnav{position:absolute;left:0;right:0;top:4px;transform:translateY(-110%)}
.shell[data-pos="topo"][data-modo="oculto"].is-open .topnav{transform:none;box-shadow:0 20px 50px -20px rgba(0,0,0,.45)}
.shell[data-pos="topo"][data-modo="oculto"] .hot-t{display:block;left:0;right:0;top:4px;height:10px}
.hot-t::after{content:"";position:absolute;top:0;left:50%;width:64px;height:4px;margin-left:-32px;border-radius:0 0 4px 4px;background:var(--navy);opacity:.55}
.shell[data-pos="topo"] .top{display:none}
.topnav .search{display:flex;align-items:center;gap:8px;height:34px;padding:0 10px;border-radius:8px;background:rgba(255,255,255,.08);color:var(--sidemut);width:200px}
.topnav .search input{border:0;outline:0;background:transparent;color:#fff;flex:1;min-width:0}
.topnav .icon-btn{color:var(--sideink)}
.topnav .icon-btn:hover{background:var(--sidehover);color:#fff}
.topnav .bell::after{box-shadow:0 0 0 2px var(--side)}
.mode-note{position:absolute;right:16px;bottom:16px;z-index:7;background:var(--surface);border:var(--border_w) solid var(--line);border-radius:10px;padding:10px 12px;font-size:.8rem;color:var(--ink2);max-width:320px;line-height:1.45;box-shadow:0 12px 30px -12px rgba(var(--shadow),.35)}
/* celular */
.phones{display:flex;gap:28px;flex-wrap:wrap}
.phone{width:375px;height:740px;border-radius:28px;border:10px solid #0B0F25;overflow:hidden;position:relative;background:var(--bg);display:flex;flex-direction:column}
.phone .pt{height:56px;display:flex;align-items:center;gap:8px;padding:0 10px;background:var(--side);color:#fff;flex:none}
.phone .pt img{height:26px;background:#fff;padding:5px 7px;border-radius:6px}
.phone .pt .icon-btn{color:#fff}
.phone .band{height:3px;background:var(--red);flex:none}
.phone .pc{padding:16px;overflow:hidden;flex:1}
.mcard{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);padding:12px 14px;margin-top:10px}
.mcard .r1{display:flex;justify-content:space-between;align-items:center;gap:8px}
.mcard .r2{display:flex;justify-content:space-between;align-items:center;margin-top:8px;font-size:.875rem}
.drawer{position:absolute;inset:0;display:flex}
.drawer .dside{width:290px;background:var(--side);color:var(--sideink);padding:16px 12px;display:flex;flex-direction:column;box-shadow:24px 0 60px -20px rgba(0,0,0,.5)}
.drawer .dscrim{flex:1;background:rgba(5,8,28,.5)}
.drawer .nav-item{padding:11px 10px;font-size:1rem}
'''
    side = f'''<aside class="side" aria-label="Menu principal">
  <div class="brand"><img class="full" src="{LOGO_SRC}" alt="Transben"><span class="tb"><img src="{TB_SRC}" alt=""></span><span style="flex:1"></span><button class="icon-btn pin" aria-label="Fixar menu" title="Fixar menu (Ctrl+B)">{icon("pin", 16)}</button></div>
  <div class="brand-sub">Controle de devoluções</div>
  <nav>{nav_items()}</nav>
  <div class="side-foot"><div class="avatar">AS</div><div class="who"><b>Ana Souza</b><span>Operação · Matriz</span></div><button class="icon-btn" aria-label="Sair">{icon("log-out", 16)}</button></div>
</aside>'''
    topnav_items = ''.join(
        f'<a class="nav-item{" is-active" if n == "Notas" else ""}" href="#" title="{n}">{icon(ic)}<span class="nav-text">{n}</span></a>'
        for g, itens in NAV for ic, n, b in itens if n in ('Lançamento', 'Notas', 'Transferências', 'Conferência', 'Dashboard'))
    topnav = f'''<div class="topnav" role="navigation" aria-label="Menu principal">
  <div class="brand"><img src="{LOGO_SRC}" alt="Transben"></div>{topnav_items}<span class="sep"></span>
  <a class="nav-item" href="#" title="Mais">{icon("ellipsis")}<span class="nav-text">Mais</span></a>
  <div class="end"><label class="search">{icon("search", 16)}<input placeholder="Buscar…"><kbd style="background:transparent;color:var(--sidemut);border-color:rgba(255,255,255,.2)">Ctrl K</kbd></label>
  <button class="icon-btn bell" aria-label="Notificações">{icon("bell")}</button><button class="icon-btn pin" aria-label="Fixar menu">{icon("pin", 16)}</button><div class="avatar">AS</div></div></div>'''
    top = f'''<header class="top"><label class="search">{icon("search", 16)}<input placeholder="Buscar NFD, fornecedor, chave…"><kbd>Ctrl K</kbd></label>
<div class="right"><button class="icon-btn bell" aria-label="Notificações">{icon("bell")}</button></div></header>'''
    shell = f'''<div class="shell" id="shell" data-pos="lateral" data-modo="expandido">
  <div class="topband"></div>{side}{topnav}
  <div class="main">{top}{conteudo()}</div>
  <div class="hot hot-l" aria-hidden="true"></div><div class="hot hot-t" aria-hidden="true"></div>
  <div class="mode-note" id="note"></div>
</div>'''
    m_cards = ''.join(f'''<div class="mcard"><div class="r1"><span class="plate">{num(a)}</span><span class="status st-{s}">{sn}</span></div>
<div class="r2"><span><b>{f}</b><br><span class="tipo tipo-{t}">{tn}</span></span><span class="num"><b>{brl(v)}</b><br>{"<span class=late>"+str(d)+" d</span>" if d > 30 else str(d)+" d"}</span></div></div>'''
                      for a, t, tn, f, v, d, s, sn in [(3184052, 'avaria', 'Avaria', 'Têxtil Vale Azul', 18240.50, 57, 'pendente', 'Pendente'),
                                                       (3186117, 'rejeicao', 'Rejeição', 'Metalúrgica Serra Leste', 41892, 48, 'pendente', 'Pendente'),
                                                       (3191402, 'avaria', 'Avaria', 'Fiação Itajaí', 1985.40, 36, 'transf', 'Em Transf.'),
                                                       (3195530, 'avaria', 'Avaria', 'Cerâmica Alto Vale', 9874.30, 27, 'pendente', 'Pendente')])
    phone_top = f'<div class="pt"><button class="icon-btn" aria-label="Abrir menu">{icon("menu")}</button><img src="{LOGO_SRC}" alt="Transben"><span style="flex:1"></span><button class="icon-btn" aria-label="Buscar">{icon("search")}</button><button class="icon-btn bell" aria-label="Notificações">{icon("bell")}</button></div><div class="band"></div>'
    phones = f'''<div class="phones">
<div class="phone">{phone_top}<div class="pc"><h1 class="t-display" style="margin:0;font-size:2rem;color:var(--title)">Notas</h1><div class="t-small" style="color:var(--ink2);margin-top:4px">128 pendentes · 17 paradas</div>
<div class="row" style="margin-top:12px;gap:6px"><button class="chip on">Pendentes</button><button class="chip">Paradas</button><button class="chip">{icon("filter", 14)}Filtros</button></div>{m_cards}</div></div>
<div class="phone">{phone_top}<div class="pc"></div><div class="drawer"><div class="dside"><div class="brand"><img class="full" src="{LOGO_SRC}" alt="Transben"></div><div class="brand-sub">Controle de devoluções</div><nav style="flex:1;overflow:auto">{nav_items()}</nav><div class="side-foot"><div class="avatar">AS</div><div class="who"><b>Ana Souza</b><span>Operação · Matriz</span></div></div></div><div class="dscrim"></div></div></div>
</div>'''

    def grp(nome, chave, ops):
        return f'<div class="grp"><span>{nome}</span><div class="seg">' + ''.join(
            f'<button data-shell="{chave}:{v}">{r}</button>' for v, r in ops) + '</div></div>'
    ctrls = ('<div class="demo-ctrls">' + grp('Posição', 'pos', [('lateral', 'Lateral'), ('topo', 'Topo')]) +
             grp('Modo', 'modo', [('expandido', 'Expandido'), ('recolhido', 'Recolhido'), ('oculto', 'Oculto')]) + '</div>')
    script = r'''
const sh=document.getElementById('shell'),note=document.getElementById('note');
const p=new URLSearchParams(location.search);
if(p.get('pos'))sh.dataset.pos=p.get('pos');
if(p.get('modo'))sh.dataset.modo=p.get('modo');
if(p.get('aberto'))sh.classList.add('is-open');
const NOTES={
 'lateral:expandido':'<b>Lateral expandido.</b> Ícone e nome. Favoritos no topo; grupos com rótulo.',
 'lateral:recolhido':'<b>Lateral recolhido.</b> Só ícones (nome aparece ao passar o mouse). Mais espaço para a tabela.',
 'lateral:oculto':'<b>Lateral oculto.</b> Encoste o mouse na borda esquerda: abre em ~0,15 s, por cima do conteúdo. Ao sair, fecha em ~0,3 s. O alfinete fixa o menu; Ctrl+B abre e fecha.',
 'topo:expandido':'<b>Topo fixo.</b> Itens principais com nome; o resto em “Mais”. Busca e notificações na própria barra.',
 'topo:compacto':'',
 'topo:recolhido':'<b>Topo compacto.</b> Barra mais baixa, só ícones.',
 'topo:oculto':'<b>Topo oculto.</b> Encoste o mouse na borda de cima: desce em ~0,25 s (um pouco mais lento por causa das abas do navegador). Ao sair, sobe em ~0,3 s.'};
function sync(){document.querySelectorAll('[data-shell]').forEach(b=>{const[k,v]=b.dataset.shell.split(':');b.setAttribute('aria-pressed',sh.dataset[k]===v)});
 note.innerHTML=NOTES[sh.dataset.pos+':'+sh.dataset.modo]||'';}
document.querySelectorAll('[data-shell]').forEach(b=>b.addEventListener('click',()=>{const[k,v]=b.dataset.shell.split(':');sh.dataset[k]=v;sh.classList.remove('is-open');sync()}));
sync();
let tOpen,tClose;
function abrir(d){clearTimeout(tClose);clearTimeout(tOpen);tOpen=setTimeout(()=>sh.classList.add('is-open'),d)}
function fechar(){clearTimeout(tOpen);clearTimeout(tClose);if(sh.dataset.pin)return;tClose=setTimeout(()=>sh.classList.remove('is-open'),300)}
sh.querySelector('.hot-l').addEventListener('mouseenter',()=>abrir(150));
sh.querySelector('.hot-t').addEventListener('mouseenter',()=>abrir(250));
sh.querySelector('.side').addEventListener('mouseenter',()=>{if(sh.dataset.modo==='oculto')abrir(0)});
sh.querySelector('.side').addEventListener('mouseleave',()=>{if(sh.dataset.modo==='oculto')fechar()});
sh.querySelector('.topnav').addEventListener('mouseenter',()=>{if(sh.dataset.modo==='oculto')abrir(0)});
sh.querySelector('.topnav').addEventListener('mouseleave',()=>{if(sh.dataset.modo==='oculto')fechar()});
sh.querySelectorAll('.pin').forEach(b=>b.addEventListener('click',()=>{if(sh.dataset.pin){delete sh.dataset.pin;b.classList.remove('on');fechar()}else{sh.dataset.pin='1';b.classList.add('on');sh.classList.add('is-open')}}));
document.addEventListener('keydown',e=>{if(e.ctrlKey&&e.key.toLowerCase()==='b'){e.preventDefault();if(sh.dataset.modo==='oculto')sh.classList.toggle('is-open');else{sh.dataset.modo=sh.dataset.modo==='expandido'?'recolhido':'expandido';sync()}}});
'''
    body = f'''<div class="wrap">
<div class="ph"><div><div class="t-display">Estrutura</div><p>Rodada 2 · direção Frota. O menu em todas as posições e modos, com o comportamento real do modo oculto. Troque abaixo e passe o mouse nas bordas.</p></div>{controles()}</div>
<section class="blk" style="margin-top:0"><h2 class="t-h2">Desktop</h2>
<p class="hint-bar">No modo <b>oculto</b>, encoste o mouse na borda (a pequena marca azul indica onde). <kbd>Ctrl</kbd>+<kbd>B</kbd> abre e fecha; o alfinete fixa o menu aberto.</p>
{ctrls}{shell}</section>
<section class="blk"><h2 class="t-h2">Celular</h2><p class="lead">No celular não existe "passar o mouse": o menu abre pelo botão ☰ como uma gaveta. As listas viram cartões, com a placa da NFD, status, fornecedor, valor e dias parada.</p>{phones}</section>
</div>'''
    return page('Rodada 2 · Estrutura', body, css, script)


if __name__ == '__main__':
    open(f'{OUT}/1-fundamentos.html', 'w', encoding='utf-8').write(fundamentos())
    open(f'{OUT}/2-componentes.html', 'w', encoding='utf-8').write(componentes())
    open(f'{OUT}/3-estrutura.html', 'w', encoding='utf-8').write(estrutura())
    print('ok')

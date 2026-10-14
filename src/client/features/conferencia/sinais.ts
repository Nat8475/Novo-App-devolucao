/**
 * Som e vibração da leitura (requisitos §16.2): bipe diferente para leitura certa e errada, e a
 * leitura contínua (após ler, já fica pronto para o próximo). Enquanto as preferências do usuário
 * não têm estas opções, ficam guardadas no aparelho.
 */
export type AjustesLeitura = { somEVibracao: boolean; leituraContinua: boolean };

const CHAVE = 'rms.conferencia.ajustes';
const PADRAO: AjustesLeitura = { somEVibracao: true, leituraContinua: true };

export function lerAjustes(): AjustesLeitura {
  try {
    const texto = localStorage.getItem(CHAVE);
    if (texto) return { ...PADRAO, ...(JSON.parse(texto) as Partial<AjustesLeitura>) };
  } catch {
    // Sem armazenamento: usa o padrão.
  }
  return PADRAO;
}

export function gravarAjustes(ajustes: AjustesLeitura) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(ajustes));
  } catch {
    // Sem armazenamento: vale só nesta página.
  }
}

let audio: AudioContext | null = null;

/** Bipe curto e agudo (certo) ou dois graves (aviso/erro), e vibração correspondente. */
export function sinalizar(tipo: 'certo' | 'aviso', ajustes: AjustesLeitura) {
  if (!ajustes.somEVibracao) return;
  try {
    navigator.vibrate?.(tipo === 'certo' ? 60 : [120, 80, 120]);
  } catch {
    // Aparelho sem vibração.
  }
  try {
    audio ??= new AudioContext();
    const tons =
      tipo === 'certo'
        ? [{ f: 1760, t: 0 }]
        : [
            { f: 330, t: 0 },
            { f: 330, t: 0.2 },
          ];
    for (const { f, t } of tons) {
      const osc = audio.createOscillator();
      const volume = audio.createGain();
      osc.frequency.value = f;
      volume.gain.value = 0.15;
      osc.connect(volume).connect(audio.destination);
      osc.start(audio.currentTime + t);
      osc.stop(audio.currentTime + t + (tipo === 'certo' ? 0.08 : 0.15));
    }
  } catch {
    // Navegador sem áudio.
  }
}

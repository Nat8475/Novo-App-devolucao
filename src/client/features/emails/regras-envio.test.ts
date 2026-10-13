import { describe, expect, it } from 'vitest';
import { agendadoPara, opcoesIniciais, problemaDoEnvio, rotuloDoBotao } from './regras-envio';

describe('envio do e-mail no lançamento', () => {
  it('começa marcado, salvo quando o Admin deixou opcional e desmarcado', () => {
    expect(opcoesIniciais('sempre').enviar).toBe(true);
    expect(opcoesIniciais('opcional-marcado').enviar).toBe(true);
    expect(opcoesIniciais('opcional-desmarcado').enviar).toBe(false);
  });

  it('exige data futura no agendamento', () => {
    const agora = new Date('2026-10-12T10:00').getTime();
    const base = { enviar: true, agendar: true };
    expect(problemaDoEnvio({ ...base, quando: '' }, agora)).toMatch(/Escolha a data/);
    expect(problemaDoEnvio({ ...base, quando: '2026-10-12T09:00' }, agora)).toMatch(/futuras/);
    expect(problemaDoEnvio({ ...base, quando: '2026-12-30T09:00' }, agora)).toMatch(/30 dias/);
    expect(problemaDoEnvio({ ...base, quando: '2026-10-13T08:00' }, agora)).toBeNull();
    expect(agendadoPara({ ...base, quando: '2026-10-13T08:00' })).toBe(
      new Date('2026-10-13T08:00').getTime(),
    );
    expect(agendadoPara({ enviar: true, agendar: false, quando: '2026-10-13T08:00' })).toBeNull();
  });

  it('diz no botão o que acontece', () => {
    const agora = { enviar: true, agendar: false, quando: '' };
    expect(rotuloDoBotao(3, 2, agora)).toBe('Lançar 3 notas e enviar 2 e-mails');
    expect(rotuloDoBotao(1, 1, { ...agora, agendar: true })).toBe(
      'Lançar 1 nota e agendar 1 e-mail',
    );
    expect(rotuloDoBotao(2, 1, { ...agora, enviar: false })).toBe('Lançar 2 notas');
  });
});

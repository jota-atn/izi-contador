import { mesInicioParcela, mesUltimaParcela, somarMeses } from '../src/config/regrasParcela';

jest.mock('expo-secure-store', () => ({}));

describe('regrasParcela — datas', () => {
  it('soma meses atravessando o ano', () => {
    expect(somarMeses('2025-11', 3)).toBe('2026-02');
    expect(somarMeses('2025-02', -3)).toBe('2024-11');
  });

  it('calcula 1ª e última parcela', () => {
    expect(mesInicioParcela('2025-03', 3)).toBe('2025-01');
    expect(mesUltimaParcela({ keyword: 'X', pessoa: 'A', total: 10, inicio: '2025-01' })).toBe(
      '2025-10',
    );
  });
});

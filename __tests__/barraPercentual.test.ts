import { ajustarPercentuais, entrarNaDivisao, fecharCem } from '../src/utils/calcularDivisao';

const soma = (v: number[]) => Math.round(v.reduce((a, b) => a + b, 0) * 100) / 100;

describe('ajustarPercentuais', () => {
  it('exemplo do João/Paulo/Pedro: quem já foi ajustado não muda sozinho', () => {
    // [JOAO, PAULO, PEDRO], todos começam iguais
    let p = [33.34, 33.33, 33.33];
    const toques = [0, 0, 0];
    toques[0] = 1;
    p = ajustarPercentuais(p, 0, 50, toques);
    expect(p).toEqual([50, 25, 25]);
    toques[1] = 2;
    p = ajustarPercentuais(p, 1, 20, toques);
    expect(p).toEqual([50, 20, 30]);
  });

  it('quando todos já foram mexidos, ajusta quem foi mexido há mais tempo', () => {
    const p = ajustarPercentuais([50, 20, 30], 2, 40, [1, 2, 3]);
    expect(p).toEqual([40, 20, 40]);
  });

  it('subir muito tira primeiro do mais antigo e depois do próximo', () => {
    const p = ajustarPercentuais([50, 20, 30], 2, 90, [1, 2, 3]);
    expect(p).toEqual([0, 10, 90]);
  });

  it('sempre fecha 100% com divisões quebradas', () => {
    const p = ajustarPercentuais([25, 25, 25, 25], 0, 33.33, [1, 0, 0, 0]);
    expect(soma(p)).toBe(100);
    expect(p[0]).toBe(33.33);
  });

  it('limita entre 0 e 100', () => {
    expect(ajustarPercentuais([50, 50], 0, 140, [1, 0])).toEqual([100, 0]);
  });
});

describe('fecharCem', () => {
  it('quem sai da divisão devolve a parte pra quem não foi ajustado', () => {
    // PEDRO (30) saiu; JOAO foi ajustado, PAULO não
    expect(fecharCem([50, 20], [1, 0])).toEqual([50, 50]);
  });
});

describe('entrarNaDivisao', () => {
  it('quem entra divide por igual com quem não foi ajustado', () => {
    // JOAO ajustado em 50, PAULO livre com 50, NOVO entrando
    expect(entrarNaDivisao([50, 50, 0], [1, 0, 0])).toEqual([50, 25, 25]);
  });

  it('sem ninguém ajustado, todo mundo fica igual', () => {
    expect(entrarNaDivisao([50, 50, 0], [0, 0, 0])).toEqual([33.34, 33.33, 33.33]);
  });

  it('com todos ajustados, entra com 100/n tirado do mais antigo', () => {
    expect(entrarNaDivisao([60, 40, 0], [1, 2, 0])).toEqual([26.67, 40, 33.33]);
  });
});

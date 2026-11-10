import { calcularDivisao, dividirIgual, inferirFormulario } from '../src/utils/calcularDivisao';

const p = (pessoa: string, entrada = '') => ({ pessoa, entrada });

describe('dividirIgual', () => {
  it('fecha exatamente com o total distribuindo centavos', () => {
    expect(dividirIgual(100, 3)).toEqual([33.34, 33.33, 33.33]);
    expect(dividirIgual(10, 2)).toEqual([5, 5]);
  });
});

describe('calcularDivisao', () => {
  it('igual com o dono participando: dono não vira share', () => {
    const r = calcularDivisao(90, 'JOAO', [p('JOAO'), p('MARIA'), p('PEDRO')], 'igual');
    expect(r.erro).toBeNull();
    expect(r.shares).toEqual([
      { pessoa: 'MARIA', valor: 30 },
      { pessoa: 'PEDRO', valor: 30 },
    ]);
  });

  it('igual sem o dono: fatias somam o total inteiro', () => {
    const r = calcularDivisao(100, 'JOAO', [p('MARIA'), p('PEDRO'), p('ANA')], 'igual');
    expect(r.shares.reduce((a, s) => a + s.valor, 0)).toBeCloseTo(100);
    expect(r.shares).toHaveLength(3);
  });

  it('igual exige duas pessoas', () => {
    expect(calcularDivisao(50, 'JOAO', [p('MARIA')], 'igual').erro).not.toBeNull();
  });

  it('percentual precisa fechar 100%', () => {
    const r = calcularDivisao(200, 'JOAO', [p('JOAO', '70'), p('MARIA', '20')], 'percentual');
    expect(r.erro).toContain('Faltam 10%');
  });

  it('percentual calcula valores e corrige arredondamento', () => {
    const r = calcularDivisao(
      100,
      'JOAO',
      [p('JOAO', '33,33'), p('MARIA', '33,33'), p('PEDRO', '33,34')],
      'percentual',
    );
    expect(r.erro).toBeNull();
    expect(r.valores.reduce((a, v) => a + v.valor, 0)).toBeCloseTo(100);
    expect(r.shares.map((s) => s.pessoa)).toEqual(['MARIA', 'PEDRO']);
  });

  it('valor: dono fica com o restante', () => {
    const r = calcularDivisao(100, 'JOAO', [p('JOAO'), p('MARIA', '30')], 'valor');
    expect(r.shares).toEqual([{ pessoa: 'MARIA', valor: 30 }]);
    expect(r.valores).toContainEqual({ pessoa: 'JOAO', valor: 70 });
  });

  it('valor: soma maior que o total é acerto válido', () => {
    const r = calcularDivisao(100, 'JOAO', [p('MARIA', '120')], 'valor');
    expect(r.erro).toBeNull();
    expect(r.excedente).toBe(20);
  });

  it('rejeita pessoas repetidas', () => {
    expect(calcularDivisao(10, 'JOAO', [p('MARIA'), p('MARIA')], 'igual').erro).not.toBeNull();
  });
});

describe('inferirFormulario', () => {
  it('reconhece divisão igual incluindo o dono pelo restante', () => {
    const f = inferirFormulario(90, 'JOAO', [
      { pessoa: 'MARIA', valor: 30 },
      { pessoa: 'PEDRO', valor: 30 },
    ]);
    expect(f.modo).toBe('igual');
    expect(f.participantes.map((x) => x.pessoa)).toEqual(['JOAO', 'MARIA', 'PEDRO']);
  });

  it('cai no modo valor quando os valores diferem', () => {
    const f = inferirFormulario(100, 'JOAO', [{ pessoa: 'MARIA', valor: 30 }]);
    expect(f.modo).toBe('valor');
    expect(f.participantes[1]).toEqual({ pessoa: 'MARIA', entrada: '30,00' });
  });

  it('roundtrip igual de 100 em 3 sem o dono', () => {
    const r = calcularDivisao(100, 'JOAO', [p('MARIA'), p('PEDRO'), p('ANA')], 'igual');
    const f = inferirFormulario(100, 'JOAO', r.shares);
    expect(f.modo).toBe('igual');
    expect(f.participantes.map((x) => x.pessoa)).toEqual(['MARIA', 'PEDRO', 'ANA']);
  });
});

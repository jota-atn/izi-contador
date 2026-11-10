import { moverFronteira } from '../src/utils/calcularDivisao';

describe('moverFronteira', () => {
  it('move só as duas pessoas vizinhas do ponto', () => {
    expect(moverFronteira([50, 30, 20], 0, 10)).toEqual([60, 20, 20]);
  });

  it('não deixa ninguém negativo', () => {
    expect(moverFronteira([50, 30, 20], 0, 80)).toEqual([80, 0, 20]);
    expect(moverFronteira([50, 50], 0, -90)).toEqual([0, 100]);
  });

  it('passa o arrasto pro vizinho quando os pontos estão encostados', () => {
    // pessoa do meio zerada: os dois pontos ficam em 50; arrastar o 2º pra esquerda
    // move a fronteira entre a 1ª e a 2ª
    expect(moverFronteira([50, 0, 50], 1, -10)).toEqual([40, 10, 50]);
    expect(moverFronteira([50, 0, 50], 0, 10)).toEqual([50, 10, 40]);
  });
});

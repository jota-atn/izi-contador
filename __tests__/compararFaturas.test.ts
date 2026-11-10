import { compararFaturas, resumirDiff } from '../src/utils/compararFaturas';
import { Gasto, RelatorioFatura } from '../src/types';

const g = (descricao: string, valor: number, data = '2025-01-10'): Gasto => ({
  descricao,
  valor,
  data,
});
const fatura = (itens: Gasto[]): RelatorioFatura => ({
  mes: '2025-01',
  total_fatura: itens.reduce((a, i) => a + i.valor, 0),
  relatorio_por_pessoa: [{ dono: 'JOAO', itens, total_individual: 0 }],
});

describe('compararFaturas', () => {
  it('detecta itens novos, removidos e com valor diferente', () => {
    const d = compararFaturas(
      fatura([g('AMAZON', 50), g('UBER', 20), g('ALMOÇO', 100, 'Agrupado')]),
      fatura([g('AMAZON', 50), g('IFOOD', 35), g('ALMOÇO', 130, 'Agrupado')]),
    );
    expect(d.novos.map((i) => i.descricao)).toEqual(['IFOOD']);
    expect(d.removidos.map((i) => i.descricao)).toEqual(['UBER']);
    expect(d.alterados).toHaveLength(1);
    expect(resumirDiff(d)).toBe('1 item novo · 1 com valor diferente · 1 removido');
  });

  it('conta compras repetidas separadamente', () => {
    const d = compararFaturas(fatura([g('UBER', 20)]), fatura([g('UBER', 20), g('UBER', 20)]));
    expect(d.novos).toHaveLength(1);
    expect(d.removidos).toHaveLength(0);
  });
});

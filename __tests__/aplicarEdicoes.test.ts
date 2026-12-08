import { aplicarEdicoes } from '../src/utils/aplicarEdicoes';
import { Edicao } from '../src/storage/edicoesFatura';
import { RelatorioFatura } from '../src/types';

const dadosBase: RelatorioFatura = {
  mes: '2025-01',
  total_fatura: 150,
  relatorio_por_pessoa: [
    {
      dono: 'JOAO',
      itens: [
        { descricao: 'AMAZON', valor: 90, data: '2025-01-10' },
        { descricao: 'NETFLIX', valor: 30, data: '2025-01-05' },
      ],
      total_individual: 120,
    },
    {
      dono: 'SOFIA',
      itens: [{ descricao: 'ALMOÇO', valor: 30, data: '2025-01-12' }],
      total_individual: 30,
    },
  ],
};

function ed(
  overrides: Partial<Edicao> & Pick<Edicao, 'item_desc' | 'item_data' | 'item_valor'>,
): Edicao {
  return {
    mes: '2025-01',
    novo_dono: null,
    nova_desc: null,
    deletado: false,
    ...overrides,
  };
}

describe('aplicarEdicoes', () => {
  it('sem edições retorna dados originais', () => {
    const r = aplicarEdicoes(dadosBase, []);
    expect(r).toBe(dadosBase);
  });

  it('muda dono do item e recalcula totais', () => {
    const edicoes: Edicao[] = [
      ed({ item_desc: 'AMAZON', item_data: '2025-01-10', item_valor: 90, novo_dono: 'SOFIA' }),
    ];
    const r = aplicarEdicoes(dadosBase, edicoes);
    const joao = r.relatorio_por_pessoa.find((p) => p.dono === 'JOAO');
    const sofia = r.relatorio_por_pessoa.find((p) => p.dono === 'SOFIA');
    expect(joao?.total_individual).toBeCloseTo(30);
    expect(sofia?.total_individual).toBeCloseTo(120);
    expect(r.total_fatura).toBeCloseTo(150);
  });

  it('editar dono para nome novo cria card novo', () => {
    const edicoes: Edicao[] = [
      ed({ item_desc: 'NETFLIX', item_data: '2025-01-05', item_valor: 30, novo_dono: 'PEDRO' }),
    ];
    const r = aplicarEdicoes(dadosBase, edicoes);
    expect(r.relatorio_por_pessoa.find((p) => p.dono === 'PEDRO')).toBeDefined();
    expect(r.relatorio_por_pessoa.find((p) => p.dono === 'PEDRO')?.total_individual).toBeCloseTo(
      30,
    );
  });

  it('editar descrição do item', () => {
    const edicoes: Edicao[] = [
      ed({
        item_desc: 'ALMOÇO',
        item_data: '2025-01-12',
        item_valor: 30,
        nova_desc: 'RESTAURANTE X',
      }),
    ];
    const r = aplicarEdicoes(dadosBase, edicoes);
    const sofia = r.relatorio_por_pessoa.find((p) => p.dono === 'SOFIA');
    expect(sofia?.itens[0].descricao).toBe('RESTAURANTE X');
  });

  it('deletar item remove-o dos totais', () => {
    const edicoes: Edicao[] = [
      ed({ item_desc: 'AMAZON', item_data: '2025-01-10', item_valor: 90, deletado: true }),
    ];
    const r = aplicarEdicoes(dadosBase, edicoes);
    const joao = r.relatorio_por_pessoa.find((p) => p.dono === 'JOAO');
    expect(joao?.total_individual).toBeCloseTo(30);
    expect(r.total_fatura).toBeCloseTo(60);
  });

  it('deletar item não remove card se pessoa ainda tem outros itens', () => {
    const edicoes: Edicao[] = [
      ed({ item_desc: 'AMAZON', item_data: '2025-01-10', item_valor: 90, deletado: true }),
    ];
    const r = aplicarEdicoes(dadosBase, edicoes);
    expect(r.relatorio_por_pessoa.find((p) => p.dono === 'JOAO')).toBeDefined();
  });

  it('mover item para pessoa que já tem a mesma descrição soma em vez de duplicar', () => {
    const dados: RelatorioFatura = {
      mes: '2025-01',
      total_fatura: 220,
      relatorio_por_pessoa: [
        {
          dono: 'JOAO',
          itens: [{ descricao: 'ALMOÇO', valor: 200, data: 'Agrupado' }],
          total_individual: 200,
        },
        {
          dono: 'SEM_CATEGORIA',
          itens: [{ descricao: 'ALMOÇO', valor: 20, data: '2025-01-20' }],
          total_individual: 20,
        },
      ],
    };
    const edicoes: Edicao[] = [
      ed({
        item_desc: 'ALMOÇO',
        item_data: '2025-01-20',
        item_valor: 20,
        novo_dono: 'JOAO',
      }),
    ];
    const r = aplicarEdicoes(dados, edicoes);
    const joao = r.relatorio_por_pessoa.find((p) => p.dono === 'JOAO');
    expect(joao?.itens).toHaveLength(1);
    expect(joao?.itens[0].valor).toBeCloseTo(220);
    expect(joao?.total_individual).toBeCloseTo(220);
  });

  it('edição de item agrupado por categoria continua valendo quando a soma do mês muda', () => {
    const dados: RelatorioFatura = {
      mes: '2025-01',
      total_fatura: 235,
      relatorio_por_pessoa: [
        {
          dono: 'SEM_CATEGORIA',
          // fatura foi reprocessada: entrou mais uma compra e a soma mudou de 200 pra 235
          itens: [{ descricao: 'ALMOÇO', valor: 235, data: 'Agrupado' }],
          total_individual: 235,
        },
      ],
    };
    const edicoes: Edicao[] = [
      // edição foi salva quando a soma ainda era 200
      ed({ item_desc: 'ALMOÇO', item_data: 'Agrupado', item_valor: 200, novo_dono: 'JOAO' }),
    ];
    const r = aplicarEdicoes(dados, edicoes);
    expect(r.relatorio_por_pessoa.find((p) => p.dono === 'SEM_CATEGORIA')).toBeUndefined();
    const joao = r.relatorio_por_pessoa.find((p) => p.dono === 'JOAO');
    expect(joao?.total_individual).toBeCloseTo(235);
  });

  it('marca item como editado quando dono ou descrição mudam', () => {
    const edicoes: Edicao[] = [
      ed({ item_desc: 'AMAZON', item_data: '2025-01-10', item_valor: 90, novo_dono: 'SOFIA' }),
    ];
    const r = aplicarEdicoes(dadosBase, edicoes);
    const sofia = r.relatorio_por_pessoa.find((p) => p.dono === 'SOFIA');
    expect(sofia?.itens.find((i) => i.descricao === 'AMAZON')?.editado).toBe(true);
  });

  it('item editado guarda a chave e o dono de antes da edição', () => {
    const edicoes: Edicao[] = [
      ed({
        item_desc: 'AMAZON',
        item_data: '2025-01-10',
        item_valor: 90,
        novo_dono: 'SOFIA',
        nova_desc: 'LIVROS',
      }),
    ];
    const r = aplicarEdicoes(dadosBase, edicoes);
    const item = r.relatorio_por_pessoa
      .find((p) => p.dono === 'SOFIA')
      ?.itens.find((i) => i.descricao === 'LIVROS');
    expect(item?.origemEdicao).toEqual({
      item_desc: 'AMAZON',
      item_data: '2025-01-10',
      item_valor: 90,
    });
    expect(item?.donoOriginal).toBe('JOAO');
  });

  it('não marca como editado quando a edição salva não muda nada', () => {
    const edicoes: Edicao[] = [
      ed({ item_desc: 'AMAZON', item_data: '2025-01-10', item_valor: 90 }),
    ];
    const r = aplicarEdicoes(dadosBase, edicoes);
    const joao = r.relatorio_por_pessoa.find((p) => p.dono === 'JOAO');
    expect(joao?.itens.find((i) => i.descricao === 'AMAZON')?.editado).toBeUndefined();
  });

  it('deletar todos os itens de uma pessoa remove o card', () => {
    const edicoes: Edicao[] = [
      ed({ item_desc: 'ALMOÇO', item_data: '2025-01-12', item_valor: 30, deletado: true }),
    ];
    const r = aplicarEdicoes(dadosBase, edicoes);
    expect(r.relatorio_por_pessoa.find((p) => p.dono === 'SOFIA')).toBeUndefined();
  });

  describe('itens renomeados pro nome de um item que já existe', () => {
    const dados: RelatorioFatura = {
      mes: '2025-01',
      total_fatura: 100,
      relatorio_por_pessoa: [
        {
          dono: 'JOAO',
          itens: [
            { descricao: 'ALMOÇO', valor: 60, data: 'Agrupado' },
            { descricao: 'PADARIA', valor: 15, data: '2025-01-03' },
            { descricao: 'LANCHONETE', valor: 25, data: '2025-01-04' },
          ],
          total_individual: 100,
        },
      ],
    };
    const renomeacoes: Edicao[] = [
      ed({ item_desc: 'PADARIA', item_data: '2025-01-03', item_valor: 15, nova_desc: 'ALMOÇO' }),
      ed({ item_desc: 'LANCHONETE', item_data: '2025-01-04', item_valor: 25, nova_desc: 'ALMOÇO' }),
    ];

    it('juntam numa linha só e guardam a chave de cada compra', () => {
      const r = aplicarEdicoes(dados, renomeacoes);
      const itens = r.relatorio_por_pessoa[0].itens;
      expect(itens).toHaveLength(1);
      expect(itens[0].valor).toBeCloseTo(100);
      expect(itens[0].componentes?.map((c) => c.chave.item_desc)).toEqual([
        'ALMOÇO',
        'PADARIA',
        'LANCHONETE',
      ]);
      expect(itens[0].componentes?.every((c) => c.donoOriginal === 'JOAO')).toBe(true);
    });

    it('mover cada componente leva a linha inteira (sem sobrar um ALMOÇO para trás)', () => {
      const juntado = aplicarEdicoes(dados, renomeacoes).relatorio_por_pessoa[0].itens[0];
      // o que o App grava ao mover a linha juntada pra SOFIA: uma edição por componente
      const mover: Edicao[] = juntado.componentes!.map((c) =>
        ed({
          ...c.chave,
          novo_dono: 'SOFIA',
          nova_desc: c.chave.item_desc === 'ALMOÇO' ? null : 'ALMOÇO',
        }),
      );
      const r = aplicarEdicoes(dados, mover);
      expect(r.relatorio_por_pessoa.find((p) => p.dono === 'JOAO')).toBeUndefined();
      const sofia = r.relatorio_por_pessoa.find((p) => p.dono === 'SOFIA')!;
      expect(sofia.itens).toHaveLength(1);
      expect(sofia.total_individual).toBeCloseTo(100);
    });
  });
});

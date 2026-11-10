import { Gasto, RelatorioFatura } from '../types';

export interface DiffFatura {
  novos: Gasto[];
  removidos: Gasto[];
  // mesmo item (descrição + data), valor diferente — ex.: grupo de categoria que ganhou compra
  alterados: { antes: Gasto; depois: Gasto }[];
}

const chave = (i: Gasto) => `${i.descricao}|${i.data}|${i.valor}`;
const chaveSemValor = (i: Gasto) => `${i.descricao}|${i.data}`;

function contar(itens: Gasto[]): Map<string, Gasto[]> {
  const m = new Map<string, Gasto[]>();
  for (const i of itens) {
    const k = chave(i);
    m.set(k, [...(m.get(k) ?? []), i]);
  }
  return m;
}

// compara duas versões da fatura do mesmo mês item a item (multiconjunto, pra lidar
// com duas compras iguais no mesmo dia), pra mostrar o que mudou antes de atualizar
export function compararFaturas(antiga: RelatorioFatura, nova: RelatorioFatura): DiffFatura {
  const itensAntigos = antiga.relatorio_por_pessoa.flatMap((p) => p.itens);
  const itensNovos = nova.relatorio_por_pessoa.flatMap((p) => p.itens);
  const restantesAntigos = contar(itensAntigos);

  const soNovos: Gasto[] = [];
  for (const i of itensNovos) {
    const lista = restantesAntigos.get(chave(i));
    if (lista && lista.length > 0) lista.pop();
    else soNovos.push(i);
  }
  const soAntigos = [...restantesAntigos.values()].flat();

  const alterados: DiffFatura['alterados'] = [];
  const novos: Gasto[] = [];
  const pendentes = [...soAntigos];
  for (const depois of soNovos) {
    const idx = pendentes.findIndex((a) => chaveSemValor(a) === chaveSemValor(depois));
    if (idx >= 0) {
      alterados.push({ antes: pendentes[idx], depois });
      pendentes.splice(idx, 1);
    } else {
      novos.push(depois);
    }
  }
  return { novos, removidos: pendentes, alterados };
}

export function resumirDiff(d: DiffFatura): string {
  const partes: string[] = [];
  if (d.novos.length)
    partes.push(`${d.novos.length} ${d.novos.length === 1 ? 'item novo' : 'itens novos'}`);
  if (d.alterados.length) partes.push(`${d.alterados.length} com valor diferente`);
  if (d.removidos.length)
    partes.push(`${d.removidos.length} ${d.removidos.length === 1 ? 'removido' : 'removidos'}`);
  return partes.join(' · ') || 'Mudanças pequenas nos itens';
}

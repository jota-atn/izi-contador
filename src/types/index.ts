export interface ChaveItem {
  item_desc: string;
  item_data: string;
  item_valor: number;
}

// uma das compras que formam uma linha juntada pelo app (ex.: itens renomeados pra
// "ALMOÇO" somados ao ALMOÇO que já existia) — cada uma tem a sua chave de edição
export interface ComponenteItem {
  chave: ChaveItem;
  donoOriginal: string;
}

export interface Gasto {
  descricao: string;
  valor: number;
  data: string;
  dividido?: boolean; // fatia de uma divisão (anotação no Nubank ou feita no app)
  editado?: boolean; // dono/descrição alterados via edição no app
  origemDivisao?: { item_desc: string; item_data: string; item_valor: number }; // chave do item original, só quando a divisão foi feita no app
  origemEdicao?: { item_desc: string; item_data: string; item_valor: number }; // chave do item antes da edição no app (a descrição pode ter mudado)
  donoOriginal?: string; // dono antes da edição no app
  parcela?: { atual: number; total: number }; // ex.: 3/12, extraído do sufixo "- Parcela N/M" do Nubank
  componentes?: ComponenteItem[]; // só quando o app juntou 2+ itens numa linha por terem o mesmo nome
}

export interface RelatorioPessoa {
  dono: string;
  itens: Gasto[];
  total_individual: number;
}

export interface AnotacaoInvalida {
  titulo: string;
  valor: number;
  soma: number;
}

export interface RelatorioFatura {
  mes: string; // "YYYY-MM"
  total_fatura: number;
  relatorio_por_pessoa: RelatorioPessoa[];
  anotacoes_invalidas?: AnotacaoInvalida[];
  sincronizadoEm?: string; // ISO timestamp da última sincronização
}

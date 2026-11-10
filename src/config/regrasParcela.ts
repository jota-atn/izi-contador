import * as SecureStore from 'expo-secure-store';

// "sempre atribuir" num item parcelado: vale só para AQUELA compra, até a última parcela —
// o mesmo efeito de anotar "LOJA - Nome" na compra pelo Nubank. A compra é identificada
// pelo comerciante + total de parcelas + mês da 1ª parcela (mes - (atual - 1)), pra não
// pegar outra compra parcelada na mesma loja.
export interface RegraParcela {
  keyword: string; // comerciante, maiúsculo, sem o sufixo de parcela
  pessoa: string;
  total: number; // nº total de parcelas
  inicio: string; // "YYYY-MM" da 1ª parcela
}

function key(userEmail: string) {
  return `regras_parcela_v1_${userEmail.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
}

export function somarMeses(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number);
  const idx = a * 12 + (m - 1) + n;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

export function mesInicioParcela(mes: string, atual: number): string {
  return somarMeses(mes, -(atual - 1));
}

export function mesUltimaParcela(r: RegraParcela): string {
  return somarMeses(r.inicio, r.total - 1);
}

export function encontrarRegraParcela(
  regras: RegraParcela[],
  titulo: string,
  mes: string,
  parcela: { atual: number; total: number },
): RegraParcela | undefined {
  const inicio = mesInicioParcela(mes, parcela.atual);
  return regras.find(
    (r) => r.total === parcela.total && r.inicio === inicio && titulo.includes(r.keyword),
  );
}

export async function loadRegrasParcela(userEmail: string): Promise<RegraParcela[]> {
  try {
    const raw = await SecureStore.getItemAsync(key(userEmail));
    if (raw) return JSON.parse(raw) as RegraParcela[];
  } catch {}
  return [];
}

export async function saveRegrasParcela(userEmail: string, regras: RegraParcela[]): Promise<void> {
  await SecureStore.setItemAsync(key(userEmail), JSON.stringify(regras));
}

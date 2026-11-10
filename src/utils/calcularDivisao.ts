import { DivisaoShare } from '../storage/divisoesFatura';

export type ModoDivisao = 'igual' | 'percentual' | 'valor';

export interface Participante {
  pessoa: string;
  // texto digitado: percentual no modo 'percentual', R$ no modo 'valor', ignorado no 'igual'
  entrada: string;
}

export interface ResultadoDivisao {
  // valor final de cada participante (inclui o dono, se ele participa)
  valores: { pessoa: string; valor: number }[];
  // o que vai pro storage: só as fatias de quem NÃO é o dono — o restante
  // fica implícito com o dono em aplicarDivisoes
  shares: DivisaoShare[];
  erro: string | null;
  // só informativo: soma das fatias passou do total (acerto intencional, é válido)
  excedente: number;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

export function parseNumero(texto: string): number {
  const v = parseFloat(texto.replace(',', '.'));
  return isNaN(v) ? NaN : v;
}

// distribui o total em centavos: os primeiros recebem 1 centavo a mais se não dividir
// exato, assim a soma sempre fecha com o total (ex.: 100 / 3 → 33.34, 33.33, 33.33)
export function dividirIgual(total: number, n: number): number[] {
  if (n <= 0) return [];
  const centavos = Math.round(total * 100);
  const base = Math.floor(centavos / n);
  const resto = centavos - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i < resto ? 1 : 0)) / 100);
}

function sharesSemDono(valores: { pessoa: string; valor: number }[], dono: string): DivisaoShare[] {
  return valores.filter((v) => v.pessoa !== dono && v.valor > 0);
}

export function calcularDivisao(
  total: number,
  dono: string,
  participantes: Participante[],
  modo: ModoDivisao,
): ResultadoDivisao {
  const vazio = (erro: string): ResultadoDivisao => ({
    valores: [],
    shares: [],
    erro,
    excedente: 0,
  });

  const nomes = participantes.map((p) => p.pessoa);
  if (new Set(nomes).size !== nomes.length) return vazio('Há pessoas repetidas na divisão.');
  if (participantes.length === 0) return vazio('Escolha quem participou da compra.');

  if (modo === 'igual') {
    if (participantes.length < 2) return vazio('Escolha ao menos duas pessoas.');
    const partes = dividirIgual(total, participantes.length);
    const valores = participantes.map((p, i) => ({ pessoa: p.pessoa, valor: partes[i] }));
    return { valores, shares: sharesSemDono(valores, dono), erro: null, excedente: 0 };
  }

  if (modo === 'percentual') {
    const pcts = participantes.map((p) => parseNumero(p.entrada));
    if (pcts.some((v) => isNaN(v) || v < 0)) return vazio('Preencha o percentual de cada pessoa.');
    const somaPct = r2(pcts.reduce((a, b) => a + b, 0));
    if (Math.abs(somaPct - 100) > 0.01) {
      const falta = r2(100 - somaPct);
      return vazio(
        falta > 0
          ? `Faltam ${String(falta).replace('.', ',')}% para fechar 100%.`
          : `Passou ${String(-falta).replace('.', ',')}% de 100%.`,
      );
    }
    const valores = participantes.map((p, i) => ({
      pessoa: p.pessoa,
      valor: r2((total * pcts[i]) / 100),
    }));
    // arredondamento pode deixar 1 centavo sobrando/faltando — joga no último
    const diff = r2(total - valores.reduce((a, v) => a + v.valor, 0));
    if (diff !== 0 && valores.length > 0) {
      const ult = valores[valores.length - 1];
      ult.valor = r2(ult.valor + diff);
    }
    return { valores, shares: sharesSemDono(valores, dono), erro: null, excedente: 0 };
  }

  // modo 'valor': cada um (menos o dono) informa quanto paga; o dono fica com o restante
  const outros = participantes.filter((p) => p.pessoa !== dono);
  if (outros.length === 0) return vazio('Adicione ao menos uma pessoa além do dono.');
  const vals = outros.map((p) => parseNumero(p.entrada));
  if (vals.some((v) => isNaN(v) || v <= 0)) return vazio('Preencha o valor de cada pessoa.');
  const soma = r2(vals.reduce((a, b) => a + b, 0));
  const restante = r2(total - soma);
  const valores = outros.map((p, i) => ({ pessoa: p.pessoa, valor: r2(vals[i]) }));
  if (restante > 0.009) valores.unshift({ pessoa: dono, valor: restante });
  return {
    valores,
    shares: sharesSemDono(valores, dono),
    erro: null,
    excedente: restante < -0.009 ? -restante : 0,
  };
}

// reconstrói o formulário a partir de uma divisão salva: se todo mundo paga igual
// (dentro de 1 centavo), reabre no modo 'igual'; senão, no modo 'valor'
export function inferirFormulario(
  total: number,
  dono: string,
  shares: DivisaoShare[],
): { modo: ModoDivisao; participantes: Participante[] } {
  const soma = r2(shares.reduce((a, s) => a + s.valor, 0));
  const restante = r2(total - soma);
  const todos = [...shares];
  if (restante > 0.009) todos.unshift({ pessoa: dono, valor: restante });

  const esperado = dividirIgual(total, todos.length);
  const ordenados = [...todos.map((t) => t.valor)].sort((a, b) => b - a);
  const igual =
    todos.length >= 2 &&
    restante >= -0.009 &&
    ordenados.every((v, i) => Math.abs(v - esperado[i]) < 0.015);

  if (igual) {
    return { modo: 'igual', participantes: todos.map((t) => ({ pessoa: t.pessoa, entrada: '' })) };
  }
  return {
    modo: 'valor',
    participantes: [
      { pessoa: dono, entrada: '' },
      ...shares.map((s) => ({ pessoa: s.pessoa, entrada: s.valor.toFixed(2).replace('.', ',') })),
    ],
  };
}

// move a fronteira entre a pessoa `i` e a `i + 1`, mantendo as outras como estão;
// passos de 1% enquanto arrasta (o campo de texto aceita decimais)
export function moverFronteira(base: number[], i: number, deltaPct: number): number[] {
  // pontos encostados (alguém com 0%): o ponto de cima não consegue ir na direção
  // da pessoa zerada — passa o arrasto pro vizinho, senão o ponto fica travado
  let j = i;
  if (deltaPct < 0) while (j > 0 && base[j] === 0) j--;
  if (deltaPct > 0) while (j < base.length - 2 && base[j + 1] === 0) j++;
  const inicio = base.slice(0, j).reduce((a, b) => a + b, 0);
  const fim = inicio + base[j] + base[j + 1];
  const atual = inicio + base[j];
  const nova = Math.min(fim, Math.max(inicio, Math.round(atual + deltaPct)));
  const next = [...base];
  next[j] = Math.round((nova - inicio) * 100) / 100;
  next[j + 1] = Math.round((fim - nova) * 100) / 100;
  return next;
}

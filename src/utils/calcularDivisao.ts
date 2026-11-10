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

// distribui `quantia` (centésimos de %, inteiro) entre os índices, proporcional aos pesos
// (ou igual, se todos os pesos forem 0), pelo método do maior resto — a soma fecha exata
function repartir(quantia: number, idxs: number[], pesos: number[]): Map<number, number> {
  const W = idxs.reduce((a, k) => a + pesos[k], 0);
  const brutos = idxs.map((k) => (W > 0 ? (quantia * pesos[k]) / W : quantia / idxs.length));
  const base = brutos.map(Math.floor);
  let sobra = quantia - base.reduce((a, b) => a + b, 0);
  const ordem = brutos
    .map((b, j) => ({ j, frac: b - Math.floor(b) }))
    .sort((x, y) => y.frac - x.frac);
  for (const { j } of ordem) {
    if (sobra <= 0) break;
    base[j] += 1;
    sobra -= 1;
  }
  return new Map(idxs.map((k, j) => [k, base[j]]));
}

// faz os índices `outros` somarem `alvo` (centésimos), mexendo primeiro em quem nunca foi
// tocado e depois em quem foi tocado há mais tempo (ordemToque menor = mais antigo; 0 = nunca)
function fecharOutros(v: number[], outros: number[], alvo: number, ordemToque: number[]): void {
  let delta = alvo - outros.reduce((a, k) => a + v[k], 0);
  if (delta === 0 || outros.length === 0) return;
  const grupos: number[][] = [];
  for (const k of [...outros].sort((a, b) => ordemToque[a] - ordemToque[b])) {
    const g = grupos[grupos.length - 1];
    if (g && ordemToque[g[0]] === ordemToque[k]) g.push(k);
    else grupos.push([k]);
  }
  if (delta > 0) {
    // sobrou: vai todo pro grupo mais antigo
    const ganho = repartir(delta, grupos[0], v);
    for (const [k, g] of ganho) v[k] += g;
    return;
  }
  // faltou: tira do grupo mais antigo até zerar, depois do próximo
  for (const g of grupos) {
    if (delta === 0) break;
    const disponivel = g.reduce((a, k) => a + v[k], 0);
    const tirar = Math.min(-delta, disponivel);
    if (tirar <= 0) continue;
    const perda = repartir(tirar, g, v);
    for (const [k, p] of perda) v[k] -= p;
    delta += tirar;
  }
}

const paraCent = (p: number) => Math.round((isNaN(p) ? 0 : p) * 100);

// coloca a pessoa `i` em `novo`% e reajusta as outras pra soma continuar 100%
export function ajustarPercentuais(
  pcts: number[],
  i: number,
  novo: number,
  ordemToque: number[],
): number[] {
  const v = pcts.map(paraCent);
  v[i] = Math.min(10000, Math.max(0, paraCent(novo)));
  const outros = v.map((_, k) => k).filter((k) => k !== i);
  fecharOutros(v, outros, 10000 - v[i], ordemToque);
  return v.map((c) => c / 100);
}

// fecha 100% depois de alguém entrar/sair da divisão, sem mexer no que foi ajustado por último
export function fecharCem(pcts: number[], ordemToque: number[]): number[] {
  const v = pcts.map(paraCent);
  fecharOutros(
    v,
    v.map((_, k) => k),
    10000,
    ordemToque,
  );
  return v.map((c) => c / 100);
}

// alguém entrou na divisão (último índice, nunca tocado): divide por igual com os outros
// não ajustados o que eles têm juntos; se todo mundo já foi ajustado, entra com a parte
// "justa" (100/n) tirada de quem foi ajustado há mais tempo
export function entrarNaDivisao(pcts: number[], ordemToque: number[]): number[] {
  const n = pcts.length;
  const livres = pcts.map((_, k) => k).filter((k) => ordemToque[k] === 0);
  const fixos = pcts.map((_, k) => k).filter((k) => ordemToque[k] !== 0);
  const pool = 10000 - fixos.reduce((a, k) => a + paraCent(pcts[k]), 0);
  if (pool > 0 && livres.length > 0) {
    const partes = dividirIgual(pool / 100, livres.length);
    const v = [...pcts];
    livres.forEach((k, j) => (v[k] = partes[j]));
    return v;
  }
  return ajustarPercentuais(pcts, n - 1, Math.round(10000 / n) / 100, ordemToque);
}

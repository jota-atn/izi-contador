import Papa from 'papaparse';
import { RelatorioFatura, RelatorioPessoa, Gasto, AnotacaoInvalida } from '../types';
import { Categorias, DEFAULT_CATEGORIAS } from '../config/categorias';
import { RegrasAlocacao } from '../config/regrasAlocacao';
import { RegraParcela, encontrarRegraParcela } from '../config/regrasParcela';
import { Assinatura } from '../config/assinaturas';

export const SEM_CATEGORIA = '__SEM_CATEGORIA__';
export const SEM_CATEGORIA_LABEL = 'Não identificados';

const NON_PERSONS = new Set(['NUPAY']);

const SPLIT_PARENS = /\(metade\s+(\w+)\)/i;
const SPLIT_DASH = /\s*-\s*metade\s+(\w+)\s*$/i;
const SPLIT_FIXED = /\((?:menos\s+)?(\d+(?:[.,]\d+)?)\s+(\w+)\)/i;
const SPLIT_FIXED_DASH = /\s*-\s*menos\s+(\d+(?:[.,]\d+)?)\s+(\w+)\s*$/i;
const SPLIT_MULTI = /\(([^\s=(),]+=\d+(?:[.,]\d+)?(?:[,\s]+[^\s=(),]+=\d+(?:[.,]\d+)?)*)\)/i;
const PARCELA_SUFFIX = /\s*-\s*parcela\s+\d+\/\d+\s*$/i;
// sufixo como o app exibe a parcela na descrição do item ("LOJA - 3/10")
export const PARCELA_EXIBICAO = /\s*-\s*\d+\/\d+\s*$/;

interface Row {
  date: string;
  title: string;
  amount: number;
  dividido?: boolean;
}

function parseAmount(raw: string): number {
  return parseFloat(raw.trim().replace(/\s+/g, '').replace(/\./g, '').replace(',', '.'));
}

function expandSplitRows(
  rows: Row[],
  defaultOwner: string,
): { rows: Row[]; invalidas: AnotacaoInvalida[] } {
  const result: Row[] = [];
  const invalidas: AnotacaoInvalida[] = [];

  for (const row of rows) {
    const multiMatch = SPLIT_MULTI.exec(row.title);
    const fixedMatch = SPLIT_FIXED.exec(row.title);
    const fixedDashMatch = SPLIT_FIXED_DASH.exec(row.title);
    const parensMatch = SPLIT_PARENS.exec(row.title);
    const dashMatch = SPLIT_DASH.exec(row.title);

    if (multiMatch) {
      const pairs = multiMatch[1].split(/[,\s]+/);
      const parsed: { name: string; amount: number }[] = [];
      let assignedTotal = 0;
      for (const pair of pairs) {
        const [name, amountStr] = pair.trim().split('=');
        const amount = parseFloat(amountStr.replace(',', '.'));
        if (!isNaN(amount)) {
          assignedTotal += amount;
          parsed.push({ name: name.trim(), amount });
        }
      }

      if (assignedTotal < row.amount - 0.01) {
        // soma < total → anotação incompleta: não divide, registra aviso.
        // soma > total é válido (ex.: acerto de algo que a pessoa já devia à parte).
        invalidas.push({
          titulo: row.title,
          valor: row.amount,
          soma: parseFloat(assignedTotal.toFixed(2)),
        });
        const cleanTitle =
          row.title
            .replace(SPLIT_MULTI, '')
            .replace(/\s{2,}/g, ' ')
            .trim() || row.title;
        result.push({ ...row, title: `${cleanTitle} - ${defaultOwner}` });
      } else {
        // \S+ (não \w+) para nomes acentuados no sufixo "- Nome"
        const baseTitle = row.title
          .replace(SPLIT_MULTI, '')
          .replace(/\s*-\s*\S+\s*$/, '')
          .trim();
        for (const { name, amount } of parsed) {
          result.push({
            ...row,
            amount,
            title: `${baseTitle} - ${normalizeName(name)}`,
            dividido: true,
          });
        }
      }
    } else if (fixedMatch) {
      const personAmount = parseFloat(fixedMatch[1].replace(',', '.'));
      const splitPerson = normalizeName(fixedMatch[2]);
      const baseTitle = row.title.replace(SPLIT_FIXED, '').trim();

      // valor fixo pode ser maior que a compra (ex.: acerto de algo que a pessoa já devia
      // à parte) — o resto do dono padrão fica negativo de propósito nesse caso.
      result.push({
        ...row,
        amount: row.amount - personAmount,
        title: `${baseTitle} - ${normalizeName(defaultOwner)}`,
        dividido: true,
      });
      result.push({
        ...row,
        amount: personAmount,
        title: `${baseTitle} - ${splitPerson}`,
        dividido: true,
      });
    } else if (fixedDashMatch) {
      const personAmount = parseFloat(fixedDashMatch[1].replace(',', '.'));
      const splitPerson = normalizeName(fixedDashMatch[2]);
      const baseTitle = row.title.replace(SPLIT_FIXED_DASH, '').trim();

      result.push({
        ...row,
        amount: row.amount - personAmount,
        title: `${baseTitle} - ${normalizeName(defaultOwner)}`,
        dividido: true,
      });
      result.push({
        ...row,
        amount: personAmount,
        title: `${baseTitle} - ${splitPerson}`,
        dividido: true,
      });
    } else if (parensMatch) {
      const half = row.amount / 2;
      const splitPerson = normalizeName(parensMatch[1]);
      const baseTitle = row.title.replace(SPLIT_PARENS, '').trim();

      result.push({
        ...row,
        amount: half,
        title: `${baseTitle} - ${normalizeName(defaultOwner)}`,
        dividido: true,
      });
      result.push({ ...row, amount: half, title: `${baseTitle} - ${splitPerson}`, dividido: true });
    } else if (dashMatch) {
      const half = row.amount / 2;
      const splitPerson = normalizeName(dashMatch[1]);
      const baseTitle = row.title.replace(SPLIT_DASH, '').trim();

      result.push({
        ...row,
        amount: half,
        title: `${baseTitle} - ${normalizeName(defaultOwner)}`,
        dividido: true,
      });
      result.push({ ...row, amount: half, title: `${baseTitle} - ${splitPerson}`, dividido: true });
    } else {
      result.push(row);
    }
  }

  return { rows: result, invalidas };
}

function temSplitManual(title: string): boolean {
  return (
    SPLIT_MULTI.test(title) ||
    SPLIT_FIXED.test(title) ||
    SPLIT_FIXED_DASH.test(title) ||
    SPLIT_PARENS.test(title) ||
    SPLIT_DASH.test(title)
  );
}

// arredonda pra cima com 2 casas decimais — mesmo que a soma das partes passe o valor
// real (aceito de propósito, mesma regra de anotação manual com soma maior que o total)
function arredondarCentavoParaCima(valor: number): number {
  return Math.ceil(valor * 100 - 1e-9) / 100;
}

// aplica a divisão igual configurada em "Assinaturas" (ex.: Prime Video dividido
// sempre entre as mesmas pessoas) sem precisar anotar isso na fatura todo mês.
// Uma anotação manual no título daquele mês tem prioridade sobre a assinatura.
function expandAssinaturas(
  rows: Row[],
  assinaturas: Assinatura[],
): { rows: Row[]; invalidas: AnotacaoInvalida[] } {
  if (assinaturas.length === 0) return { rows, invalidas: [] };

  const result: Row[] = [];
  const invalidas: AnotacaoInvalida[] = [];

  for (const row of rows) {
    const titleUpper = row.title.toUpperCase();
    const assinatura = assinaturas.find((a) =>
      a.keywords.some((kw) => titleUpper.includes(kw.toUpperCase())),
    );

    if (!assinatura || assinatura.participantes.length === 0 || temSplitManual(row.title)) {
      result.push(row);
      continue;
    }

    if (Math.abs(assinatura.valorReferencia - row.amount) > 0.01) {
      // valor real da fatura diverge do valor de referência cadastrado (ex.: assinatura
      // internacional variando por câmbio) — divide pelo valor real mesmo assim, só avisa
      invalidas.push({
        titulo: row.title,
        valor: row.amount,
        soma: assinatura.valorReferencia,
      });
    }

    const parte = arredondarCentavoParaCima(row.amount / assinatura.participantes.length);
    for (const pessoa of assinatura.participantes) {
      result.push({ ...row, amount: parte, title: `${row.title} - ${normalizeName(pessoa)}` });
    }
  }

  return { rows: result, invalidas };
}

interface Parcela {
  atual: number;
  total: number;
}

function categorizarItem(
  title: string,
  categorias: Categorias,
  regras: RegrasAlocacao,
  regrasParcela: RegraParcela[] = [],
  mes = '',
): { exibicao: string; dono: string; parcela?: Parcela } {
  const parcelaMatch = PARCELA_SUFFIX.exec(title);
  const parcelaNums = parcelaMatch ? /(\d+)\/(\d+)/.exec(parcelaMatch[0]) : null;
  const parcelaStr = parcelaNums ? ` - ${parcelaNums[1]}/${parcelaNums[2]}` : '';
  const parcela: Parcela | undefined = parcelaNums
    ? { atual: parseInt(parcelaNums[1], 10), total: parseInt(parcelaNums[2], 10) }
    : undefined;

  const titleClean = title.replace(PARCELA_SUFFIX, '').trim();
  const donoMatch = /\s*-\s*([^-()\n]+)$/.exec(titleClean);
  let explicitDono = donoMatch ? normalizeName(donoMatch[1].trim()) : null;

  if (explicitDono && NON_PERSONS.has(explicitDono.toUpperCase())) {
    explicitDono = null;
  }

  // sufixo "- Almoço" etc. não é o nome de uma pessoa, é o nome de uma categoria
  // (usuário anotando a categoria, não um dono) — não deixa virar "pessoa" fictícia
  if (explicitDono && Object.keys(categorias).some((c) => normalizeName(c) === explicitDono)) {
    explicitDono = null;
  }

  const titleBase = titleClean.split('(')[0].trim();

  // "sempre atribuir" num parcelado vale como se o nome tivesse sido anotado no Nubank,
  // até a última parcela — mas uma anotação de verdade continua vencendo
  if (!explicitDono && parcela && mes) {
    const rp = encontrarRegraParcela(regrasParcela, titleBase, mes, parcela);
    if (rp) explicitDono = normalizeName(rp.pessoa);
  }

  function regraDono(): string | null {
    for (const [keyword, pessoa] of Object.entries(regras)) {
      // regras antigas criadas via "sempre atribuir" num parcelado guardaram o sufixo
      // " - 3/10" e nunca bateram com nada. Não dá pra saber de que mês eram, então não
      // viram regra de parcelamento — e tirar o sufixo as transformaria em regra
      // permanente pra loja inteira. Continuam sem efeito (a tela de Regras avisa).
      if (PARCELA_EXIBICAO.test(keyword)) continue;
      if (titleBase.includes(keyword.toUpperCase())) return normalizeName(pessoa);
    }
    return null;
  }

  for (const [categoria, palavras] of Object.entries(categorias)) {
    if (palavras.some((p) => titleBase.includes(p))) {
      // regra pode ter sido criada por keyword de comerciante (ex. "IFOOD") ou,
      // via "sempre atribuir" num item já agrupado, pelo nome da própria categoria
      // (ex. "ALMOÇO") — essa segunda forma não bate por substring no título bruto,
      // por isso o fallback direto comparando com o nome da categoria
      const pessoaCategoria = Object.entries(regras).find(
        ([keyword]) => keyword.toUpperCase() === categoria.toUpperCase(),
      )?.[1];
      const regraCategoria = pessoaCategoria ? normalizeName(pessoaCategoria) : null;
      // sem sufixo de nome nem regra, não assume que é do titular — vai pra
      // Não identificados (ex.: "Almoço" sozinho pode ser de qualquer um da casa)
      return {
        exibicao: categoria,
        dono: explicitDono ?? regraDono() ?? regraCategoria ?? SEM_CATEGORIA,
      };
    }
  }

  if (explicitDono && !/^\d+$/.test(explicitDono)) {
    const titleDisplay = titleClean.replace(/\s*-\s*[^-()\n]+$/, '').trim();
    return { exibicao: (titleDisplay || titleClean) + parcelaStr, dono: explicitDono, parcela };
  }

  const rd = regraDono();
  if (rd) {
    return { exibicao: titleClean + parcelaStr, dono: rd, parcela };
  }

  return { exibicao: titleClean + parcelaStr, dono: SEM_CATEGORIA, parcela };
}

function normalizeName(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
}

function inferirMes(rows: Row[]): string {
  const contagem = new Map<string, number>();
  for (const row of rows) {
    const d = row.date ?? '';
    const iso =
      /^(\d{4}-\d{2})-\d{2}$/.exec(d)?.[1] ??
      ((/^\d{2}\/(\d{2})\/(\d{4})$/.exec(d) ?? [])[2]
        ? `${/^\d{2}\/(\d{2})\/(\d{4})$/.exec(d)![2]}-${/^\d{2}\/(\d{2})\/(\d{4})$/.exec(d)![1]}`
        : null);
    if (iso) contagem.set(iso, (contagem.get(iso) ?? 0) + 1);
  }
  if (contagem.size === 0) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
  return [...contagem.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

export function parseFatura(
  csvText: string,
  defaultOwnerRaw = 'EU',
  categorias: Categorias = DEFAULT_CATEGORIAS,
  regrasAlocacao: RegrasAlocacao = {},
  assinaturas: Assinatura[] = [],
  regrasParcela: RegraParcela[] = [],
): RelatorioFatura {
  const defaultOwner = normalizeName(defaultOwnerRaw);
  const { data } = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  const IGNORAR = ['PAGAMENTO RECEBIDO', 'PAGAMENTO EFETUADO'];

  let rows: Row[] = data
    .filter((r) => !IGNORAR.some((ig) => r.title?.toUpperCase().includes(ig)))
    .map((r) => ({ date: r.date, title: r.title, amount: parseAmount(r.amount) }))
    .filter((r) => !isNaN(r.amount));

  const { rows: rowsComAssinaturas, invalidas: invalidasAssinaturas } = expandAssinaturas(
    rows,
    assinaturas,
  );
  const { rows: expandedRows, invalidas: invalidasSplit } = expandSplitRows(
    rowsComAssinaturas,
    defaultOwner,
  );
  rows = expandedRows;
  const invalidas = [...invalidasAssinaturas, ...invalidasSplit];
  const mes = inferirMes(rows);

  rows = rows.map((r) => ({ ...r, title: r.title.toUpperCase() }));

  // chave interna = nome normalizado (sem acentos); display = primeira forma vista
  const porDono = new Map<
    string,
    {
      display: string;
      itensMap: Map<string, { total: number; date: string; dividido: boolean; parcela?: Parcela }>;
    }
  >();

  for (const row of rows) {
    const { exibicao, dono, parcela } = categorizarItem(
      row.title,
      categorias,
      regrasAlocacao,
      regrasParcela,
      mes,
    );
    const key = normalizeName(dono);

    if (!porDono.has(key)) porDono.set(key, { display: dono, itensMap: new Map() });
    const { itensMap } = porDono.get(key)!;

    const isCategoria = Object.keys(categorias).includes(exibicao);
    if (itensMap.has(exibicao)) {
      const atual = itensMap.get(exibicao)!;
      atual.total += row.amount;
      atual.dividido = atual.dividido || !!row.dividido;
      // duas compras com a mesma descrição (mesmo comerciante recorrente) viram um
      // item só com valor somado — igual a um item de categoria, esse valor muda a
      // cada nova compra, então marca "Agrupado" pra chaveEdicao ignorar o valor
      atual.date = 'Agrupado';
    } else {
      itensMap.set(exibicao, {
        total: row.amount,
        date: isCategoria ? 'Agrupado' : row.date,
        dividido: !!row.dividido,
        parcela,
      });
    }
  }

  const relatorioPorPessoa: RelatorioPessoa[] = [];
  let totalFatura = 0;

  for (const [, { display: dono, itensMap }] of porDono.entries()) {
    const itens: Gasto[] = Array.from(itensMap.entries())
      .map(([descricao, { total, date, dividido, parcela }]) => ({
        descricao,
        valor: total,
        data: date,
        ...(dividido && { dividido: true }),
        ...(parcela && { parcela }),
      }))
      .sort((a, b) => b.valor - a.valor);

    const totalIndividual = parseFloat(itens.reduce((s, i) => s + i.valor, 0).toFixed(2));

    totalFatura += totalIndividual;
    relatorioPorPessoa.push({ dono, itens, total_individual: totalIndividual });
  }

  return {
    mes,
    total_fatura: parseFloat(totalFatura.toFixed(2)),
    relatorio_por_pessoa: relatorioPorPessoa,
    ...(invalidas.length > 0 && { anotacoes_invalidas: invalidas }),
  };
}

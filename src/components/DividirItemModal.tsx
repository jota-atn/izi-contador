import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Gasto } from '../types';
import { DivisaoItem, DivisaoShare } from '../storage/divisoesFatura';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import { haptic } from '../utils/haptic';
import {
  ModoDivisao,
  Participante,
  calcularDivisao,
  dividirIgual,
  inferirFormulario,
  parseNumero,
  ajustarPercentuais,
  entrarNaDivisao,
  fecharCem,
} from '../utils/calcularDivisao';
import { SEM_CATEGORIA } from '../parser/parseFatura';
import { IconClose } from './icons/IconClose';
import { IconCheck } from './icons/IconCheck';
import { BarraResumo, SliderPercentual, corPessoa } from './BarraPercentual';
import { PressableEscala } from './anim/PressableEscala';
import { useTheme } from '../hooks/useTheme';
import { ThemeColors } from '../theme/tokens';

interface Props {
  visible: boolean;
  item: Gasto | null;
  donoAtual: string;
  // pessoa que já aparece marcada ao abrir (item que tinha sido movido para outra pessoa)
  preSelecionar?: string;
  pessoas: string[];
  divisaoExistente: DivisaoItem | null;
  onSalvar: (shares: DivisaoShare[]) => void;
  onRemover: () => void;
  onClose: () => void;
}

const MODOS: { key: ModoDivisao; label: string }[] = [
  { key: 'igual', label: 'Igual' },
  { key: 'percentual', label: 'Porcentagem' },
  { key: 'valor', label: 'Valor' },
];

const DICA: Record<ModoDivisao, string> = {
  igual: 'Toque nas pessoas que participaram. O valor é dividido igualmente entre elas.',
  percentual:
    'Arraste ou digite a % de cada pessoa. Os outros se ajustam sozinhos pra fechar 100%, sem mexer em quem você já ajustou.',
  valor: 'Informe quanto cada pessoa paga. O que sobrar fica com o dono da compra.',
};

const fmt = (v: number) => `R$ ${v.toFixed(2)}`;
const pctTexto = (v: number) => String(v).replace('.', ',');

export function DividirItemModal({
  visible,
  item,
  donoAtual,
  preSelecionar,
  pessoas,
  divisaoExistente,
  onSalvar,
  onRemover,
  onClose,
}: Props) {
  const { colors } = useTheme();
  const s = useMemo(() => createStyles(colors), [colors]);
  const kbHeight = useKeyboardHeight();
  const [modo, setModo] = useState<ModoDivisao>('igual');
  const [participantes, setParticipantes] = useState<Participante[]>([]);
  // quando cada pessoa teve a % mexida por último (0 = nunca) — define quem absorve
  // a diferença ao ajustar outra pessoa: primeiro quem nunca foi mexido
  const [toques, setToques] = useState<Record<string, number>>({});
  const contadorToqueRef = useRef(0);
  const [novoNome, setNovoNome] = useState('');
  const [digitandoNome, setDigitandoNome] = useState(false);

  const donoReal = donoAtual !== SEM_CATEGORIA;
  const nomeDono = donoReal ? donoAtual : 'Não identificados';

  useEffect(() => {
    if (!item) return;
    setNovoNome('');
    setDigitandoNome(false);
    setToques({});
    if (divisaoExistente && divisaoExistente.shares.length > 0) {
      const f = inferirFormulario(item.valor, donoAtual, divisaoExistente.shares);
      setModo(f.modo);
      setParticipantes(f.participantes.filter((p) => donoReal || p.pessoa !== donoAtual));
    } else {
      setModo('igual');
      const inicial = preSelecionar ?? (donoReal ? donoAtual : null);
      setParticipantes(
        inicial && inicial !== SEM_CATEGORIA ? [{ pessoa: inicial, entrada: '' }] : [],
      );
    }
  }, [item, divisaoExistente, donoAtual, donoReal, preSelecionar]);

  const resultado = useMemo(
    () => (item ? calcularDivisao(item.valor, donoAtual, participantes, modo) : null),
    [item, donoAtual, participantes, modo],
  );

  if (!item || !resultado) return null;

  const selecionados = new Set(participantes.map((p) => p.pessoa));
  const opcoes = [
    ...(donoReal ? [donoAtual] : []),
    ...pessoas.filter((p) => p !== donoAtual && p !== SEM_CATEGORIA),
  ];
  const extras = participantes.map((p) => p.pessoa).filter((p) => !opcoes.includes(p));
  const valorDe = (pessoa: string) => resultado.valores.find((v) => v.pessoa === pessoa)?.valor;

  const pctsDe = (lista: Participante[]) =>
    lista.map((p) => {
      const v = parseNumero(p.entrada);
      return isNaN(v) ? 0 : v;
    });
  const ordemDe = (lista: Participante[], t = toques) => lista.map((p) => t[p.pessoa] ?? 0);
  const comPcts = (lista: Participante[], pcts: number[]) =>
    lista.map((p, i) => ({ ...p, entrada: pctTexto(pcts[i]) }));

  function distribuirIgual() {
    setToques({});
    setParticipantes((prev) => comPcts(prev, dividirIgual(100, prev.length)));
  }

  function trocarModo(m: ModoDivisao) {
    if (m === modo) return;
    haptic.light();
    setModo(m);
    setToques({});
    setParticipantes((prev) =>
      m === 'percentual'
        ? comPcts(prev, dividirIgual(100, prev.length))
        : prev.map((p) => ({ ...p, entrada: '' })),
    );
  }

  // entrar/sair da divisão no modo %: quem entra divide por igual com quem não foi
  // ajustado; quem sai devolve a parte pra eles — o que você já ajustou fica
  function adicionarParticipante(pessoa: string) {
    const lista = [...participantes, { pessoa, entrada: '0' }];
    setParticipantes(
      modo === 'percentual'
        ? comPcts(lista, entrarNaDivisao(pctsDe(lista), ordemDe(lista)))
        : lista,
    );
  }

  function removerParticipante(pessoa: string) {
    const lista = participantes.filter((p) => p.pessoa !== pessoa);
    const { [pessoa]: _, ...resto } = toques;
    setToques(resto);
    setParticipantes(
      modo === 'percentual' && lista.length > 0
        ? comPcts(lista, fecharCem(pctsDe(lista), ordemDe(lista, resto)))
        : lista,
    );
  }

  function togglePessoa(pessoa: string) {
    haptic.light();
    if (participantes.some((p) => p.pessoa === pessoa)) removerParticipante(pessoa);
    else adicionarParticipante(pessoa);
  }

  // muda a % de uma pessoa (arrastando ou digitando) e reajusta as outras
  function mudarPct(pessoa: string, valor: number, textoDigitado?: string) {
    contadorToqueRef.current += 1;
    const t = { ...toques, [pessoa]: contadorToqueRef.current };
    setToques(t);
    const idx = participantes.findIndex((p) => p.pessoa === pessoa);
    if (idx < 0) return;
    const novos = ajustarPercentuais(
      pctsDe(participantes),
      idx,
      isNaN(valor) ? 0 : valor,
      ordemDe(participantes, t),
    );
    setParticipantes(
      comPcts(participantes, novos).map((p, i) =>
        i === idx && textoDigitado !== undefined ? { ...p, entrada: textoDigitado } : p,
      ),
    );
  }

  function adicionarNovoNome() {
    const nome = novoNome.trim().toUpperCase();
    if (!nome) {
      setDigitandoNome(false);
      return;
    }
    if (!selecionados.has(nome)) adicionarParticipante(nome);
    setNovoNome('');
    setDigitandoNome(false);
  }

  function mudarEntrada(pessoa: string, texto: string) {
    if (modo === 'percentual') {
      mudarPct(pessoa, parseNumero(texto), texto);
      return;
    }
    setParticipantes((prev) =>
      prev.map((p) => (p.pessoa === pessoa ? { ...p, entrada: texto } : p)),
    );
  }

  function handleSalvar() {
    if (resultado!.erro) {
      haptic.warning();
      return;
    }
    if (resultado!.shares.length === 0) {
      // ninguém além do dono ficou com parte — equivale a não dividir
      if (divisaoExistente) onRemover();
      onClose();
      return;
    }
    haptic.success();
    onSalvar(resultado!.shares);
    onClose();
  }

  // sem confirmação: o App mostra um aviso com "Desfazer" logo em seguida
  function handleRemover() {
    haptic.warning();
    onRemover();
    onClose();
  }

  // no modo valor, o dono aparece sempre (fica com o restante) — não dá pra desmarcar
  const linhas =
    modo === 'valor' && donoReal && !selecionados.has(donoAtual)
      ? [{ pessoa: donoAtual, entrada: '' }, ...participantes]
      : participantes;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {/* no Android, gestos dentro de Modal só funcionam com um root próprio */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaView style={s.root}>
          <View style={s.header}>
            <Text style={s.headerTitle}>
              {divisaoExistente ? 'Editar divisão' : 'Dividir compra'}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <IconClose size={18} color={colors.textFaint} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[s.scroll, kbHeight > 0 && { paddingBottom: kbHeight + 24 }]}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={s.valorDisplay}>{fmt(item.valor)}</Text>
            <Text style={s.descDisplay}>{item.descricao}</Text>

            <View style={s.segmented}>
              {MODOS.map((m) => (
                <TouchableOpacity
                  key={m.key}
                  style={[s.segment, modo === m.key && s.segmentAtivo]}
                  onPress={() => trocarModo(m.key)}
                  activeOpacity={0.8}
                >
                  <Text style={[s.segmentText, modo === m.key && s.segmentTextAtivo]}>
                    {m.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={s.hint}>{DICA[modo]}</Text>

            <Text style={s.label}>Quem participou</Text>
            <View style={s.chips}>
              {[...opcoes, ...extras].map((p) => {
                const ativo = selecionados.has(p) || (modo === 'valor' && p === donoAtual);
                const travado = modo === 'valor' && p === donoAtual;
                return (
                  <TouchableOpacity
                    key={p}
                    style={[s.chip, ativo && s.chipAtivo]}
                    onPress={() => !travado && togglePessoa(p)}
                    activeOpacity={travado ? 1 : 0.7}
                  >
                    {ativo && <IconCheck size={10} color={colors.accentTextOn} />}
                    <Text style={[s.chipText, ativo && s.chipTextAtivo]}>
                      {p}
                      {modo === 'valor' && p === donoAtual ? ' (dono)' : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              {!digitandoNome && (
                <TouchableOpacity style={s.chipNovo} onPress={() => setDigitandoNome(true)}>
                  <Text style={s.chipNovoText}>+ Outra pessoa</Text>
                </TouchableOpacity>
              )}
            </View>
            {digitandoNome && (
              <View style={s.novoNomeRow}>
                <TextInput
                  style={[s.input, { flex: 1 }]}
                  placeholder="Nome"
                  placeholderTextColor={colors.placeholder}
                  value={novoNome}
                  onChangeText={setNovoNome}
                  autoCapitalize="characters"
                  autoFocus
                  returnKeyType="done"
                  onSubmitEditing={adicionarNovoNome}
                />
                <TouchableOpacity style={s.btnAddNome} onPress={adicionarNovoNome}>
                  <Text style={s.btnAddNomeText}>Adicionar</Text>
                </TouchableOpacity>
              </View>
            )}

            {linhas.length > 0 && (
              <>
                <View style={s.resumoHeader}>
                  <Text style={s.label}>Quanto cada um paga</Text>
                  {modo === 'percentual' && Object.keys(toques).length > 0 && (
                    <TouchableOpacity onPress={distribuirIgual}>
                      <Text style={s.linkText}>Distribuir igual</Text>
                    </TouchableOpacity>
                  )}
                </View>
                {modo === 'percentual' && linhas.length > 1 && (
                  <BarraResumo percentuais={pctsDe(linhas)} />
                )}
                <View style={s.resumo}>
                  {linhas.map((p, idx) => {
                    const ehRestante = modo === 'valor' && p.pessoa === donoAtual;
                    const editavel = modo !== 'igual' && !ehRestante;
                    const valor = valorDe(p.pessoa);
                    const linha = (
                      <View style={s.linha}>
                        {modo === 'percentual' && (
                          <View style={[s.corDot, { backgroundColor: corPessoa(idx) }]} />
                        )}
                        <Text style={s.linhaNome} numberOfLines={1}>
                          {p.pessoa === SEM_CATEGORIA ? nomeDono : p.pessoa}
                        </Text>
                        {editavel && (
                          <View style={s.entradaWrap}>
                            {modo === 'valor' && <Text style={s.entradaPrefixo}>R$</Text>}
                            <TextInput
                              style={s.entrada}
                              value={p.entrada}
                              onChangeText={(t) => mudarEntrada(p.pessoa, t)}
                              keyboardType="decimal-pad"
                              placeholder="0"
                              placeholderTextColor={colors.placeholder}
                              selectTextOnFocus
                            />
                            {modo === 'percentual' && <Text style={s.entradaSufixo}>%</Text>}
                          </View>
                        )}
                        {ehRestante && <Text style={s.restanteTag}>restante</Text>}
                        {modo !== 'valor' && (
                          <Text style={s.linhaValor}>{valor !== undefined ? fmt(valor) : '—'}</Text>
                        )}
                        {ehRestante && <Text style={s.linhaValor}>{fmt(valor ?? 0)}</Text>}
                      </View>
                    );
                    if (modo !== 'percentual' || linhas.length < 2) {
                      return <View key={p.pessoa}>{linha}</View>;
                    }
                    const pct = parseNumero(p.entrada);
                    return (
                      <View key={p.pessoa} style={s.linhaPct}>
                        {linha}
                        <SliderPercentual
                          valor={isNaN(pct) ? 0 : pct}
                          cor={corPessoa(idx)}
                          onChange={(v) => mudarPct(p.pessoa, v)}
                        />
                      </View>
                    );
                  })}
                </View>
              </>
            )}

            {resultado.erro ? (
              <Text style={s.erro}>{resultado.erro}</Text>
            ) : resultado.excedente > 0 ? (
              <Text style={s.info}>
                Acerto: {fmt(resultado.excedente)} além do valor da compra fica a crédito de{' '}
                {nomeDono}.
              </Text>
            ) : null}
          </ScrollView>

          <View style={s.footer}>
            {divisaoExistente && (
              <TouchableOpacity style={s.btnRemover} onPress={handleRemover}>
                <Text style={s.btnRemoverText}>Desfazer divisão</Text>
              </TouchableOpacity>
            )}
            <PressableEscala
              style={[s.btnSalvar, resultado.erro !== null && s.btnDesabilitado]}
              onPress={handleSalvar}
            >
              <Text style={s.btnSalvarText}>Salvar divisão</Text>
            </PressableEscala>
          </View>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: c.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 24,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    headerTitle: { color: c.textPrimary, fontSize: 17, fontWeight: '800' },
    scroll: { padding: 24, gap: 10 },
    valorDisplay: {
      color: c.accentLight,
      fontSize: 32,
      fontWeight: '900',
      fontFamily: 'monospace',
      marginBottom: 2,
    },
    descDisplay: { color: c.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 8 },
    segmented: {
      flexDirection: 'row',
      backgroundColor: c.bgElevated,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.border,
      padding: 3,
    },
    segment: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
    segmentAtivo: { backgroundColor: c.accentSurfaceBorder },
    segmentText: { color: c.textFaint, fontSize: 13, fontWeight: '700' },
    segmentTextAtivo: { color: '#fff' },
    hint: { color: c.textFaint, fontSize: 12, lineHeight: 18, marginBottom: 6 },
    label: {
      color: c.textFaint,
      fontSize: 11,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginTop: 6,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: c.bgElevated,
      borderWidth: 1,
      borderColor: c.border,
    },
    chipAtivo: { backgroundColor: c.accentSurfaceBorder, borderColor: c.accent },
    chipText: { color: c.textFaint, fontSize: 12, fontWeight: '700' },
    chipTextAtivo: { color: c.accentTextOn },
    chipNovo: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: c.borderStrong,
    },
    chipNovoText: { color: c.accentLight, fontSize: 12, fontWeight: '700' },
    novoNomeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    input: {
      backgroundColor: c.bgElevated,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
      color: c.textValue,
      fontSize: 14,
      fontWeight: '600',
    },
    btnAddNome: {
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderRadius: 12,
      backgroundColor: c.accentSurface,
      borderWidth: 1,
      borderColor: c.accentSurfaceBorder,
    },
    btnAddNomeText: { color: c.accentLight, fontSize: 12, fontWeight: '800' },
    resumoHeader: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
    },
    linkText: { color: c.accentLight, fontSize: 12, fontWeight: '700' },
    resumo: {
      backgroundColor: c.bgElevated,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 6,
    },
    linha: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 8,
      minHeight: 44,
    },
    linhaPct: { paddingBottom: 6 },
    corDot: { width: 8, height: 8, borderRadius: 4 },
    linhaNome: { flex: 1, color: c.textValue, fontSize: 13, fontWeight: '700' },
    linhaValor: {
      color: c.accentLight,
      fontSize: 13,
      fontWeight: '700',
      fontFamily: 'monospace',
      minWidth: 84,
      textAlign: 'right',
    },
    entradaWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.bg,
      borderWidth: 1,
      borderColor: c.borderStrong,
      borderRadius: 10,
      paddingHorizontal: 10,
    },
    entradaPrefixo: { color: c.textFaint, fontSize: 12, fontWeight: '700', marginRight: 4 },
    entradaSufixo: { color: c.textFaint, fontSize: 12, fontWeight: '700', marginLeft: 2 },
    entrada: {
      color: c.textValue,
      fontSize: 14,
      fontWeight: '700',
      minWidth: 56,
      paddingVertical: 6,
      textAlign: 'right',
    },
    restanteTag: { color: c.textFaint, fontSize: 11, fontWeight: '600', fontStyle: 'italic' },
    erro: { color: c.pending, fontSize: 12, fontWeight: '700', textAlign: 'center', marginTop: 4 },
    info: {
      color: c.textFaint,
      fontSize: 12,
      fontWeight: '600',
      textAlign: 'center',
      marginTop: 4,
    },
    footer: {
      gap: 10,
      padding: 24,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },
    btnRemover: {
      paddingVertical: 12,
      borderRadius: 14,
      backgroundColor: c.dangerSurface,
      borderWidth: 1,
      borderColor: c.dangerBorder,
      alignItems: 'center',
    },
    btnRemoverText: { color: c.danger, fontSize: 13, fontWeight: '800' },
    btnSalvar: {
      paddingVertical: 14,
      borderRadius: 14,
      backgroundColor: c.accentSurfaceBorder,
      alignItems: 'center',
    },
    btnDesabilitado: { opacity: 0.4 },
    btnSalvarText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  });
}

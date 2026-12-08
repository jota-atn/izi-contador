import './global.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { entradaCascata } from './src/components/anim/entradas';

import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';

import { ChaveItem, ComponenteItem, Gasto, RelatorioFatura, RelatorioPessoa } from './src/types';
import { DivisaoShare } from './src/storage/divisoesFatura';
import { Edicao } from './src/storage/edicoesFatura';
import { migrateDbAsync } from './src/storage/db';
import { useGoogleAuth } from './src/auth/useGoogleAuth';
import { useRelatorio } from './src/hooks/useRelatorio';
import { useCategorias } from './src/hooks/useCategorias';
import { useHistorico } from './src/hooks/useHistorico';
import { useRegrasAlocacao } from './src/hooks/useRegrasAlocacao';
import { useAssinaturas } from './src/hooks/useAssinaturas';
import { usePessoasContato } from './src/hooks/usePessoasContato';
import { useRegrasParcela } from './src/hooks/useRegrasParcela';
import { useEstadoFatura } from './src/hooks/useEstadoFatura';
import { useAvisosDispensados } from './src/hooks/useAvisosDispensados';
import { useEdicoesFatura } from './src/hooks/useEdicoesFatura';
import { useEdicoesOrfas } from './src/hooks/useEdicoesOrfas';
import { useDivisoesFatura } from './src/hooks/useDivisoesFatura';
import { useDivisoesOrfas } from './src/hooks/useDivisoesOrfas';
import { useEdicoesTodosMeses } from './src/hooks/useEdicoesTodosMeses';
import { useDivisoesTodosMeses } from './src/hooks/useDivisoesTodosMeses';
import { usePixKey } from './src/hooks/usePixKey';
import { LoadingScreen } from './src/components/LoadingScreen';
import { ErrorScreen } from './src/components/ErrorScreen';
import { LoginScreen } from './src/components/LoginScreen';
import { TotalCard } from './src/components/TotalCard';
import { PieChartCard } from './src/components/PieChartCard';
import { PersonCard } from './src/components/PersonCard';
import { SemCategoriaCard } from './src/components/SemCategoriaCard';
import { AnotacoesInvalidasCard } from './src/components/AnotacoesInvalidasCard';
import { EdicoesOrfasCard, OrfaRow } from './src/components/EdicoesOrfasCard';
import { EdicoesModal } from './src/components/EdicoesModal';
import { DividirItemModal } from './src/components/DividirItemModal';
import { AutomacaoModal } from './src/components/AutomacaoModal';
import { BackupModal } from './src/components/BackupModal';
import { EditarItemModal } from './src/components/EditarItemModal';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { TutorialModal } from './src/components/TutorialModal';
import { PixKeyModal } from './src/components/PixKeyModal';
import { QRCodeModal } from './src/components/QRCodeModal';
import { HeaderMenu } from './src/components/HeaderMenu';
import { MonthSelector } from './src/components/MonthSelector';
import { SearchBar } from './src/components/SearchBar';
import { IconShare } from './src/components/icons/IconShare';
import { IconSliders } from './src/components/icons/IconSliders';
import { IconBook } from './src/components/icons/IconBook';
import { IconCard } from './src/components/icons/IconCard';
import { IconLogOut } from './src/components/icons/IconLogOut';
import { IconBarChart } from './src/components/icons/IconBarChart';
import { IconSparkle } from './src/components/icons/IconSparkle';
import { IconBell } from './src/components/icons/IconBell';
import { ModalNotificacoes } from './src/components/ModalNotificacoes';
import { Toast, ToastInfo } from './src/components/Toast';
import { NovaVersaoFaturaCard } from './src/components/NovaVersaoFaturaCard';
import { compararFaturas, resumirDiff } from './src/utils/compararFaturas';
import { descartarAlteracoesMes } from './src/storage/descartarAlteracoes';
import { OnboardingModal } from './src/components/OnboardingModal';
import { useNotificacoes } from './src/hooks/useNotificacoes';
import { useOnboarding } from './src/hooks/useOnboarding';
import { EstatsScreen } from './src/screens/EstatsScreen';
import { IziBotScreen } from './src/screens/IziBotScreen';
import { SEM_CATEGORIA } from './src/parser/parseFatura';
import { formatSincronizacao, nomeMes } from './src/utils/meses';
import { aplicarEdicoes } from './src/utils/aplicarEdicoes';
import { aplicarDivisoes } from './src/utils/aplicarDivisoes';
import { aplicarHistoricoCompleto } from './src/utils/aplicarHistoricoCompleto';
import { descreverEdicao, descreverDivisao } from './src/utils/descreverEdicao';
import { filtrarPessoas } from './src/utils/busca';
import { haptic } from './src/utils/haptic';
import { hashFatura } from './src/utils/hashFatura';
import { exportarPdf } from './src/utils/exportarPdf';
import { exportarBackup, importarBackup } from './src/utils/backupIO';
import { exportarCsv } from './src/utils/exportarCsv';
import { reconciliarEdicoesResync, reconciliarDivisoesResync } from './src/utils/reconciliarFatura';
import { IconDatabase } from './src/components/icons/IconDatabase';
import { IconEdit } from './src/components/icons/IconEdit';
import { IconSun } from './src/components/icons/IconSun';
import { IconMoon } from './src/components/icons/IconMoon';
import { ThemeProvider, useTheme } from './src/hooks/useTheme';
import { ThemeColors } from './src/theme/tokens';

// troca de aba: o conteúdo novo aparece com um fade curto em vez de pular
const trocaAba = FadeIn.duration(200).reduceMotion(ReduceMotion.System);

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <SQLiteProvider databaseName="izicont.db" onInit={migrateDbAsync}>
            <ErrorBoundary>
              <AppShell />
            </ErrorBoundary>
          </SQLiteProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function AppShell() {
  const { mode } = useTheme();
  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <AppContent />
    </>
  );
}

function AppContent() {
  const { colors, mode, toggle: toggleTema } = useTheme();
  const insets = useSafeAreaInsets();
  const tabS = useMemo(() => createTabStyles(colors), [colors]);
  const db = useSQLiteContext();
  const {
    status: authStatus,
    userName,
    userEmail,
    signIn,
    signOut,
    getAccessToken,
  } = useGoogleAuth();
  const {
    categorias,
    loaded: categoriasLoaded,
    addKeyword,
    removeKeyword,
    addCategoria,
    removeCategoria,
    reset,
  } = useCategorias(userEmail);
  const { regras, loaded: regrasLoaded, addRegra, removeRegra } = useRegrasAlocacao(userEmail);
  const {
    assinaturas,
    loaded: assinaturasLoaded,
    salvarAssinatura,
    removerAssinatura,
  } = useAssinaturas(userEmail);
  const { contatos, loaded: contatosLoaded, salvarContato } = usePessoasContato(userEmail);
  const {
    regrasParcela,
    loaded: regrasParcelaLoaded,
    addRegraParcela,
    removeRegraParcela,
  } = useRegrasParcela(userEmail);
  const prefsLoaded =
    categoriasLoaded && regrasLoaded && assinaturasLoaded && contatosLoaded && regrasParcelaLoaded;
  const { getEstado, toggleOculto, togglePago, marcarTodosPago } = useEstadoFatura(userEmail);
  const { isDispensado, dispensar } = useAvisosDispensados(userEmail);
  const { state, refresh } = useRelatorio(
    getAccessToken,
    authStatus,
    userName,
    categorias,
    regras,
    assinaturas,
    regrasParcela,
    prefsLoaded,
  );
  const { historico, meses, upsert } = useHistorico(userEmail);
  const [mesSelecionado, setMesSelecionado] = useState('');
  const {
    edicoes,
    salvar: salvarEdicao,
    remover: removerEdicao,
    reload: reloadEdicoes,
  } = useEdicoesFatura(userEmail, mesSelecionado);
  const {
    orfas,
    remover: dispensarOrfa,
    reload: reloadOrfas,
  } = useEdicoesOrfas(userEmail, mesSelecionado);
  const {
    divisoes,
    salvar: salvarDivisaoItem,
    remover: removerDivisaoItem,
    reload: reloadDivisoes,
  } = useDivisoesFatura(userEmail, mesSelecionado);
  const {
    orfas: divisoesOrfas,
    remover: dispensarDivisaoOrfa,
    reload: reloadDivisoesOrfas,
  } = useDivisoesOrfas(userEmail, mesSelecionado);
  const { edicoesPorMes, reload: reloadEdicoesTodosMeses } = useEdicoesTodosMeses(userEmail);
  const { divisoesPorMes, reload: reloadDivisoesTodosMeses } = useDivisoesTodosMeses(userEmail);
  const { pixKey, salvarPixKey } = usePixKey(userEmail);
  const {
    diaFechamento,
    salvar: salvarNotif,
    cancelar: cancelarNotif,
  } = useNotificacoes(userEmail);
  const {
    mostrar: mostrarOnboarding,
    marcarVisto,
    rever: reverOnboarding,
  } = useOnboarding(userEmail);
  const [showAutomacao, setShowAutomacao] = useState(false);
  const [showNotificacoes, setShowNotificacoes] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showPixKey, setShowPixKey] = useState(false);
  const [showBackup, setShowBackup] = useState(false);
  const [showEdicoes, setShowEdicoes] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [itemEditando, setItemEditando] = useState<{ item: Gasto; donoAtual: string } | null>(null);
  const [itemDividindo, setItemDividindo] = useState<{
    item: Gasto;
    donoAtual: string;
    preSelecionar?: string;
    chave: ChaveItem; // chave do item original em divisoes_v1
    // item que foi movido/renomeado no app: ao salvar a divisão, o dono da edição sai
    // (a divisão já define com quem cada parte fica) e só o nome fica
    edicaoAnterior?: Edicao;
    // nome que as partes da divisão herdam; null = nome original; undefined = parte de
    // uma divisão já existente, não mexe nas edições
    nomeBase?: string | null;
  } | null>(null);
  const [pessoaQR, setPessoaQR] = useState<{ pessoa: RelatorioPessoa; mes: string } | null>(null);
  const [termoBusca, setTermoBusca] = useState('');
  const [activeTab, setActiveTab] = useState<'fatura' | 'stats' | 'bot'>('fatura');
  const [tabBarHeight, setTabBarHeight] = useState(0);
  const [tabBarWidth, setTabBarWidth] = useState(0);
  // indicador da aba ativa desliza entre as abas
  const indicadorX = useSharedValue(0);
  useEffect(() => {
    const idx = ['fatura', 'stats', 'bot'].indexOf(activeTab);
    indicadorX.value = withTiming((idx * tabBarWidth) / 3, {
      duration: 260,
      easing: Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    });
  }, [activeTab, tabBarWidth, indicadorX]);
  const indicadorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicadorX.value }],
  }));
  const [toast, setToast] = useState<ToastInfo | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const donoAtualRef = useRef('');
  const historicoRef = useRef(historico);
  const promptadoRef = useRef<string | null>(null);
  const refreshManualRef = useRef(false);
  const mostrarToastRef = useRef<((m: string) => void) | null>(null);
  // versão nova da fatura esperando a pessoa decidir (card no topo da aba Fatura)
  const [atualizacao, setAtualizacao] = useState<{
    mes: string;
    data: RelatorioFatura;
    resumo: string;
  } | null>(null);
  const mesSelecionadoRef = useRef(mesSelecionado);

  useEffect(() => {
    historicoRef.current = historico;
  }, [historico]);

  useEffect(() => {
    mesSelecionadoRef.current = mesSelecionado;
    // o "Desfazer" pendente se refere ao mês anterior — não deixa aplicar em outro mês
    setToast(null);
  }, [mesSelecionado]);

  useEffect(() => {
    if (!userEmail) {
      setMesSelecionado('');
    }
  }, [userEmail]);

  useEffect(() => {
    if (state.status !== 'success') return;
    const { mes } = state.data;
    // só define o mês inicial — não força o usuário a sair do mês que ele
    // navegou manualmente toda vez que a fatura ressincroniza (pull-to-refresh, reload)
    setMesSelecionado((atual) => atual || mes);

    const existing = historicoRef.current[mes];
    if (!existing || hashFatura(existing) === hashFatura(state.data)) {
      upsert(mes, { ...state.data, sincronizadoEm: new Date().toISOString() });
      // nada mudou (ou é a primeira sincronização) — não há motivo para apagar
      // as edições/alocações já feitas pelo usuário nesse mês
      if (existing && refreshManualRef.current) {
        mostrarToastRef.current?.('Fatura sem novidades. Suas edições continuam');
      }
      refreshManualRef.current = false;
      return;
    }

    const alertKey = `${mes}:${hashFatura(state.data)}`;
    if (promptadoRef.current === alertKey) return;
    promptadoRef.current = alertKey;
    refreshManualRef.current = false;
    setAtualizacao({
      mes,
      data: state.data,
      resumo: resumirDiff(compararFaturas(existing, state.data)),
    });
  }, [state, upsert]);

  async function recarregarAlteracoes(mes: string) {
    if (mes === mesSelecionadoRef.current) {
      await Promise.all([reloadEdicoes(), reloadDivisoes(), reloadOrfas(), reloadDivisoesOrfas()]);
    }
    // "todos os meses" alimenta IziStats/IziBot, que agregam o histórico inteiro —
    // recarrega sempre, independente de qual mês ressincronizou
    await Promise.all([reloadEdicoesTodosMeses(), reloadDivisoesTodosMeses()]);
  }

  async function aplicarAtualizacao(descartarEdicoes: boolean) {
    if (!atualizacao) return;
    const { mes, data } = atualizacao;
    setAtualizacao(null);
    upsert(mes, { ...data, sincronizadoEm: new Date().toISOString() });
    if (descartarEdicoes) {
      await descartarAlteracoesMes(db, userEmail, mes);
    } else {
      // preserva as edições/divisões cuja chave (desc|data|valor) ainda existe nos itens
      // novos; as que não existem mais viram avisos de divergência em vez de sumir sem aviso
      await Promise.all([
        reconciliarEdicoesResync(db, userEmail, mes, data),
        reconciliarDivisoesResync(db, userEmail, mes, data),
      ]);
    }
    await recarregarAlteracoes(mes);
    haptic.success();
    mostrarToast(
      descartarEdicoes
        ? 'Fatura atualizada do zero'
        : 'Fatura atualizada. Suas edições foram mantidas',
    );
  }

  function confirmarAtualizarDoZero() {
    Alert.alert(
      'Começar do zero?',
      'A fatura é atualizada e todas as edições e divisões feitas no app neste mês são descartadas. Marcações de pago e suas regras continuam.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Descartar edições',
          style: 'destructive',
          onPress: () => aplicarAtualizacao(true),
        },
      ],
    );
  }

  function confirmarRestaurarOriginal() {
    const mes = mesSelecionado;
    Alert.alert(
      'Restaurar fatura original?',
      `Todas as edições e divisões feitas no app em ${nomeMes(mes)} são descartadas. Marcações de pago e suas regras continuam.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restaurar',
          style: 'destructive',
          onPress: async () => {
            await descartarAlteracoesMes(db, userEmail, mes);
            await recarregarAlteracoes(mes);
            setShowEdicoes(false);
            mostrarToast('Fatura restaurada ao original');
          },
        },
      ],
    );
  }

  const dadosBrutos = useMemo(
    () =>
      (mesSelecionado && historico[mesSelecionado]) ||
      (state.status === 'success' ? state.data : null),
    [mesSelecionado, historico, state],
  );

  const dadosComDivisoes = useMemo(
    () => (dadosBrutos ? aplicarDivisoes(dadosBrutos, divisoes, edicoes) : null),
    [dadosBrutos, divisoes, edicoes],
  );

  const dadosExibidos = useMemo(
    () => (dadosComDivisoes ? aplicarEdicoes(dadosComDivisoes, edicoes) : null),
    [dadosComDivisoes, edicoes],
  );

  // histórico com edições/divisões aplicadas em todos os meses — só pra telas que agregam
  // vários meses de uma vez (IziStats, IziBot); a aba Fatura usa dadosExibidos acima
  const historicoCompleto = useMemo(
    () => aplicarHistoricoCompleto(historico, edicoesPorMes, divisoesPorMes),
    [historico, edicoesPorMes, divisoesPorMes],
  );

  const pessoas = useMemo(
    () => dadosExibidos?.relatorio_por_pessoa.filter((p) => p.dono !== SEM_CATEGORIA) ?? [],
    [dadosExibidos],
  );

  const nomesPessoas = useMemo(() => pessoas.map((p) => p.dono), [pessoas]);

  const semCategoria = useMemo(
    () => dadosExibidos?.relatorio_por_pessoa.find((p) => p.dono === SEM_CATEGORIA),
    [dadosExibidos],
  );

  // só mostra avisos de anotação inválida no mês mais recente — meses antigos ficam
  // arquivados sem o aviso, e itens já dispensados não voltam a aparecer nesse mês
  // a não ser que o próprio item mude (soma/valor diferentes na resincronização)
  const avisosAtivos = useMemo(() => {
    if (!dadosExibidos || mesSelecionado !== meses[0]) return [];
    return (dadosExibidos.anotacoes_invalidas ?? []).filter(
      (item) => !isDispensado(mesSelecionado, item),
    );
  }, [dadosExibidos, mesSelecionado, meses, isDispensado]);

  const itensOrfaos = useMemo<OrfaRow[]>(() => {
    const deEdicoes: OrfaRow[] = orfas.map((ed) => ({
      key: `ed-${ed.item_desc}-${ed.item_data}-${ed.item_valor}`,
      titulo: ed.item_desc,
      descricaoPerda: descreverEdicao(ed),
      onDispensar: () => dispensarOrfa(ed),
    }));
    const deDivisoes: OrfaRow[] = divisoesOrfas.map((d) => ({
      key: `div-${d.item_desc}-${d.item_data}-${d.item_valor}`,
      titulo: d.item_desc,
      descricaoPerda: descreverDivisao(d),
      onDispensar: () =>
        dispensarDivisaoOrfa({
          mes: mesSelecionado,
          item_desc: d.item_desc,
          item_data: d.item_data,
          item_valor: d.item_valor,
        }),
    }));
    return [...deEdicoes, ...deDivisoes];
  }, [orfas, divisoesOrfas, mesSelecionado, dispensarOrfa, dispensarDivisaoOrfa]);

  const idxMes = meses.indexOf(mesSelecionado);
  const mesAnterior = meses[idxMes + 1];
  const totalAnterior = mesAnterior ? historico[mesAnterior]?.total_fatura : undefined;

  const buscaAtiva = termoBusca.trim().length > 0;

  const { pessoasFiltradas, totalItens, totalFiltrados } = useMemo(
    () => filtrarPessoas(pessoas, termoBusca),
    [pessoas, termoBusca],
  );

  const pessoasOrdenadas = useMemo(
    () =>
      pessoasFiltradas
        .map((pf) => pf.pessoa)
        .sort((a, b) => {
          if (buscaAtiva) return b.total_individual - a.total_individual;
          const aPago = getEstado(mesSelecionado, a.dono).pago ? 1 : 0;
          const bPago = getEstado(mesSelecionado, b.dono).pago ? 1 : 0;
          if (aPago !== bPago) return aPago - bPago;
          return b.total_individual - a.total_individual;
        }),
    [pessoasFiltradas, buscaAtiva, getEstado, mesSelecionado],
  );

  const pagamentoStatus = useMemo(
    () =>
      pessoas.reduce(
        (acc, p) => {
          if (getEstado(mesSelecionado, p.dono).pago) {
            acc.totalPago += p.total_individual;
            acc.numPago += 1;
          } else {
            acc.totalPendente += p.total_individual;
            acc.numPendente += 1;
          }
          return acc;
        },
        { totalPago: 0, numPago: 0, totalPendente: 0, numPendente: 0 },
      ),
    [pessoas, getEstado, mesSelecionado],
  );

  const mostrarToast = useCallback((mensagem: string, desfazer?: () => void) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), mensagem, desfazer });
    toastTimerRef.current = setTimeout(() => setToast(null), desfazer ? 5000 : 2500);
  }, []);

  useEffect(
    () => () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    },
    [],
  );

  function handleDesfazerToast() {
    const fn = toast?.desfazer;
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(null);
    if (fn) {
      haptic.light();
      fn();
    }
  }

  // getEstado muda a cada toggle — lido por ref pra handleTogglePago ficar estável
  // e não re-renderizar todos os PersonCards (memo) a cada mudança
  const getEstadoRef = useRef(getEstado);
  useEffect(() => {
    getEstadoRef.current = getEstado;
  }, [getEstado]);

  const handleTogglePago = useCallback(
    (mes: string, dono: string) => {
      const estavaPago = getEstadoRef.current(mes, dono).pago;
      togglePago(mes, dono);
      mostrarToast(estavaPago ? `${dono} voltou para pendente` : `${dono} marcado como pago`, () =>
        togglePago(mes, dono),
      );
    },
    [togglePago, mostrarToast],
  );

  useEffect(() => {
    mostrarToastRef.current = mostrarToast;
  }, [mostrarToast]);

  async function onRefresh() {
    setRefreshing(true);
    refreshManualRef.current = true;
    // puxar de novo reabre o card de versão nova, caso a pessoa tenha tocado "Agora não"
    promptadoRef.current = null;
    const r = await refresh();
    setRefreshing(false);
    if (!r.ok) {
      refreshManualRef.current = false;
      mostrarToast(`Não deu pra sincronizar: ${r.message}`);
    }
  }

  const handleEditarItem = useCallback((item: Gasto, dono: string) => {
    donoAtualRef.current = dono;
    setItemEditando({ item, donoAtual: dono });
  }, []);

  // guarda o estado da edição antes de mudar, pra o "Desfazer" do toast voltar exatamente nele
  // item já editado guarda a chave de antes da edição (a descrição pode ter mudado) —
  // é ela que identifica a linha em edicoes_v1
  function chaveOriginal(item: Gasto) {
    return (
      item.origemEdicao ?? {
        item_desc: item.descricao,
        item_data: item.data,
        item_valor: item.valor,
      }
    );
  }

  function edicaoDaChave(k: ChaveItem) {
    return edicoes.find(
      (e) =>
        e.item_desc === k.item_desc && e.item_data === k.item_data && e.item_valor === k.item_valor,
    );
  }

  // uma linha pode juntar várias compras (ex.: itens renomeados pra "ALMOÇO" somados ao
  // ALMOÇO que já existia) — mover/renomear/excluir a linha vale pra todas elas
  function componentesDe(item: Gasto, dono: string): ComponenteItem[] {
    return (
      item.componentes ?? [{ chave: chaveOriginal(item), donoOriginal: item.donoOriginal ?? dono }]
    );
  }

  function snapshotEdicao(item: Gasto, dono: string) {
    const mes = mesSelecionado;
    const anteriores = componentesDe(item, dono).map((c) => ({
      chave: { mes, ...c.chave },
      anterior: edicaoDaChave(c.chave),
    }));
    return async () => {
      for (const { chave, anterior } of anteriores) {
        if (anterior) await salvarEdicao(anterior);
        else await removerEdicao(chave);
      }
      await reloadEdicoesTodosMeses();
    };
  }

  // grava a edição em cada compra da linha, comparando com o estado de cada uma ANTES
  // de qualquer edição (ex.: item já movido pra MARIA que agora só foi renomeado
  // continua com MARIA; nome igual ao original não vira edição)
  async function aplicarEmComponentes(
    item: Gasto,
    dono: string,
    mudanca: { novoDono: string; novaDesc: string } | 'excluir',
  ) {
    for (const c of componentesDe(item, dono)) {
      const chave = { mes: mesSelecionado, ...c.chave };
      if (mudanca === 'excluir') {
        await salvarEdicao({ ...chave, novo_dono: null, nova_desc: null, deletado: true });
        continue;
      }
      const novo_dono = mudanca.novoDono !== c.donoOriginal ? mudanca.novoDono : null;
      const nova_desc = mudanca.novaDesc !== c.chave.item_desc ? mudanca.novaDesc : null;
      if (novo_dono === null && nova_desc === null) await removerEdicao(chave);
      else await salvarEdicao({ ...chave, novo_dono, nova_desc, deletado: false });
    }
    await reloadEdicoesTodosMeses();
  }

  async function handleSalvarEdicao(novoDono: string, novaDesc: string) {
    if (!itemEditando) return;
    const { item } = itemEditando;
    const dono = donoAtualRef.current;
    if (novoDono === dono && novaDesc === item.descricao) return; // nada mudou
    const restaurar = snapshotEdicao(item, dono);
    await aplicarEmComponentes(item, dono, { novoDono, novaDesc });
    mostrarToast(
      novoDono !== dono ? `Movido para ${novoDono}` : 'Item renomeado',
      () => void restaurar(),
    );
  }

  // atribuição com um toque no card "Não identificados" — mesmo efeito de abrir o
  // EditarItemModal, escolher a pessoa e salvar
  async function handleAtribuirRapido(item: Gasto, pessoa: string) {
    haptic.light();
    const restaurar = snapshotEdicao(item, SEM_CATEGORIA);
    await aplicarEmComponentes(item, SEM_CATEGORIA, {
      novoDono: pessoa,
      novaDesc: item.descricao,
    });
    mostrarToast(`"${item.descricao}" foi para ${pessoa}`, () => void restaurar());
  }

  async function handleDeletarItem() {
    if (!itemEditando) return;
    const { item, donoAtual } = itemEditando;
    const restaurar = snapshotEdicao(item, donoAtual);
    await aplicarEmComponentes(item, donoAtual, 'excluir');
    mostrarToast(`"${item.descricao}" removido da fatura`, () => void restaurar());
  }

  // `novaDesc`: nome digitado no EditarItemModal antes de tocar em "Dividir compra" —
  // as partes da divisão levam esse nome
  function handleAbrirDivisao(novaDesc: string) {
    if (!itemEditando) return;
    const { item, donoAtual } = itemEditando;
    if (item.componentes && item.componentes.length > 1) {
      Alert.alert(
        'Não dá pra dividir esta linha',
        'Ela junta compras diferentes com o mesmo nome. Para dividir, desfaça a renomeação de uma delas em Menu → Alterações deste mês.',
      );
      return;
    }
    if (item.origemDivisao) {
      // parte de uma divisão: reabre a divisão do item original
      setItemDividindo({ item, donoAtual, chave: item.origemDivisao });
      return;
    }
    const chave = chaveOriginal(item);
    const ed = item.editado ? edicaoDaChave(chave) : undefined;
    const nome = novaDesc !== item.descricao ? novaDesc : (ed?.nova_desc ?? null);
    const nomeBase = nome && nome !== chave.item_desc ? nome : null;
    setItemDividindo({
      item: {
        ...item,
        descricao: nomeBase ?? chave.item_desc,
        data: chave.item_data,
        valor: chave.item_valor,
        editado: false,
      },
      donoAtual: item.donoOriginal ?? donoAtual,
      // item movido: divide o item original, já com o dono atual marcado
      preSelecionar: ed?.novo_dono ? donoAtual : undefined,
      chave,
      edicaoAnterior: ed,
      nomeBase,
    });
  }

  const divisaoExistente = useMemo(() => {
    if (!itemDividindo) return null;
    const { chave } = itemDividindo;
    return (
      divisoes.find(
        (d) =>
          d.item_desc === chave.item_desc &&
          d.item_data === chave.item_data &&
          d.item_valor === chave.item_valor,
      ) ?? null
    );
  }, [divisoes, itemDividindo]);

  async function handleSalvarDivisao(shares: DivisaoShare[]) {
    if (!itemDividindo) return;
    const { chave, edicaoAnterior, nomeBase } = itemDividindo;
    const mes = mesSelecionado;
    const anteriores = divisaoExistente?.shares;
    // a divisão já define com quem cada parte fica, então o dono de uma edição anterior
    // sai; o nome (renomeado antes ou digitado agora) fica, e as partes herdam ele
    const mexeNaEdicao = nomeBase !== undefined;
    await salvarDivisaoItem(chave, shares);
    if (mexeNaEdicao) {
      if (nomeBase) {
        await salvarEdicao({
          mes,
          ...chave,
          novo_dono: null,
          nova_desc: nomeBase,
          deletado: false,
        });
      } else if (edicaoAnterior) {
        await removerEdicao(edicaoAnterior);
      }
      await reloadEdicoesTodosMeses();
    }
    await reloadDivisoesTodosMeses();
    mostrarToast('Divisão salva', async () => {
      if (anteriores) await salvarDivisaoItem(chave, anteriores);
      else await removerDivisaoItem({ mes, ...chave });
      if (mexeNaEdicao) {
        if (edicaoAnterior) await salvarEdicao(edicaoAnterior);
        else await removerEdicao({ mes, ...chave });
        await reloadEdicoesTodosMeses();
      }
      await reloadDivisoesTodosMeses();
    });
  }

  async function handleRemoverDivisao() {
    if (!itemDividindo) return;
    const { chave } = itemDividindo;
    const anteriores = divisaoExistente?.shares;
    await removerDivisaoItem({ mes: mesSelecionado, ...chave });
    await reloadDivisoesTodosMeses();
    if (anteriores) {
      mostrarToast('Divisão desfeita', async () => {
        await salvarDivisaoItem(chave, anteriores);
        await reloadDivisoesTodosMeses();
      });
    }
  }

  function handleSignOut() {
    Alert.alert('Sair', 'Deseja mesmo sair da sua conta?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: signOut },
    ]);
  }

  function handleToggleTema() {
    haptic.light();
    toggleTema();
  }

  function handlePagarFatura() {
    const mes = mesSelecionado;
    const pendentes = pessoas.map((p) => p.dono).filter((d) => !getEstado(mes, d).pago);
    if (pendentes.length === 0) return;
    marcarTodosPago(mes, pendentes);
    haptic.success();
    mostrarToast(
      `${pendentes.length} ${pendentes.length === 1 ? 'pessoa marcada' : 'pessoas marcadas'} como paga${pendentes.length === 1 ? '' : 's'}`,
      () => pendentes.forEach((d) => togglePago(mes, d)),
    );
  }

  const compartilharResumo = async () => {
    if (!dadosExibidos) return;
    const linhas = dadosExibidos.relatorio_por_pessoa
      .filter((p) => p.dono !== SEM_CATEGORIA)
      .map((p) => {
        const itens = p.itens.map((i) => `${i.descricao} - ${i.valor.toFixed(2)}`).join('\n');
        return `${p.dono}\n${itens}\nTotal = ${p.total_individual.toFixed(2)}`;
      });
    if (pixKey) linhas.push(`Pix: ${pixKey}`);
    await Share.share({ message: linhas.join('\n\n') });
  };

  const compartilharPendentes = async () => {
    const pendentes = pessoas.filter((p) => !getEstado(mesSelecionado, p.dono).pago);
    if (pendentes.length === 0) return;
    const linhas = pendentes.map((p) => {
      const itens = p.itens.map((i) => `${i.descricao} - ${i.valor.toFixed(2)}`).join('\n');
      return `${p.dono}\n${itens}\nTotal = ${p.total_individual.toFixed(2)}`;
    });
    if (pixKey) linhas.push(`Pix: ${pixKey}`);
    await Share.share({ message: linhas.join('\n\n') });
  };

  const exportarRelatorioPdf = async () => {
    if (!dadosExibidos) return;
    const estadoPorPessoa: Record<string, { pago: boolean }> = {};
    dadosExibidos.relatorio_por_pessoa.forEach((p) => {
      const est = getEstado(mesSelecionado, p.dono);
      estadoPorPessoa[p.dono] = { pago: est.pago };
    });
    await exportarPdf(dadosExibidos, estadoPorPessoa);
  };

  const handleExportarBackup = async () => {
    try {
      await exportarBackup(db, userEmail);
    } catch (e) {
      console.error('[App] exportarBackup falhou:', e);
      Alert.alert('Erro', 'Não foi possível gerar o backup.');
    }
  };

  const handleExportarCsv = async () => {
    try {
      await exportarCsv(historicoCompleto, meses, categorias, getEstado);
    } catch (e) {
      console.error('[App] exportarCsv falhou:', e);
      Alert.alert('Erro', 'Não foi possível gerar a planilha.');
    }
  };

  const handleImportarBackup = () => {
    Alert.alert(
      'Importar backup',
      'Isso substitui todos os dados atuais deste usuário (faturas, edições, categorias, regras, assinaturas e chave Pix) pelos dados do arquivo escolhido. Deseja continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Importar',
          style: 'destructive',
          onPress: async () => {
            try {
              const backup = await importarBackup(db, userEmail);
              if (!backup) return; // usuário cancelou a seleção do arquivo
              try {
                const Updates = await import('expo-updates');
                if (Updates.isEnabled) {
                  await Updates.reloadAsync();
                  return;
                }
              } catch {}
              Alert.alert(
                'Backup importado',
                'Feche e abra o app novamente para ver os dados restaurados.',
              );
            } catch (e) {
              console.error('[App] importarBackup falhou:', e);
              Alert.alert(
                'Erro',
                'Não foi possível importar o backup. Verifique se o arquivo é válido.',
              );
            }
          },
        },
      ],
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {authStatus === 'loading' && <LoadingScreen message="Verificando autenticação..." />}

      {authStatus === 'unauthenticated' && <LoginScreen onSignIn={signIn} />}

      {authStatus === 'authenticated' && state.status === 'auth_expired' && (
        <ErrorScreen message="Sessão expirada. Faça login novamente." onRetry={signOut} />
      )}

      {authStatus === 'authenticated' &&
        (state.status === 'loading' || state.status === 'idle') && (
          <LoadingScreen message="Sincronizando faturas..." />
        )}

      {authStatus === 'authenticated' && state.status === 'error' && (
        <ErrorScreen message={state.message} onRetry={refresh} />
      )}

      {authStatus === 'authenticated' && state.status === 'success' && dadosExibidos && (
        <SafeAreaView
          style={{ flex: 1, backgroundColor: colors.bg }}
          edges={['top', 'left', 'right']}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 24,
              paddingVertical: 16,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}
          >
            <View>
              <Text
                style={{
                  color: colors.textPrimary,
                  fontSize: 20,
                  fontWeight: '900',
                  letterSpacing: -0.5,
                }}
              >
                Izi<Text style={{ color: colors.accent }}>Contador</Text>
              </Text>
              <Text
                style={{
                  color: colors.textFaint,
                  fontSize: 12,
                  fontWeight: '600',
                  letterSpacing: 0.3,
                }}
              >
                {userName.split(' ')[0]}
              </Text>
              {dadosExibidos.sincronizadoEm && (
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: 10,
                    fontWeight: '500',
                    letterSpacing: 0.3,
                  }}
                >
                  sinc. {formatSincronizacao(dadosExibidos.sincronizadoEm)}
                </Text>
              )}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <TouchableOpacity
                onPress={handleToggleTema}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                {mode === 'dark' ? (
                  <IconSun size={18} color={colors.accentLight} />
                ) : (
                  <IconMoon size={18} color={colors.accentLight} />
                )}
              </TouchableOpacity>
              <HeaderMenu
                items={[
                  {
                    label: 'Compartilhar resumo',
                    onPress: compartilharResumo,
                    icon: <IconShare size={15} color={colors.accentLight} />,
                    section: 'Ações',
                  },
                  {
                    label: 'Alterações deste mês',
                    onPress: () => setShowEdicoes(true),
                    icon: <IconEdit size={15} color={colors.accentLight} />,
                    section: 'Ações',
                  },
                  {
                    label: 'Regras automáticas',
                    onPress: () => setShowAutomacao(true),
                    icon: <IconSliders size={15} color={colors.accentLight} />,
                    section: 'Configuração',
                  },
                  {
                    label: 'Chave Pix',
                    onPress: () => setShowPixKey(true),
                    icon: <IconCard size={15} color={colors.accentLight} />,
                    section: 'Configuração',
                  },
                  {
                    label: diaFechamento ? `Notificações (dia ${diaFechamento})` : 'Notificações',
                    onPress: () => setShowNotificacoes(true),
                    icon: <IconBell size={15} color={colors.accentLight} />,
                    section: 'Configuração',
                  },
                  {
                    label: 'Backup',
                    onPress: () => setShowBackup(true),
                    icon: <IconDatabase size={15} color={colors.accentLight} />,
                    section: 'Dados',
                  },
                  {
                    label: 'Como anotar no Nubank',
                    onPress: () => setShowTutorial(true),
                    icon: <IconBook size={15} color={colors.accentLight} />,
                    section: 'Ajuda',
                  },
                  {
                    label: 'Sair',
                    onPress: handleSignOut,
                    danger: true,
                    icon: <IconLogOut size={15} color={colors.danger} />,
                    section: 'Conta',
                  },
                ]}
              />
            </View>
          </View>

          {activeTab === 'fatura' && (
            <Animated.View style={{ flex: 1 }} entering={trocaAba}>
              {meses.length > 1 && (
                <MonthSelector
                  meses={meses}
                  selected={mesSelecionado}
                  onChange={setMesSelecionado}
                />
              )}

              <SearchBar
                value={termoBusca}
                onChange={setTermoBusca}
                totalItens={totalItens}
                totalFiltrados={totalFiltrados}
              />

              <ScrollView
                className="flex-1"
                contentContainerStyle={{
                  paddingTop: 4,
                  paddingBottom: 16,
                  gap: 16,
                }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    tintColor="#7c3aed"
                    colors={['#7c3aed']}
                  />
                }
              >
                {atualizacao && (
                  <View style={{ marginHorizontal: 16 }}>
                    <NovaVersaoFaturaCard
                      nomeMes={nomeMes(atualizacao.mes)}
                      resumo={atualizacao.resumo}
                      onAtualizar={() => aplicarAtualizacao(false)}
                      onDescartarEdicoes={confirmarAtualizarDoZero}
                      onDepois={() => setAtualizacao(null)}
                    />
                  </View>
                )}
                {/* key por mês: ao trocar de mês os cards entram de novo em cascata e o
                    total conta a partir do zero */}
                <Animated.View
                  key={`total-${mesSelecionado}`}
                  entering={entradaCascata(0)}
                  style={{ marginHorizontal: 16 }}
                >
                  <TotalCard
                    total={dadosExibidos.total_fatura}
                    numeroPessoas={pessoas.length}
                    totalAnterior={totalAnterior}
                    mesAnterior={mesAnterior}
                    {...pagamentoStatus}
                    onPagarFatura={handlePagarFatura}
                    onCobrarPendentes={compartilharPendentes}
                    onExportarPdf={exportarRelatorioPdf}
                  />
                </Animated.View>
                <Animated.View
                  key={`pizza-${mesSelecionado}`}
                  entering={entradaCascata(1)}
                  style={{ marginHorizontal: 16 }}
                >
                  <PieChartCard pessoas={pessoas} />
                </Animated.View>
                {semCategoria && (
                  <Animated.View
                    exiting={FadeOut.duration(200)}
                    layout={LinearTransition.duration(200)}
                    style={{ marginHorizontal: 16 }}
                  >
                    <SemCategoriaCard
                      grupo={semCategoria}
                      pessoas={nomesPessoas}
                      onEditarItem={handleEditarItem}
                      onAtribuir={handleAtribuirRapido}
                    />
                  </Animated.View>
                )}
                {avisosAtivos.length > 0 && (
                  <View style={{ marginHorizontal: 16 }}>
                    <AnotacoesInvalidasCard
                      itens={avisosAtivos}
                      onDispensar={(item) => dispensar(mesSelecionado, item)}
                    />
                  </View>
                )}
                {itensOrfaos.length > 0 && (
                  <View style={{ marginHorizontal: 16 }}>
                    <EdicoesOrfasCard itens={itensOrfaos} />
                  </View>
                )}
                {pessoasOrdenadas.map((pessoa, i) => {
                  const ep = getEstado(mesSelecionado, pessoa.dono);
                  return (
                    <Animated.View
                      key={`${mesSelecionado}-${pessoa.dono}`}
                      entering={entradaCascata(i + 2)}
                      layout={LinearTransition.duration(200)}
                    >
                      <PersonCard
                        pessoa={pessoa}
                        mes={dadosExibidos.mes}
                        oculto={buscaAtiva ? false : ep.oculto}
                        pago={ep.pago}
                        pixKey={pixKey}
                        onToggleOculto={toggleOculto}
                        onTogglePago={handleTogglePago}
                        onEditarItem={handleEditarItem}
                        onCompartilharQR={(p, m) => setPessoaQR({ pessoa: p, mes: m })}
                      />
                    </Animated.View>
                  );
                })}
                <Text
                  style={{
                    color: colors.textFaint,
                    fontSize: 10,
                    fontWeight: '700',
                    textTransform: 'uppercase',
                    letterSpacing: 3,
                    textAlign: 'center',
                    paddingVertical: 16,
                  }}
                >
                  IziContador • Automático • {new Date().getFullYear()}
                </Text>
              </ScrollView>
            </Animated.View>
          )}

          {activeTab === 'stats' && (
            <Animated.View style={{ flex: 1 }} entering={trocaAba}>
              <EstatsScreen
                historico={historicoCompleto}
                meses={meses}
                refreshing={refreshing}
                onRefresh={onRefresh}
                categorias={categorias}
              />
            </Animated.View>
          )}

          <View style={{ flex: 1, display: activeTab === 'bot' ? 'flex' : 'none' }}>
            <IziBotScreen
              historico={historicoCompleto}
              meses={meses}
              userName={userName}
              userEmail={userEmail}
              tabBarHeight={tabBarHeight}
            />
          </View>

          <View
            style={[tabS.bar, { paddingBottom: insets.bottom }]}
            onLayout={(e) => {
              setTabBarHeight(e.nativeEvent.layout.height);
              setTabBarWidth(e.nativeEvent.layout.width);
            }}
          >
            {tabBarWidth > 0 && (
              <Animated.View
                style={[tabS.indicador, { width: tabBarWidth / 3 }, indicadorStyle]}
                pointerEvents="none"
              >
                <View style={tabS.indicadorLinha} />
              </Animated.View>
            )}
            {(
              [
                { key: 'fatura', label: 'Fatura', Icon: IconCard },
                { key: 'stats', label: 'IziStats', Icon: IconBarChart },
                { key: 'bot', label: 'IziBot', Icon: IconSparkle },
              ] as const
            ).map(({ key, label, Icon }) => {
              const active = activeTab === key;
              return (
                <TouchableOpacity
                  key={key}
                  style={tabS.item}
                  onPress={() => setActiveTab(key)}
                  activeOpacity={0.7}
                >
                  <Icon size={20} color={active ? colors.accentLight : colors.textFaint} />
                  <Text style={[tabS.label, active && tabS.labelActive]}>{label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Toast toast={toast} bottom={tabBarHeight} onDesfazer={handleDesfazerToast} />
        </SafeAreaView>
      )}

      <TutorialModal
        visible={showTutorial}
        onClose={() => setShowTutorial(false)}
        onRevisarOnboarding={reverOnboarding}
      />
      <PixKeyModal
        visible={showPixKey}
        pixKey={pixKey}
        onSave={salvarPixKey}
        onClose={() => setShowPixKey(false)}
      />
      <QRCodeModal
        visible={pessoaQR !== null}
        pessoa={pessoaQR?.pessoa ?? null}
        mes={pessoaQR?.mes ?? ''}
        pixKey={pixKey}
        userName={userName}
        onClose={() => setPessoaQR(null)}
      />
      <AutomacaoModal
        visible={showAutomacao}
        onClose={() => setShowAutomacao(false)}
        categorias={categorias}
        addKeyword={addKeyword}
        removeKeyword={removeKeyword}
        addCategoria={addCategoria}
        removeCategoria={removeCategoria}
        resetCategorias={reset}
        regras={regras}
        addRegra={addRegra}
        removeRegra={removeRegra}
        regrasParcela={regrasParcela}
        removeRegraParcela={removeRegraParcela}
        mesAtual={meses[0] ?? ''}
        assinaturas={assinaturas}
        pessoas={pessoas.map((p) => p.dono)}
        contatos={contatos}
        pixKey={pixKey}
        salvarAssinatura={salvarAssinatura}
        removerAssinatura={removerAssinatura}
        salvarContato={salvarContato}
      />
      <BackupModal
        visible={showBackup}
        onClose={() => setShowBackup(false)}
        onExportar={handleExportarBackup}
        onImportar={handleImportarBackup}
        onExportarCsv={handleExportarCsv}
      />
      <EdicoesModal
        visible={showEdicoes}
        onClose={() => setShowEdicoes(false)}
        edicoes={edicoes}
        divisoes={divisoes}
        onRestaurar={async (key) => {
          const anterior = edicoes.find(
            (e) =>
              e.item_desc === key.item_desc &&
              e.item_data === key.item_data &&
              e.item_valor === key.item_valor,
          );
          await removerEdicao(key);
          await reloadEdicoesTodosMeses();
          if (anterior) {
            mostrarToast('Edição desfeita', async () => {
              await salvarEdicao(anterior);
              await reloadEdicoesTodosMeses();
            });
          }
        }}
        onDesfazerDivisao={async (d) => {
          const chave = {
            item_desc: d.item_desc,
            item_data: d.item_data,
            item_valor: d.item_valor,
          };
          await removerDivisaoItem({ mes: mesSelecionado, ...chave });
          await reloadDivisoesTodosMeses();
          mostrarToast('Divisão desfeita', async () => {
            await salvarDivisaoItem(chave, d.shares);
            await reloadDivisoesTodosMeses();
          });
        }}
        onRestaurarTudo={confirmarRestaurarOriginal}
      />
      <EditarItemModal
        visible={itemEditando !== null}
        item={itemEditando?.item ?? null}
        donoAtual={itemEditando?.donoAtual ?? ''}
        pessoas={pessoas.map((p) => p.dono)}
        onSalvar={handleSalvarEdicao}
        onDeletar={handleDeletarItem}
        onDividir={handleAbrirDivisao}
        onCriarRegra={addRegra}
        onCriarRegraParcela={(keyword, pessoa, parcela) =>
          addRegraParcela(keyword, pessoa, dadosExibidos?.mes ?? mesSelecionado, parcela)
        }
        onClose={() => setItemEditando(null)}
      />
      <DividirItemModal
        visible={itemDividindo !== null}
        item={itemDividindo?.item ?? null}
        donoAtual={itemDividindo?.donoAtual ?? ''}
        preSelecionar={itemDividindo?.preSelecionar}
        pessoas={pessoas.map((p) => p.dono)}
        divisaoExistente={divisaoExistente}
        onSalvar={handleSalvarDivisao}
        onRemover={handleRemoverDivisao}
        onClose={() => setItemDividindo(null)}
      />
      <ModalNotificacoes
        visible={showNotificacoes}
        diaAtual={diaFechamento}
        onSalvar={salvarNotif}
        onCancelar={cancelarNotif}
        onFechar={() => setShowNotificacoes(false)}
      />
      <OnboardingModal visible={mostrarOnboarding} onClose={marcarVisto} />
    </View>
  );
}

function createTabStyles(colors: ThemeColors) {
  return StyleSheet.create({
    bar: {
      flexDirection: 'row',
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.bgElevated,
    },
    item: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 10,
      gap: 3,
    },
    label: {
      color: colors.textFaint,
      fontSize: 10,
      fontWeight: '600',
      letterSpacing: 0.2,
    },
    labelActive: { color: colors.accentLight },
    indicador: { position: 'absolute', top: -1, left: 0, alignItems: 'center' },
    indicadorLinha: { width: 28, height: 2, borderRadius: 1, backgroundColor: colors.accent },
  });
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { CHART_COLORS } from '../utils/chartColors';
import { haptic } from '../utils/haptic';
import { useTheme } from '../hooks/useTheme';
import { ThemeColors } from '../theme/tokens';

export const corPessoa = (idx: number) => CHART_COLORS[idx % CHART_COLORS.length];

const PONTO = 24;
const TRILHO = 6;

// barra fina com a divisão inteira, só pra visualizar (as outras pessoas se ajustando
// enquanto você arrasta uma delas)
export function BarraResumo({ percentuais }: { percentuais: number[] }) {
  const { colors } = useTheme();
  const s = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={s.resumo}>
      {percentuais.map((p, i) => (
        <View key={i} style={{ flex: Math.max(p, 0.0001), backgroundColor: corPessoa(i) }} />
      ))}
    </View>
  );
}

interface SliderProps {
  valor: number; // 0–100
  cor: string;
  onChange: (valor: number) => void;
}

// controle de uma pessoa: arrastar ou tocar no trilho define a % dela (passos de 1%);
// quem chama reajusta as outras pessoas
export function SliderPercentual({ valor, cor, onChange }: SliderProps) {
  const { colors } = useTheme();
  const s = useMemo(() => createStyles(colors), [colors]);
  const [largura, setLargura] = useState(0);
  // o gesto é criado uma vez e lê tudo por ref — recriar o objeto Gesture a cada render
  // (que acontece a cada passo do arrasto) cancelaria o gesto no meio
  const larguraRef = useRef(0);
  const onChangeRef = useRef(onChange);
  const ultimoRef = useRef(valor);
  useEffect(() => {
    larguraRef.current = largura;
    onChangeRef.current = onChange;
  });

  // refs só são lidos dentro dos callbacks do gesto, nunca no render; useState com
  // inicializador garante um objeto Gesture estável sem depender de memoização
  /* eslint-disable react-hooks/refs */
  const [gesto] = useState(() => {
    const aplicar = (x: number, inicio: boolean) => {
      const w = larguraRef.current;
      if (w <= 0) return;
      const v = Math.round(Math.min(100, Math.max(0, ((x - PONTO / 2) / w) * 100)));
      if (!inicio && v === ultimoRef.current) return;
      // vibra de leve a cada 10% pra dar noção de escala sem olhar os números
      if (inicio || Math.floor(v / 10) !== Math.floor(ultimoRef.current / 10)) haptic.light();
      ultimoRef.current = v;
      onChangeRef.current(v);
    };
    const pan = Gesture.Pan()
      .runOnJS(true)
      // ganha do ScrollView vertical assim que o dedo anda um pouco pro lado
      .activeOffsetX([-4, 4])
      .failOffsetY([-14, 14])
      .onStart((e) => aplicar(e.x, true))
      .onUpdate((e) => aplicar(e.x, false));
    const tap = Gesture.Tap()
      .runOnJS(true)
      .onEnd((e) => aplicar(e.x, true));
    return Gesture.Race(pan, tap);
  });
  /* eslint-enable react-hooks/refs */

  const pos = (Math.min(100, Math.max(0, valor)) / 100) * largura;

  return (
    <GestureDetector gesture={gesto}>
      <View
        style={s.area}
        onLayout={(e) => setLargura(Math.max(0, e.nativeEvent.layout.width - PONTO))}
        hitSlop={{ top: 8, bottom: 8 }}
      >
        <View style={s.trilho}>
          <View style={[s.preenchido, { width: pos, backgroundColor: cor }]} />
        </View>
        {largura > 0 && (
          <View style={[s.ponto, { left: pos, borderColor: cor }]}>
            <View style={[s.pontoMiolo, { backgroundColor: cor }]} />
          </View>
        )}
      </View>
    </GestureDetector>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    resumo: {
      flexDirection: 'row',
      height: 8,
      borderRadius: 4,
      overflow: 'hidden',
      backgroundColor: c.bgElevated2,
      marginTop: 2,
    },
    area: { height: PONTO + 8, justifyContent: 'center' },
    trilho: {
      height: TRILHO,
      borderRadius: TRILHO / 2,
      backgroundColor: c.bgElevated2,
      marginHorizontal: PONTO / 2,
      overflow: 'hidden',
    },
    preenchido: { height: TRILHO },
    ponto: {
      position: 'absolute',
      top: 4,
      width: PONTO,
      height: PONTO,
      borderRadius: PONTO / 2,
      backgroundColor: c.bg,
      borderWidth: 3,
      alignItems: 'center',
      justifyContent: 'center',
      elevation: 3,
    },
    pontoMiolo: { width: 6, height: 6, borderRadius: 3 },
  });
}

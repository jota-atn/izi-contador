import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { CHART_COLORS } from '../utils/chartColors';
import { haptic } from '../utils/haptic';
import { moverFronteira } from '../utils/calcularDivisao';
import { useTheme } from '../hooks/useTheme';
import { ThemeColors } from '../theme/tokens';

interface Props {
  nomes: string[];
  percentuais: number[]; // um por pessoa, somando 100
  onChange: (percentuais: number[]) => void;
}

const ALTURA = 36;
const PONTO = 26;

export const corPessoa = (idx: number) => CHART_COLORS[idx % CHART_COLORS.length];

export function BarraPercentual({ nomes, percentuais, onChange }: Props) {
  const { colors } = useTheme();
  const s = useMemo(() => createStyles(colors), [colors]);
  const [largura, setLargura] = useState(0);
  // o gesto é criado uma vez por quantidade de pessoas e lê tudo por ref — recriar o
  // objeto Gesture a cada render (que acontece a cada passo do arrasto) cancelaria o gesto
  const baseRef = useRef<number[]>(percentuais);
  const ultimoRef = useRef<number[]>(percentuais);
  const atualRef = useRef(percentuais);
  const larguraRef = useRef(0);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    atualRef.current = percentuais;
    onChangeRef.current = onChange;
    larguraRef.current = largura;
  });

  const fronteiras = percentuais
    .slice(0, -1)
    .map((_, i) => percentuais.slice(0, i + 1).reduce((a, b) => a + b, 0));

  const n = percentuais.length;
  // refs só são lidos dentro dos callbacks do gesto (durante o arrasto), nunca no render
  /* eslint-disable react-hooks/refs */
  const gestos = useMemo(
    () =>
      Array.from({ length: Math.max(n - 1, 0) }, (_, i) =>
        Gesture.Pan()
          .runOnJS(true)
          .hitSlop({ horizontal: 12, vertical: 16 })
          // ganha do ScrollView vertical assim que o dedo anda um pouco pro lado
          .activeOffsetX([-4, 4])
          .onBegin(() => {
            baseRef.current = atualRef.current;
            ultimoRef.current = atualRef.current;
            haptic.light();
          })
          .onUpdate((e) => {
            const w = larguraRef.current;
            if (w <= 0) return;
            const next = moverFronteira(baseRef.current, i, (e.translationX / w) * 100);
            const antes = ultimoRef.current;
            if (next.every((v, k) => v === antes[k])) return;
            // vibra de leve a cada 10% pra dar noção de escala sem olhar os números
            const cruzou = next.some((v, k) => Math.floor(v / 10) !== Math.floor(antes[k] / 10));
            if (cruzou) haptic.light();
            ultimoRef.current = next;
            onChangeRef.current(next);
          }),
      ),
    [n],
  );
  /* eslint-enable react-hooks/refs */

  return (
    <View style={s.wrap}>
      <View style={s.track} onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
        {percentuais.map((p, i) => (
          <View
            key={nomes[i]}
            style={[
              s.segmento,
              { flex: Math.max(p, 0.0001), backgroundColor: corPessoa(i) },
              i === 0 && s.primeiro,
              i === percentuais.length - 1 && s.ultimo,
            ]}
          >
            {p >= 12 && (
              <Text style={s.segTexto} numberOfLines={1}>
                {Math.round(p)}%
              </Text>
            )}
          </View>
        ))}
        {largura > 0 &&
          gestos.length === fronteiras.length &&
          fronteiras.map((f, i) => (
            <GestureDetector key={`h-${i}`} gesture={gestos[i]}>
              <View style={[s.ponto, { left: (f / 100) * largura - PONTO / 2 }]}>
                <View style={s.pontoMiolo} />
              </View>
            </GestureDetector>
          ))}
      </View>
      <View style={s.legenda}>
        {nomes.map((n, i) => (
          <View key={n} style={s.legItem}>
            <View style={[s.legDot, { backgroundColor: corPessoa(i) }]} />
            <Text style={s.legTexto} numberOfLines={1}>
              {n}
            </Text>
          </View>
        ))}
      </View>
      {nomes.length > 1 && <Text style={s.dica}>Arraste os pontos para ajustar</Text>}
    </View>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    wrap: { gap: 10, marginTop: 4 },
    track: {
      height: ALTURA,
      flexDirection: 'row',
      borderRadius: 10,
      backgroundColor: c.bgElevated2,
      marginHorizontal: PONTO / 2,
    },
    segmento: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    primeiro: { borderTopLeftRadius: 10, borderBottomLeftRadius: 10 },
    ultimo: { borderTopRightRadius: 10, borderBottomRightRadius: 10 },
    // branco fixo — sobre as cores categóricas nos dois temas
    segTexto: { color: '#fff', fontSize: 11, fontWeight: '800' },
    ponto: {
      position: 'absolute',
      top: (ALTURA - PONTO) / 2,
      width: PONTO,
      height: PONTO,
      borderRadius: PONTO / 2,
      backgroundColor: '#fff',
      borderWidth: 2,
      borderColor: c.bg,
      alignItems: 'center',
      justifyContent: 'center',
      elevation: 4,
    },
    pontoMiolo: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.accent },
    legenda: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: 4 },
    legItem: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '45%' },
    legDot: { width: 8, height: 8, borderRadius: 4 },
    legTexto: { color: c.textMuted, fontSize: 11, fontWeight: '700' },
    dica: { color: c.placeholder, fontSize: 10, fontWeight: '600', textAlign: 'center' },
  });
}

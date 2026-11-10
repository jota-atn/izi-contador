import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  FadeIn,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../hooks/useTheme';
import { ThemeColors } from '../theme/tokens';

interface Props {
  message?: string;
}

const suave = {
  duration: 900,
  easing: Easing.inOut(Easing.sin),
  reduceMotion: ReduceMotion.System,
};

// ponto que acende e apaga em loop, com atraso pra formar uma "onda" entre os três
function Ponto({ atraso, cor }: { atraso: number; cor: string }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(
      withDelay(
        atraso,
        withRepeat(
          withSequence(
            withTiming(1, { ...suave, duration: 420 }),
            withTiming(0, { ...suave, duration: 420 }),
          ),
          -1,
        ),
      ),
    );
  }, [atraso, v]);
  const estilo = useAnimatedStyle(() => ({
    opacity: 0.25 + v.value * 0.75,
    transform: [{ translateY: -v.value * 3 }],
  }));
  return (
    <Animated.View
      style={[{ width: 6, height: 6, borderRadius: 3, backgroundColor: cor }, estilo]}
    />
  );
}

export function LoadingScreen({ message = 'Carregando...' }: Props) {
  const { colors } = useTheme();
  const s = useMemo(() => createStyles(colors), [colors]);
  // logo "respira" devagar enquanto sincroniza
  const respira = useSharedValue(0);
  useEffect(() => {
    respira.set(withRepeat(withTiming(1, suave), -1, true));
  }, [respira]);
  const logoStyle = useAnimatedStyle(() => ({
    opacity: 0.7 + respira.value * 0.3,
    transform: [{ scale: 1 + respira.value * 0.025 }],
  }));

  return (
    <SafeAreaView style={s.safeArea}>
      <Animated.View entering={FadeIn.duration(300)} style={s.content}>
        <Animated.View style={logoStyle}>
          <Text style={s.logo}>
            Izi<Text style={{ color: colors.accent }}>Contador</Text>
          </Text>
        </Animated.View>
        <View style={s.pontos}>
          {[0, 150, 300].map((a) => (
            <Ponto key={a} atraso={a} cor={colors.accentLight} />
          ))}
        </View>
        <Text style={s.message}>{message}</Text>
      </Animated.View>
    </SafeAreaView>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: c.bg },
    content: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    logo: { color: c.textPrimary, fontSize: 28, fontWeight: '900', letterSpacing: -0.8 },
    pontos: { flexDirection: 'row', gap: 6, marginTop: 18, height: 12, alignItems: 'flex-end' },
    message: { color: c.textMuted, marginTop: 14, fontWeight: '600' },
  });
}

import { ReactNode } from 'react';
import { Insets, Pressable, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

interface Props {
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  hitSlop?: Insets | number;
  style?: StyleProp<ViewStyle>;
  // quanto encolhe ao tocar — cards grandes encolhem menos que botões
  escala?: number;
  children: ReactNode;
}

// botão que encolhe de leve ao ser tocado e volta com uma mola curta e amortecida
// (sem quicar) — responde ao dedo na hora, coisa que o TouchableOpacity não faz
export function PressableEscala({
  onPress,
  onLongPress,
  disabled,
  hitSlop,
  style,
  escala = 0.96,
  children,
}: Props) {
  const s = useSharedValue(1);
  // o que define o tamanho/posição do botão na linha (flex etc.) precisa ficar no
  // Pressable de fora; o resto (fundo, borda, padding) fica na view que encolhe
  const plano = StyleSheet.flatten(style) ?? {};
  const externo: ViewStyle = {
    flex: plano.flex,
    flexGrow: plano.flexGrow,
    flexShrink: plano.flexShrink,
    flexBasis: plano.flexBasis,
    alignSelf: plano.alignSelf,
    margin: plano.margin,
    marginTop: plano.marginTop,
    marginBottom: plano.marginBottom,
    marginLeft: plano.marginLeft,
    marginRight: plano.marginRight,
    marginHorizontal: plano.marginHorizontal,
    marginVertical: plano.marginVertical,
  };
  const {
    flex: _f,
    flexGrow: _fg,
    flexShrink: _fs,
    flexBasis: _fb,
    alignSelf: _as,
    margin: _m,
    marginTop: _mt,
    marginBottom: _mb,
    marginLeft: _ml,
    marginRight: _mr,
    marginHorizontal: _mh,
    marginVertical: _mv,
    ...interno
  } = plano;
  const animado = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      hitSlop={hitSlop}
      style={externo}
      onPressIn={() => {
        s.set(withTiming(escala, { duration: 90, reduceMotion: ReduceMotion.System }));
      }}
      onPressOut={() => {
        s.set(
          withSpring(1, {
            damping: 18,
            stiffness: 260,
            reduceMotion: ReduceMotion.System,
          }),
        );
      }}
    >
      <Animated.View
        style={[
          interno,
          { flexGrow: plano.flex ? 1 : undefined },
          animado,
          disabled && { opacity: 0.4 },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}

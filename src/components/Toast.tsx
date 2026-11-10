import { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useTheme } from '../hooks/useTheme';
import { ThemeColors } from '../theme/tokens';

export interface ToastInfo {
  id: number;
  mensagem: string;
  desfazer?: () => void;
}

interface Props {
  toast: ToastInfo | null;
  bottom: number;
  onDesfazer: () => void;
}

// aviso curto no rodapé, com "Desfazer" opcional — substitui diálogos de confirmação
// em ações fáceis de reverter (marcar pago, mover item, remover item)
export function Toast({ toast, bottom, onDesfazer }: Props) {
  const { colors } = useTheme();
  const s = useMemo(() => createStyles(colors), [colors]);
  if (!toast) return null;
  return (
    <Animated.View
      key={toast.id}
      entering={FadeInDown.duration(160)}
      exiting={FadeOutDown.duration(160)}
      style={[s.wrap, { bottom: bottom + 12 }]}
      pointerEvents="box-none"
    >
      <View style={s.toast}>
        <Text style={s.texto} numberOfLines={2}>
          {toast.mensagem}
        </Text>
        {toast.desfazer && (
          <TouchableOpacity
            onPress={onDesfazer}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={s.acao}>Desfazer</Text>
          </TouchableOpacity>
        )}
      </View>
    </Animated.View>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    wrap: { position: 'absolute', left: 16, right: 16 },
    toast: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderRadius: 14,
      backgroundColor: c.bgElevated2,
      borderWidth: 1,
      borderColor: c.borderStrong,
      elevation: 10,
    },
    texto: { flex: 1, color: c.textPrimary, fontSize: 13, fontWeight: '600' },
    acao: { color: c.accentLight, fontSize: 13, fontWeight: '800', textTransform: 'uppercase' },
  });
}

import { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { IconWarning } from './icons/IconWarning';
import { PressableEscala } from './anim/PressableEscala';
import { useTheme } from '../hooks/useTheme';
import { ThemeColors } from '../theme/tokens';

interface Props {
  nomeMes: string;
  resumo: string;
  onAtualizar: () => void;
  onDescartarEdicoes: () => void;
  onDepois: () => void;
}

// substitui o Alert "Fatura atualizada": fica no topo até a pessoa decidir, mostra o
// que mudou e deixa claro que as edições continuam — com a opção de começar do zero
export function NovaVersaoFaturaCard({
  nomeMes,
  resumo,
  onAtualizar,
  onDescartarEdicoes,
  onDepois,
}: Props) {
  const { colors } = useTheme();
  const s = useMemo(() => createStyles(colors), [colors]);
  return (
    <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={s.card}>
      <View style={s.titleRow}>
        <IconWarning size={14} color={colors.accentLight} />
        <Text style={s.title}>Fatura de {nomeMes} mudou no e-mail</Text>
      </View>
      <Text style={s.resumo}>{resumo}</Text>
      <Text style={s.texto}>
        Ao atualizar, suas edições e divisões continuam valendo. Se algum item editado sumiu da
        fatura, você recebe um aviso.
      </Text>
      <View style={s.botoes}>
        <PressableEscala style={s.btnSec} onPress={onDepois}>
          <Text style={s.btnSecText}>Agora não</Text>
        </PressableEscala>
        <PressableEscala style={s.btnPri} onPress={onAtualizar}>
          <Text style={s.btnPriText}>Atualizar</Text>
        </PressableEscala>
      </View>
      <TouchableOpacity
        onPress={onDescartarEdicoes}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Text style={s.link}>Atualizar e começar do zero (descarta edições)</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    card: {
      backgroundColor: c.accentSurface,
      borderWidth: 1,
      borderColor: c.accentSurfaceBorder,
      borderRadius: 20,
      padding: 18,
      gap: 8,
    },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    title: { color: c.textPrimary, fontSize: 14, fontWeight: '800', flex: 1 },
    resumo: { color: c.accentLight, fontSize: 12, fontWeight: '800' },
    texto: { color: c.textMuted, fontSize: 12, lineHeight: 17 },
    botoes: { flexDirection: 'row', gap: 8, marginTop: 4 },
    btnSec: {
      flex: 1,
      paddingVertical: 11,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.borderStrong,
      alignItems: 'center',
    },
    btnSecText: { color: c.textMuted, fontSize: 13, fontWeight: '700' },
    btnPri: {
      flex: 2,
      paddingVertical: 11,
      borderRadius: 12,
      backgroundColor: c.accent,
      alignItems: 'center',
    },
    btnPriText: { color: '#fff', fontSize: 13, fontWeight: '800' },
    link: {
      color: c.textFaint,
      fontSize: 11,
      fontWeight: '700',
      textAlign: 'center',
      marginTop: 4,
      textDecorationLine: 'underline',
    },
  });
}

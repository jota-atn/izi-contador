import { memo, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { Gasto, RelatorioPessoa } from '../types';
import { reacomodar } from './anim/entradas';
import { IconWarning } from './icons/IconWarning';
import { useTheme } from '../hooks/useTheme';
import { ThemeColors } from '../theme/tokens';

interface Props {
  grupo: RelatorioPessoa;
  pessoas: string[];
  onEditarItem: (item: Gasto, dono: string) => void;
  onAtribuir: (item: Gasto, pessoa: string) => void;
}

export const SemCategoriaCard = memo(function SemCategoriaCard({
  grupo,
  pessoas,
  onEditarItem,
  onAtribuir,
}: Props) {
  const { colors } = useTheme();
  const s = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={s.card}>
      <View style={s.header}>
        <View style={s.titleRow}>
          <IconWarning size={14} color={colors.warning} />
          <Text style={s.title}>Não identificados</Text>
        </View>
        <Text style={s.total}>R$ {grupo.total_individual.toFixed(2)}</Text>
      </View>
      <Text style={s.instrucao}>
        Toque num nome para atribuir, ou no item para mais opções (dividir, renomear).
      </Text>

      <View style={s.body}>
        {grupo.itens.map((item) => (
          // item atribuído some suavemente e os de baixo sobem pro lugar
          <Animated.View
            key={`${item.descricao}|${item.data}`}
            exiting={FadeOut.duration(180)}
            layout={reacomodar}
            style={s.itemBloco}
          >
            <TouchableOpacity
              style={s.row}
              onPress={() => onEditarItem(item, grupo.dono)}
              activeOpacity={0.7}
            >
              <View style={s.descCol}>
                <View style={s.descRow}>
                  <Text style={s.desc}>{item.descricao}</Text>
                  {item.editado && (
                    <View style={[s.tag, s.tagEditado]}>
                      <Text style={[s.tagText, s.tagTextEditado]}>editado</Text>
                    </View>
                  )}
                  {item.dividido && (
                    <View style={[s.tag, s.tagDividido]}>
                      <Text style={[s.tagText, s.tagTextDividido]}>dividido</Text>
                    </View>
                  )}
                </View>
                <Text style={s.date}>{item.data}</Text>
              </View>
              <View style={s.badge}>
                <Text style={s.badgeText}>R$ {item.valor.toFixed(2)}</Text>
              </View>
            </TouchableOpacity>
            {pessoas.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.chips}
                keyboardShouldPersistTaps="handled"
              >
                {pessoas.map((p) => (
                  <TouchableOpacity
                    key={p}
                    style={s.chip}
                    onPress={() => onAtribuir(item, p)}
                    activeOpacity={0.7}
                  >
                    <Text style={s.chipText}>{p}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </Animated.View>
        ))}
      </View>
    </View>
  );
});

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    card: {
      backgroundColor: c.bgElevated,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: c.warningBorder,
      overflow: 'hidden',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 24,
      paddingVertical: 16,
      backgroundColor: c.warningSurface,
      borderBottomWidth: 1,
      borderBottomColor: c.warningBorder,
    },
    instrucao: {
      color: c.textFaint,
      fontSize: 11,
      lineHeight: 15,
      paddingHorizontal: 24,
      paddingTop: 10,
    },
    itemBloco: { gap: 8 },
    chips: { gap: 6, paddingRight: 8 },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
      backgroundColor: c.bgElevated2,
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    chipText: { color: c.textSecondary, fontSize: 11, fontWeight: '700' },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    title: {
      color: c.warning,
      fontSize: 13,
      fontWeight: '900',
      letterSpacing: 0.5,
      textTransform: 'uppercase',
    },
    total: { color: c.warning, fontFamily: 'monospace', fontWeight: '700', fontSize: 16 },
    body: { paddingHorizontal: 24, paddingVertical: 16, gap: 12 },
    row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
    descCol: { flex: 1, marginRight: 16 },
    descRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
    desc: {
      color: c.textMuted,
      fontSize: 11,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.3,
    },
    date: { color: c.placeholder, fontSize: 10, marginTop: 2 },
    tag: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 5 },
    tagEditado: { backgroundColor: c.accentSurface },
    tagDividido: { backgroundColor: c.bgElevated2 },
    tagText: {
      fontSize: 8,
      fontWeight: '800',
      textTransform: 'uppercase',
      letterSpacing: 0.3,
    },
    tagTextEditado: { color: c.accentLight },
    tagTextDividido: { color: c.textFaint },
    badge: {
      backgroundColor: c.warningSurface,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: c.warningBorder,
    },
    badgeText: { color: c.warning, fontFamily: 'monospace', fontSize: 11, fontWeight: '700' },
  });
}

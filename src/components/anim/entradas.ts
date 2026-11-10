import { FadeInDown, LinearTransition, ReduceMotion } from 'react-native-reanimated';

// entrada em cascata dos cards: cada um aparece um pouco depois do anterior, subindo
// alguns pixels. Limita o atraso pra lista longa não demorar a aparecer inteira.
export function entradaCascata(indice: number) {
  return FadeInDown.duration(320)
    .delay(Math.min(indice, 8) * 45)
    .reduceMotion(ReduceMotion.System);
}

// reacomodar a lista quando um item sai/entra ou muda de lugar
export const reacomodar = LinearTransition.duration(220).reduceMotion(ReduceMotion.System);

import { useEffect, useRef, useState } from 'react';
import { Text, TextProps } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

interface Props extends Omit<TextProps, 'children'> {
  valor: number;
  formatar?: (v: number) => string;
  duracao?: number;
  // começa em 0 e conta até o valor ao aparecer (ex.: total da fatura ao abrir o mês)
  contarAoMontar?: boolean;
}

const brl = (v: number) => `R$ ${v.toFixed(2)}`;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

// número que "desliza" até o valor novo quando ele muda — dá pra ver o total subir ou
// descer ao dividir, mover ou marcar pago, em vez de só trocar de repente
export function NumeroAnimado({
  valor,
  formatar = brl,
  duracao = 550,
  contarAoMontar = false,
  ...textProps
}: Props) {
  const reduzir = useReducedMotion();
  const [exibido, setExibido] = useState(contarAoMontar && !reduzir ? 0 : valor);
  const atualRef = useRef(exibido);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    const de = atualRef.current;
    if (reduzir || Math.abs(valor - de) < 0.005) {
      atualRef.current = valor;
      setExibido(valor);
      return;
    }
    const inicio = Date.now();
    const passo = () => {
      const t = Math.min(1, (Date.now() - inicio) / duracao);
      const v = de + (valor - de) * easeOutCubic(t);
      atualRef.current = v;
      setExibido(v);
      if (t < 1) frameRef.current = requestAnimationFrame(passo);
    };
    frameRef.current = requestAnimationFrame(passo);
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [valor, duracao, reduzir]);

  return <Text {...textProps}>{formatar(exibido)}</Text>;
}

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  RegraParcela,
  loadRegrasParcela,
  mesInicioParcela,
  saveRegrasParcela,
} from '../config/regrasParcela';

const mesmaCompra = (a: RegraParcela, b: RegraParcela) =>
  a.keyword === b.keyword && a.total === b.total && a.inicio === b.inicio;

export function useRegrasParcela(userEmail: string) {
  const [regrasParcela, setRegrasParcela] = useState<RegraParcela[]>([]);
  const [loaded, setLoaded] = useState(false);
  const emailRef = useRef(userEmail);
  useEffect(() => {
    emailRef.current = userEmail;
  }, [userEmail]);

  useEffect(() => {
    if (!userEmail) {
      setRegrasParcela([]);
      setLoaded(false);
      return;
    }
    loadRegrasParcela(userEmail).then((r) => {
      setRegrasParcela(r);
      setLoaded(true);
    });
  }, [userEmail]);

  const persist = (next: RegraParcela[]) => {
    saveRegrasParcela(emailRef.current, next).catch((e) =>
      console.error('[useRegrasParcela] save falhou:', e),
    );
  };

  // a partir de um item parcelado do mês `mes` (ex.: parcela 3/10 em 2025-03)
  const addRegraParcela = useCallback(
    (keyword: string, pessoa: string, mes: string, parcela: { atual: number; total: number }) => {
      const regra: RegraParcela = {
        keyword: keyword.trim().toUpperCase(),
        pessoa: pessoa.trim(),
        total: parcela.total,
        inicio: mesInicioParcela(mes, parcela.atual),
      };
      if (!regra.keyword || !regra.pessoa) return;
      setRegrasParcela((prev) => {
        const next = [...prev.filter((r) => !mesmaCompra(r, regra)), regra];
        persist(next);
        return next;
      });
    },
    [],
  );

  const removeRegraParcela = useCallback((regra: RegraParcela) => {
    setRegrasParcela((prev) => {
      const next = prev.filter((r) => !mesmaCompra(r, regra));
      persist(next);
      return next;
    });
  }, []);

  return { regrasParcela, loaded, addRegraParcela, removeRegraParcela };
}

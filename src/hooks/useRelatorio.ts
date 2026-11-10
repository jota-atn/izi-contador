import { useState, useCallback, useEffect, useRef } from 'react';
import { RelatorioFatura } from '../types';
import { findLatestFaturaMessage, downloadCsvAttachment } from '../gmail/gmailApi';
import { parseFatura } from '../parser/parseFatura';
import { Categorias } from '../config/categorias';
import { RegrasAlocacao } from '../config/regrasAlocacao';
import { Assinatura } from '../config/assinaturas';
import { RegraParcela } from '../config/regrasParcela';

export type ResultadoSync = { ok: true } | { ok: false; message: string };

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: RelatorioFatura }
  | { status: 'error'; message: string }
  | { status: 'auth_expired' };

export function useRelatorio(
  getAccessToken: () => Promise<string | null>,
  authStatus: 'loading' | 'unauthenticated' | 'authenticated',
  ownerName: string,
  categorias: Categorias,
  regrasAlocacao: RegrasAlocacao,
  assinaturas: Assinatura[],
  regrasParcela: RegraParcela[],
  prefsLoaded: boolean,
) {
  const [state, setState] = useState<State>({ status: 'idle' });
  // depois da 1ª sincronização bem-sucedida, ressincronizar não troca a tela por
  // "carregando"/erro — a fatura continua na tela e o erro volta pra quem chamou
  const temDadosRef = useRef(false);

  // refs evitam que mudanças nessas deps causem re-fetch
  const categoriasRef = useRef(categorias);
  const regrasRef = useRef(regrasAlocacao);
  const assinaturasRef = useRef(assinaturas);
  const regrasParcelaRef = useRef(regrasParcela);
  useEffect(() => {
    regrasParcelaRef.current = regrasParcela;
  }, [regrasParcela]);
  const ownerRef = useRef(ownerName);

  useEffect(() => {
    categoriasRef.current = categorias;
  }, [categorias]);
  useEffect(() => {
    regrasRef.current = regrasAlocacao;
  }, [regrasAlocacao]);
  useEffect(() => {
    assinaturasRef.current = assinaturas;
  }, [assinaturas]);
  useEffect(() => {
    ownerRef.current = ownerName;
  }, [ownerName]);

  // troca de conta: a próxima sincronização volta a mostrar a tela de carregamento
  useEffect(() => {
    if (authStatus !== 'authenticated') temDadosRef.current = false;
  }, [authStatus]);

  const carregar = useCallback(async (): Promise<ResultadoSync> => {
    if (!temDadosRef.current) setState({ status: 'loading' });

    const falhar = (message: string): ResultadoSync => {
      if (!temDadosRef.current) setState({ status: 'error', message });
      return { ok: false, message };
    };

    const token = await getAccessToken();
    if (!token) {
      setState({ status: 'auth_expired' });
      return { ok: false, message: 'Sessão expirada.' };
    }

    try {
      const messageId = await findLatestFaturaMessage(token);
      if (!messageId) return falhar('Nenhum extrato encontrado no e-mail.');

      const csvText = await downloadCsvAttachment(token, messageId);
      const data = parseFatura(
        csvText,
        ownerRef.current,
        categoriasRef.current,
        regrasRef.current,
        assinaturasRef.current,
        regrasParcelaRef.current,
      );
      temDadosRef.current = true;
      setState({ status: 'success', data });
      return { ok: true };
    } catch (err: any) {
      if (err?.status === 401) {
        setState({ status: 'auth_expired' });
        return { ok: false, message: 'Sessão expirada.' };
      }
      return falhar(err?.message ?? 'Erro ao carregar fatura.');
    }
  }, [getAccessToken]);

  useEffect(() => {
    // espera categorias/regras/assinaturas terminarem de carregar do SecureStore
    // antes da primeira sincronização — senão a fatura pode ser parseada com os
    // valores padrão (categorias/regras vazias) numa corrida contra o load local
    if (authStatus === 'authenticated' && prefsLoaded) carregar();
  }, [authStatus, prefsLoaded, carregar]);

  return { state, refresh: carregar };
}

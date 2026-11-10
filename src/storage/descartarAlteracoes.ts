import { SQLiteDatabase } from 'expo-sqlite';

// "restaurar fatura original": apaga tudo que o usuário ajustou no app naquele mês
// (edições, divisões e os avisos de edições/divisões que perderam o item). Não mexe
// em pago/oculto nem em regras, que não são alterações da fatura em si.
export async function descartarAlteracoesMes(
  db: SQLiteDatabase,
  userId: string,
  mes: string,
): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const tabela of ['edicoes_v1', 'divisoes_v1', 'edicoes_orfas_v1', 'divisoes_orfas_v1']) {
      await db.runAsync(`DELETE FROM ${tabela} WHERE user_id = ? AND mes = ?`, [userId, mes]);
    }
  });
}

import { RowDataPacket } from 'mysql2/promise';
import { isMysqlConfigured } from '../../config/env.ts';
import {
  CashLedgerRecord,
  mysqlExecute,
  mysqlQuery,
  readLocalStore,
  writeLocalStore,
} from '../../config/database.ts';

export interface CashSummary {
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  pendingReceivables: number;
  paidBookingsCount: number;
  unpaidBookingsCount: number;
}

export async function listCashLedger(): Promise<CashLedgerRecord[]> {
  if (isMysqlConfigured()) {
    const rows = await mysqlQuery<RowDataPacket[]>(
      'SELECT * FROM cash_ledger ORDER BY entry_date DESC, id DESC LIMIT 200'
    );
    return rows as unknown as CashLedgerRecord[];
  }
  const store = readLocalStore();
  return [...store.cash_ledger].sort((a, b) =>
    `${b.entry_date}-${String(b.id).padStart(6, '0')}`.localeCompare(
      `${a.entry_date}-${String(a.id).padStart(6, '0')}`
    )
  );
}

export async function addCashLedgerEntry(input: {
  entry_date: string;
  entry_type: 'income' | 'expense';
  category: string;
  description: string;
  amount: number;
  related_booking_code?: string | null;
  payment_channel?: string;
  created_by?: string;
}): Promise<CashLedgerRecord> {
  const safeAmount = Math.max(0, Math.round(input.amount));
  const now = new Date().toISOString();
  const channel = input.payment_channel || 'QRIS DANA';
  const creator = input.created_by || 'Mohamad Rinaldi';

  if (isMysqlConfigured()) {
    const res = await mysqlExecute(
      `INSERT INTO cash_ledger (
        entry_date, entry_type, category, description, amount,
        related_booking_code, payment_channel, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.entry_date,
        input.entry_type,
        input.category,
        input.description,
        safeAmount,
        input.related_booking_code || null,
        channel,
        creator,
      ]
    );
    const rows = await mysqlQuery<RowDataPacket[]>(
      'SELECT * FROM cash_ledger WHERE id = ? LIMIT 1',
      [res.insertId]
    );
    return rows[0] as unknown as CashLedgerRecord;
  }

  const store = readLocalStore();
  const nextId = ++store.counters.cash_ledger;
  const record: CashLedgerRecord = {
    id: nextId,
    entry_date: input.entry_date,
    entry_type: input.entry_type,
    category: input.category,
    description: input.description,
    amount: safeAmount,
    related_booking_code: input.related_booking_code || null,
    payment_channel: channel,
    created_by: creator,
    created_at: now,
  };
  store.cash_ledger.push(record);
  writeLocalStore(store);
  return record;
}

export async function deleteCashLedgerEntry(id: number): Promise<void> {
  if (isMysqlConfigured()) {
    await mysqlExecute('DELETE FROM cash_ledger WHERE id = ?', [id]);
    return;
  }
  const store = readLocalStore();
  store.cash_ledger = store.cash_ledger.filter((entry) => entry.id !== id);
  writeLocalStore(store);
}

export async function getCashSummary(): Promise<CashSummary> {
  if (isMysqlConfigured()) {
    const ledgerRows = await mysqlQuery<RowDataPacket[]>(
      `SELECT
        COALESCE(SUM(CASE WHEN entry_type = 'income' THEN amount ELSE 0 END), 0) AS totalIncome,
        COALESCE(SUM(CASE WHEN entry_type = 'expense' THEN amount ELSE 0 END), 0) AS totalExpense
       FROM cash_ledger`
    );
    const bookingRows = await mysqlQuery<RowDataPacket[]>(
      `SELECT
        COALESCE(SUM(CASE WHEN payment_status != 'paid' THEN GREATEST(total_amount - paid_amount, 0) ELSE 0 END), 0) AS pendingReceivables,
        COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN 1 ELSE 0 END), 0) AS paidBookingsCount,
        COALESCE(SUM(CASE WHEN payment_status != 'paid' THEN 1 ELSE 0 END), 0) AS unpaidBookingsCount
       FROM bookings`
    );

    const totalIncome = Number(ledgerRows[0]?.totalIncome || 0);
    const totalExpense = Number(ledgerRows[0]?.totalExpense || 0);
    return {
      totalIncome,
      totalExpense,
      netProfit: totalIncome - totalExpense,
      pendingReceivables: Number(bookingRows[0]?.pendingReceivables || 0),
      paidBookingsCount: Number(bookingRows[0]?.paidBookingsCount || 0),
      unpaidBookingsCount: Number(bookingRows[0]?.unpaidBookingsCount || 0),
    };
  }

  const store = readLocalStore();
  let totalIncome = 0;
  let totalExpense = 0;
  for (const row of store.cash_ledger) {
    if (row.entry_type === 'income') totalIncome += row.amount;
    else totalExpense += row.amount;
  }

  let pendingReceivables = 0;
  let paidBookingsCount = 0;
  let unpaidBookingsCount = 0;
  for (const booking of store.bookings) {
    if (booking.payment_status === 'paid') {
      paidBookingsCount += 1;
    } else {
      unpaidBookingsCount += 1;
      pendingReceivables += Math.max(0, booking.total_amount - booking.paid_amount);
    }
  }

  return {
    totalIncome,
    totalExpense,
    netProfit: totalIncome - totalExpense,
    pendingReceivables,
    paidBookingsCount,
    unpaidBookingsCount,
  };
}

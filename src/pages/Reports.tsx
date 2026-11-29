import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, onSnapshot, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { logFirestoreError, OperationType } from '../lib/firestoreError';
import { useAuth } from '../contexts/AuthContext';
import { RentalSession, Expense } from '../types';
import { format, startOfDay, endOfDay, parseISO } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import {
  Calendar,
  TrendingUp,
  TrendingDown,
  Gamepad2,
  Coffee,
  Banknote,
  QrCode,
  Wallet,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

export default function Reports() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'Admin';
  const isStaff = !isAdmin;

  const [selectedDateStr, setSelectedDateStr] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [reloadNonce, setReloadNonce] = useState(0);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [rawSessions, setRawSessions] = useState<RentalSession[]>([]);
  const [rawExpenses, setRawExpenses] = useState<Expense[]>([]);

  const effectiveDateStr = selectedDateStr;

  useEffect(() => {
    if (!profile) return;

    setLoading(true);
    setErrorMsg(null);

    const date = parseISO(effectiveDateStr);
    const start = startOfDay(date).getTime();
    const end = endOfDay(date).getTime();

    let sLoaded = false;
    let eLoaded = false;
    const checkLoading = (s: boolean | null, e: boolean | null) => {
      if (s !== null) sLoaded = true;
      if (e !== null) eLoaded = true;
      if (sLoaded && eLoaded) setLoading(false);
    };

    const qSessions = query(
      collection(db, 'sessions'),
      where('status', '==', 'Completed'),
      where('endTime', '>=', start),
      where('endTime', '<=', end)
    );

    const unsubSessions = onSnapshot(
      qSessions,
      (snapshot) => {
        const data: RentalSession[] = [];
        snapshot.forEach((docSnap) => {
          data.push({ id: docSnap.id, ...docSnap.data() } as RentalSession);
        });
        setRawSessions(data);
        checkLoading(true, null);
      },
      (error) => {
        logFirestoreError(error, OperationType.LIST, 'sessions');
        setErrorMsg('Gagal memuat data transaksi laporan. Periksa koneksi atau coba muat ulang.');
        setLoading(false);
      }
    );

    const qExpenses = query(
      collection(db, 'expenses'),
      where('date', '>=', start),
      where('date', '<=', end)
    );

    const unsubExpenses = onSnapshot(
      qExpenses,
      (snapshot) => {
        const data: Expense[] = [];
        snapshot.forEach((docSnap) => {
          data.push({ id: docSnap.id, ...docSnap.data() } as Expense);
        });
        setRawExpenses(data);
        checkLoading(null, true);
      },
      (error) => {
        logFirestoreError(error, OperationType.LIST, 'expenses');
        setErrorMsg('Gagal memuat data pengeluaran laporan. Periksa koneksi atau coba muat ulang.');
        setLoading(false);
      }
    );

    return () => {
      unsubSessions();
      unsubExpenses();
    };
  }, [effectiveDateStr, profile?.id, reloadNonce]);

  // Role-based filtering and sorting
  const sessions = useMemo(() => {
    const filtered = isStaff && profile
      ? rawSessions.filter((s) => (s.checkoutStaffId ?? s.staffId) === profile.id)
      : rawSessions;

    return [...filtered].sort((a, b) => (b.endTime || 0) - (a.endTime || 0));
  }, [rawSessions, isStaff, profile]);

  const expenses = useMemo(() => {
    const filtered = isStaff && profile
      ? rawExpenses.filter((e) => e.staffId === profile.id)
      : rawExpenses;

    return [...filtered].sort((a, b) => b.date - a.date);
  }, [rawExpenses, isStaff, profile]);

  // Financial aggregations (accurate for revised totals and Split payments)
  const metrics = useMemo(() => {
    let rentalIncome = 0;
    let fbIncome = 0;
    let actualTotalIncome = 0;
    let totalTunai = 0;
    let totalQris = 0;
    let tunaiCount = 0;
    let qrisCount = 0;
    let splitCount = 0;

    for (const s of sessions) {
      const sRental = s.rentalCost || 0;
      const sFb = s.items?.reduce((sum, item) => sum + item.price * item.quantity, 0) || 0;
      const sTotal = s.totalCost ?? sRental + sFb;

      rentalIncome += sRental;
      fbIncome += sFb;
      actualTotalIncome += sTotal;

      if (s.paymentMethod === 'Split') {
        const cashPart = s.splitTunai || 0;
        const qrisPart = s.splitQris || 0;
        totalTunai += cashPart;
        totalQris += qrisPart;
        splitCount += 1;
      } else if (s.paymentMethod === 'QRIS') {
        totalQris += sTotal;
        qrisCount += 1;
      } else {
        totalTunai += sTotal;
        tunaiCount += 1;
      }
    }

    const totalExpense = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = actualTotalIncome - totalExpense;
    const netCashDeposit = totalTunai - totalExpense;

    return {
      rentalIncome,
      fbIncome,
      actualTotalIncome,
      totalExpense,
      netProfit,
      totalTunai,
      totalQris,
      tunaiCount,
      qrisCount,
      splitCount,
      netCashDeposit,
    };
  }, [sessions, expenses]);

  const paymentData = useMemo(
    () =>
      [
        { name: 'Tunai', value: metrics.totalTunai },
        { name: 'QRIS', value: metrics.totalQris },
      ].filter((d) => d.value > 0),
    [metrics.totalTunai, metrics.totalQris]
  );

  const COLORS = ['#4F46E5', '#10B981'];
  const formattedDisplayDate = format(parseISO(effectiveDateStr), 'EEEE, dd MMMM yyyy', {
    locale: idLocale,
  });

  const renderExpensesTable = () => (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden flex flex-col">
      <div className="px-4 py-3.5 sm:px-6 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
        <h3 className="text-base sm:text-lg font-bold text-gray-900">Rincian Pengeluaran</h3>
        <span className="text-xs font-medium text-gray-500 tabular-nums">
          {expenses.length} catatan
        </span>
      </div>
      <div className="flex-1 overflow-y-auto max-h-[300px]">
        {expenses.length > 0 ? (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-white sticky top-0">
              <tr>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500">
                  Kategori
                </th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500">
                  Keterangan
                </th>
                {isAdmin && (
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500">
                    Kasir
                  </th>
                )}
                <th className="px-4 py-2.5 text-right text-xs font-medium text-gray-500">
                  Nominal
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {expenses.map((exp) => (
                <tr key={exp.id} className="hover:bg-gray-50">
                  <td className="px-4 py-2.5 text-sm font-medium text-gray-900">
                    {exp.category}
                  </td>
                  <td className="px-4 py-2.5 text-sm text-gray-600 truncate max-w-[220px]">
                    {exp.description}
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-2.5 text-sm text-gray-500">{exp.staffName}</td>
                  )}
                  <td className="px-4 py-2.5 text-sm font-semibold text-gray-900 text-right tabular-nums whitespace-nowrap">
                    Rp {exp.amount.toLocaleString('id-ID')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="p-8 text-center text-sm text-gray-500">
            Tidak ada pengeluaran pada tanggal ini
          </div>
        )}
      </div>
    </div>
  );

  const renderTransactionsTable = () => (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      <div className="px-4 py-3.5 sm:px-6 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
        <h3 className="text-base sm:text-lg font-bold text-gray-900">
          Riwayat Transaksi (Selesai)
        </h3>
        <span className="text-xs font-medium text-gray-500 tabular-nums">
          {isAdmin
            ? `Total Aktual: Rp ${metrics.actualTotalIncome.toLocaleString('id-ID')}`
            : `${sessions.length} transaksi`}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-white">
            <tr>
              <th className="px-3 py-2.5 sm:px-6 sm:py-3 text-left text-xs font-medium text-gray-500">
                Waktu Selesai
              </th>
              <th className="px-3 py-2.5 sm:px-6 sm:py-3 text-left text-xs font-medium text-gray-500">
                Unit
              </th>
              <th className="px-3 py-2.5 sm:px-6 sm:py-3 text-left text-xs font-medium text-gray-500">
                Durasi
              </th>
              <th className="px-3 py-2.5 sm:px-6 sm:py-3 text-left text-xs font-medium text-gray-500">
                Kasir
              </th>
              <th className="px-3 py-2.5 sm:px-6 sm:py-3 text-right text-xs font-medium text-gray-500">
                Sewa
              </th>
              <th className="px-3 py-2.5 sm:px-6 sm:py-3 text-right text-xs font-medium text-gray-500">
                F&B
              </th>
              <th className="px-3 py-2.5 sm:px-6 sm:py-3 text-right text-xs font-medium text-gray-500">
                Total
              </th>
              <th className="px-3 py-2.5 sm:px-6 sm:py-3 text-center text-xs font-medium text-gray-500">
                Metode
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {sessions.map((s) => {
              const fbC =
                s.items?.reduce((sum, item) => sum + item.price * item.quantity, 0) || 0;
              const calcTotal = (s.rentalCost || 0) + fbC;
              const actualTotal = s.totalCost ?? calcTotal;
              const isRevised = actualTotal !== calcTotal;
              const handlerName = s.checkoutStaffName || s.staffName;
              const wasHandedOver =
                Boolean(s.checkoutStaffName) && s.checkoutStaffName !== s.staffName;

              return (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="px-3 py-2.5 sm:px-6 sm:py-3.5 text-sm text-gray-600 tabular-nums whitespace-nowrap">
                    {s.endTime ? format(new Date(s.endTime), 'HH:mm') : '-'}
                  </td>
                  <td className="px-3 py-2.5 sm:px-6 sm:py-3.5 text-sm font-medium text-gray-900 whitespace-nowrap">
                    {s.unitName}
                  </td>
                  <td className="px-3 py-2.5 sm:px-6 sm:py-3.5 text-sm text-gray-600 tabular-nums whitespace-nowrap">
                    {s.durationMins || 0} mnt
                  </td>
                  <td className="px-3 py-2.5 sm:px-6 sm:py-3.5 text-sm text-gray-700 whitespace-nowrap">
                    <div>{handlerName}</div>
                    {wasHandedOver && (
                      <div className="text-xs text-gray-400">Mulai: {s.staffName}</div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 sm:px-6 sm:py-3.5 text-sm text-gray-600 text-right tabular-nums whitespace-nowrap">
                    Rp {(s.rentalCost || 0).toLocaleString('id-ID')}
                  </td>
                  <td className="px-3 py-2.5 sm:px-6 sm:py-3.5 text-sm text-gray-600 text-right tabular-nums whitespace-nowrap">
                    Rp {fbC.toLocaleString('id-ID')}
                  </td>
                  <td className="px-3 py-2.5 sm:px-6 sm:py-3.5 text-sm font-bold text-gray-900 text-right tabular-nums whitespace-nowrap">
                    <div>Rp {actualTotal.toLocaleString('id-ID')}</div>
                    {isRevised && (
                      <div className="text-[11px] font-normal text-amber-600">
                        Revisi (asli Rp {calcTotal.toLocaleString('id-ID')})
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 sm:px-6 sm:py-3.5 text-sm text-center whitespace-nowrap">
                    <span
                      className={`text-xs font-semibold ${
                        s.paymentMethod === 'QRIS'
                          ? 'text-emerald-700'
                          : s.paymentMethod === 'Split'
                          ? 'text-indigo-700'
                          : 'text-gray-700'
                      }`}
                    >
                      {s.paymentMethod || 'Tunai'}
                    </span>
                    {s.paymentMethod === 'Split' && (
                      <div className="text-[11px] text-gray-500 tabular-nums mt-0.5">
                        Tunai {(s.splitTunai || 0).toLocaleString('id-ID')} · QRIS{' '}
                        {(s.splitQris || 0).toLocaleString('id-ID')}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {sessions.length === 0 && (
              <tr>
                <td colSpan={8} className="px-6 py-8 text-center text-sm text-gray-500">
                  Belum ada transaksi selesai pada tanggal ini
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Laporan Keuangan</h1>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-gray-500 mt-1">
            <span>{isStaff ? `Kasir: ${profile?.name}` : 'Semua Kasir'}</span>
            <span aria-hidden="true">·</span>
            <span>{formattedDisplayDate}</span>
          </div>
        </div>

        <div className="flex items-center w-full sm:w-auto space-x-2 bg-white px-3 py-2 rounded-lg border border-gray-200">
          <Calendar size={18} className="text-gray-500 shrink-0" />
          <input
            type="date"
            value={selectedDateStr}
            onChange={(e) => setSelectedDateStr(e.target.value)}
            aria-label="Pilih tanggal laporan"
            className="border-none focus:ring-0 focus:outline-none text-sm font-medium text-gray-700 bg-transparent w-full"
          />
        </div>
      </div>

      {/* Error State */}
      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-red-800">
            <AlertCircle size={18} className="shrink-0 mt-0.5 text-red-600" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-red-200 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors shrink-0"
          >
            <RefreshCw size={14} />
            Muat Ulang
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-6 animate-pulse" aria-label="Memuat data laporan">
          {isAdmin ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="bg-white p-4 sm:p-5 rounded-lg border border-gray-200 h-24">
                    <div className="h-3 w-20 bg-gray-200 rounded mb-3" />
                    <div className="h-6 w-32 bg-gray-200 rounded" />
                  </div>
                ))}
              </div>
              <div className="bg-white p-5 rounded-lg border border-gray-200 h-32" />
              <div className="bg-white p-5 rounded-lg border border-gray-200 h-64" />
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                {[0, 1].map((i) => (
                  <div key={i} className="bg-white p-5 rounded-lg border border-gray-200 h-24">
                    <div className="h-3 w-32 bg-gray-200 rounded mb-3" />
                    <div className="h-6 w-40 bg-gray-200 rounded" />
                  </div>
                ))}
              </div>
              <div className="bg-white p-5 rounded-lg border border-gray-200 h-48" />
              <div className="bg-white p-5 rounded-lg border border-gray-200 h-64" />
            </>
          )}
        </div>
      ) : isStaff ? (
        <div className="space-y-6">
          {/* Staff: Total Pemasukan (Kotor) & Pengeluaran Total */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div className="bg-white p-4 sm:p-6 rounded-lg border border-gray-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                <div className="p-2.5 sm:p-3 rounded-lg bg-indigo-50 text-indigo-600 shrink-0">
                  <TrendingUp size={22} className="sm:w-6 sm:h-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-gray-500">
                    Total Pemasukan (Kotor)
                  </p>
                  <p className="text-lg sm:text-2xl font-bold text-gray-900 truncate tabular-nums">
                    Rp {metrics.actualTotalIncome.toLocaleString('id-ID')}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs text-gray-500 tabular-nums">{sessions.length} transaksi</p>
              </div>
            </div>

            <div className="bg-white p-4 sm:p-6 rounded-lg border border-gray-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                <div className="p-2.5 sm:p-3 rounded-lg bg-red-50 text-red-600 shrink-0">
                  <TrendingDown size={22} className="sm:w-6 sm:h-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-gray-500">Pengeluaran Total</p>
                  <p className="text-lg sm:text-2xl font-bold text-gray-900 truncate tabular-nums">
                    Rp {metrics.totalExpense.toLocaleString('id-ID')}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs text-gray-500 tabular-nums">{expenses.length} catatan</p>
              </div>
            </div>
          </div>

          {/* Staff: Rincian Pengeluaran */}
          {renderExpensesTable()}

          {/* Staff: Riwayat Transaksi */}
          {renderTransactionsTable()}
        </div>
      ) : (
        <>
          {/* Admin: Top Metric Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white p-3.5 sm:p-5 rounded-lg border border-gray-200 flex flex-col sm:flex-row items-start sm:items-center gap-2.5 sm:gap-4">
              <div className="p-2 sm:p-2.5 rounded-lg bg-indigo-50 text-indigo-600 shrink-0">
                <Gamepad2 size={20} className="sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0 w-full">
                <p className="text-xs sm:text-sm font-medium text-gray-500">Rental</p>
                <p className="text-sm sm:text-xl font-bold text-gray-900 truncate tabular-nums">
                  Rp {metrics.rentalIncome.toLocaleString('id-ID')}
                </p>
              </div>
            </div>

            <div className="bg-white p-3.5 sm:p-5 rounded-lg border border-gray-200 flex flex-col sm:flex-row items-start sm:items-center gap-2.5 sm:gap-4">
              <div className="p-2 sm:p-2.5 rounded-lg bg-orange-50 text-orange-600 shrink-0">
                <Coffee size={20} className="sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0 w-full">
                <p className="text-xs sm:text-sm font-medium text-gray-500">F&B</p>
                <p className="text-sm sm:text-xl font-bold text-gray-900 truncate tabular-nums">
                  Rp {metrics.fbIncome.toLocaleString('id-ID')}
                </p>
              </div>
            </div>

            <div className="bg-white p-3.5 sm:p-5 rounded-lg border border-gray-200 flex flex-col sm:flex-row items-start sm:items-center gap-2.5 sm:gap-4">
              <div className="p-2 sm:p-2.5 rounded-lg bg-red-50 text-red-600 shrink-0">
                <TrendingDown size={20} className="sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0 w-full">
                <p className="text-xs sm:text-sm font-medium text-gray-500">Pengeluaran</p>
                <p className="text-sm sm:text-xl font-bold text-gray-900 truncate tabular-nums">
                  Rp {metrics.totalExpense.toLocaleString('id-ID')}
                </p>
              </div>
            </div>

            <div
              className={`p-3.5 sm:p-5 rounded-lg border flex flex-col sm:flex-row items-start sm:items-center gap-2.5 sm:gap-4 ${
                metrics.netProfit >= 0
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-red-50/70 border-red-200'
              }`}
            >
              <div
                className={`p-2 sm:p-2.5 rounded-lg shrink-0 ${
                  metrics.netProfit >= 0
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-red-100 text-red-700'
                }`}
              >
                {metrics.netProfit >= 0 ? (
                  <TrendingUp size={20} className="sm:w-6 sm:h-6" />
                ) : (
                  <TrendingDown size={20} className="sm:w-6 sm:h-6" />
                )}
              </div>
              <div className="min-w-0 w-full">
                <p
                  className={`text-xs sm:text-sm font-medium ${
                    metrics.netProfit >= 0 ? 'text-emerald-800' : 'text-red-800'
                  }`}
                >
                  Laba Bersih
                </p>
                <p
                  className={`text-sm sm:text-xl font-bold truncate tabular-nums ${
                    metrics.netProfit >= 0 ? 'text-emerald-950' : 'text-red-950'
                  }`}
                >
                  Rp {metrics.netProfit.toLocaleString('id-ID')}
                </p>
              </div>
            </div>
          </div>

          {/* Admin: Cash & QRIS Reconciliation Summary */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-4 py-3.5 sm:px-6 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <h2 className="text-base sm:text-lg font-bold text-gray-900">
                Ringkasan Penerimaan & Setoran Kas
              </h2>
              <p className="text-xs text-gray-500 tabular-nums">
                {sessions.length} transaksi selesai
                {metrics.splitCount > 0 ? ` · ${metrics.splitCount} transaksi Split digabungkan` : ''}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-gray-200">
              {/* Total Tunai */}
              <div className="p-4 sm:p-5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-500">Total Tunai Masuk</p>
                  <p className="text-lg sm:text-2xl font-bold text-gray-900 mt-1 tabular-nums">
                    Rp {metrics.totalTunai.toLocaleString('id-ID')}
                  </p>
                  <p className="text-xs text-gray-500 mt-1 tabular-nums">
                    {metrics.tunaiCount} tunai
                    {metrics.splitCount > 0 ? ` + ${metrics.splitCount} split` : ''}
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600 shrink-0">
                  <Banknote size={20} />
                </div>
              </div>

              {/* Total QRIS */}
              <div className="p-4 sm:p-5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-500">Total QRIS Masuk</p>
                  <p className="text-lg sm:text-2xl font-bold text-gray-900 mt-1 tabular-nums">
                    Rp {metrics.totalQris.toLocaleString('id-ID')}
                  </p>
                  <p className="text-xs text-gray-500 mt-1 tabular-nums">
                    {metrics.qrisCount} QRIS
                    {metrics.splitCount > 0 ? ` + ${metrics.splitCount} split` : ''}
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600 shrink-0">
                  <QrCode size={20} />
                </div>
              </div>

              {/* Estimasi Setoran Tunai */}
              <div
                className={`p-4 sm:p-5 flex items-start justify-between gap-3 ${
                  metrics.netCashDeposit >= 0 ? 'bg-slate-50/80' : 'bg-red-50/50'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-600">Estimasi Setoran Tunai</p>
                  <p
                    className={`text-lg sm:text-2xl font-bold mt-1 tabular-nums ${
                      metrics.netCashDeposit >= 0 ? 'text-indigo-700' : 'text-red-700'
                    }`}
                  >
                    Rp {metrics.netCashDeposit.toLocaleString('id-ID')}
                  </p>
                  <p className="text-xs text-gray-500 mt-1 tabular-nums">
                    Tunai Masuk − Pengeluaran (Rp {metrics.totalExpense.toLocaleString('id-ID')})
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-indigo-100 text-indigo-700 shrink-0">
                  <Wallet size={20} />
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
            {/* Payment Method Chart */}
            <div className="bg-white p-5 sm:p-6 rounded-lg border border-gray-200 lg:col-span-1">
              <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-4">
                Proporsi Pembayaran
              </h3>
              {paymentData.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={paymentData}
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={80}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {paymentData.map((entry, index) => (
                          <Cell key={`cell-${entry.name}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: number) => `Rp ${value.toLocaleString('id-ID')}`}
                      />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-sm text-gray-500 text-center px-4">
                  Belum ada data transaksi
                </div>
              )}
            </div>

            {/* Expenses List */}
            <div className="lg:col-span-2">{renderExpensesTable()}</div>

            {/* Transactions List */}
            <div className="lg:col-span-3">{renderTransactionsTable()}</div>
          </div>
        </>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, where, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { RentalSession, Expense } from '../types';
import { format, startOfDay, endOfDay, parseISO } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { Calendar, TrendingUp, TrendingDown, DollarSign, Gamepad2, Coffee } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

export default function Reports() {
  const [dateStr, setDateStr] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [loading, setLoading] = useState(true);
  
  const [sessions, setSessions] = useState<RentalSession[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);

  useEffect(() => {
    setLoading(true);
    const date = parseISO(dateStr);
    const start = startOfDay(date).getTime();
    const end = endOfDay(date).getTime();

    // Load Sessions
    const qSessions = query(
      collection(db, 'sessions'),
      where('status', '==', 'Completed'),
      where('endTime', '>=', start),
      where('endTime', '<=', end)
    );

    const unsubSessions = onSnapshot(qSessions, (snapshot) => {
      const data: RentalSession[] = [];
      snapshot.forEach((doc) => {
        data.push({ id: doc.id, ...doc.data() } as RentalSession);
      });
      setSessions(data);
      checkLoading(true, null);
    });

    // Load Expenses
    const qExpenses = query(
      collection(db, 'expenses'),
      where('date', '>=', start),
      where('date', '<=', end)
    );

    const unsubExpenses = onSnapshot(qExpenses, (snapshot) => {
      const data: Expense[] = [];
      snapshot.forEach((doc) => {
        data.push({ id: doc.id, ...doc.data() } as Expense);
      });
      setExpenses(data);
      checkLoading(null, true);
    });

    let sLoaded = false;
    let eLoaded = false;
    const checkLoading = (s: boolean | null, e: boolean | null) => {
      if (s !== null) sLoaded = true;
      if (e !== null) eLoaded = true;
      if (sLoaded && eLoaded) setLoading(false);
    };

    return () => {
      unsubSessions();
      unsubExpenses();
    };
  }, [dateStr]);

  // Calculations
  const rentalIncome = sessions.reduce((sum, s) => sum + (s.rentalCost || 0), 0);
  const fbIncome = sessions.reduce((sum, s) => {
    const sFb = s.items?.reduce((itemSum, item) => itemSum + (item.price * item.quantity), 0) || 0;
    return sum + sFb;
  }, 0);
  const totalIncome = rentalIncome + fbIncome;
  const totalExpense = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netProfit = totalIncome - totalExpense;

  // Chart Data
  const paymentData = [
    { name: 'Tunai', value: sessions.filter(s => s.paymentMethod === 'Tunai').reduce((sum, s) => sum + (s.totalCost || 0), 0) },
    { name: 'QRIS', value: sessions.filter(s => s.paymentMethod === 'QRIS').reduce((sum, s) => sum + (s.totalCost || 0), 0) }
  ].filter(d => d.value > 0);
  const COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#EF4444'];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Laporan Keuangan</h1>
        <div className="flex items-center w-full sm:w-auto space-x-2 bg-white p-2 rounded-lg border shadow-sm">
          <Calendar size={20} className="text-gray-500 flex-shrink-0" />
          <input 
            type="date" 
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            className="border-none focus:ring-0 text-sm font-medium text-gray-700 bg-transparent w-full"
          />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-10">Memuat data laporan...</div>
      ) : (
        <>
          {/* Top Metric Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white p-3 sm:p-6 rounded-lg border shadow-sm flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:space-x-4">
              <div className="p-2 sm:p-3 rounded-full bg-indigo-100 text-indigo-600">
                <Gamepad2 size={20} className="sm:w-[24px] sm:h-[24px]" />
              </div>
              <div className="w-full">
                <p className="text-xs sm:text-sm font-medium text-gray-500">Rental</p>
                <p className="text-sm sm:text-xl font-bold text-gray-900 truncate">Rp {rentalIncome.toLocaleString('id-ID')}</p>
              </div>
            </div>
            
            <div className="bg-white p-3 sm:p-6 rounded-lg border shadow-sm flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:space-x-4">
              <div className="p-2 sm:p-3 rounded-full bg-orange-100 text-orange-600">
                <Coffee size={20} className="sm:w-[24px] sm:h-[24px]" />
              </div>
              <div className="w-full">
                <p className="text-xs sm:text-sm font-medium text-gray-500">F&B</p>
                <p className="text-sm sm:text-xl font-bold text-gray-900 truncate">Rp {fbIncome.toLocaleString('id-ID')}</p>
              </div>
            </div>

            <div className="bg-white p-3 sm:p-6 rounded-lg border shadow-sm flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:space-x-4">
              <div className="p-2 sm:p-3 rounded-full bg-red-100 text-red-600">
                <TrendingDown size={20} className="sm:w-[24px] sm:h-[24px]" />
              </div>
              <div className="w-full">
                <p className="text-xs sm:text-sm font-medium text-gray-500">Pengeluaran</p>
                <p className="text-sm sm:text-xl font-bold text-gray-900 truncate">Rp {totalExpense.toLocaleString('id-ID')}</p>
              </div>
            </div>

            <div className={`p-3 sm:p-6 rounded-lg border shadow-sm flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:space-x-4 ${netProfit >= 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
              <div className={`p-2 sm:p-3 rounded-full ${netProfit >= 0 ? 'bg-green-200 text-green-700' : 'bg-red-200 text-red-700'}`}>
                {netProfit >= 0 ? <TrendingUp size={20} className="sm:w-[24px] sm:h-[24px]" /> : <TrendingDown size={20} className="sm:w-[24px] sm:h-[24px]" />}
              </div>
              <div className="w-full">
                <p className={`text-xs sm:text-sm font-medium ${netProfit >= 0 ? 'text-green-800' : 'text-red-800'}`}>Laba Bersih</p>
                <p className={`text-sm sm:text-xl font-bold truncate ${netProfit >= 0 ? 'text-green-900' : 'text-red-900'}`}>
                  Rp {netProfit.toLocaleString('id-ID')}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
            
            {/* Payment Method Chart */}
            <div className="bg-white p-6 rounded-lg border shadow-sm lg:col-span-1">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Metode Pembayaran</h3>
              {paymentData.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={paymentData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {paymentData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value: number) => `Rp ${value.toLocaleString('id-ID')}`} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-gray-500">
                  Belum ada data transaksi
                </div>
              )}
            </div>

            {/* Expenses List */}
            <div className="bg-white rounded-lg border shadow-sm lg:col-span-2 overflow-hidden flex flex-col">
              <div className="p-4 border-b bg-gray-50 flex justify-between items-center">
                <h3 className="text-lg font-bold text-gray-900">Rincian Pengeluaran</h3>
              </div>
              <div className="flex-1 overflow-y-auto max-h-[300px]">
                {expenses.length > 0 ? (
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-white sticky top-0">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Kategori</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Keterangan</th>
                        <th className="px-4 py-2 text-right text-xs font-medium text-gray-500">Nominal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {expenses.map(exp => (
                        <tr key={exp.id}>
                          <td className="px-4 py-2 text-sm text-gray-900">{exp.category}</td>
                          <td className="px-4 py-2 text-sm text-gray-500 truncate max-w-[200px]">{exp.description}</td>
                          <td className="px-4 py-2 text-sm font-medium text-gray-900 text-right">
                            Rp {exp.amount.toLocaleString('id-ID')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-8 text-center text-gray-500">Tidak ada pengeluaran hari ini</div>
                )}
              </div>
            </div>

            {/* Transactions List */}
            <div className="bg-white rounded-lg border shadow-sm lg:col-span-3 overflow-hidden">
              <div className="p-4 border-b bg-gray-50">
                <h3 className="text-lg font-bold text-gray-900">Riwayat Transaksi (Selesai)</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-white">
                    <tr>
                      <th className="px-3 py-2 sm:px-6 sm:py-3 text-left text-xs font-medium text-gray-500">Waktu Selesai</th>
                      <th className="px-3 py-2 sm:px-6 sm:py-3 text-left text-xs font-medium text-gray-500">Unit</th>
                      <th className="px-3 py-2 sm:px-6 sm:py-3 text-left text-xs font-medium text-gray-500">Durasi</th>
                      <th className="px-3 py-2 sm:px-6 sm:py-3 text-left text-xs font-medium text-gray-500">Kasir</th>
                      <th className="px-3 py-2 sm:px-6 sm:py-3 text-right text-xs font-medium text-gray-500">Sewa</th>
                      <th className="px-3 py-2 sm:px-6 sm:py-3 text-right text-xs font-medium text-gray-500">F&B</th>
                      <th className="px-3 py-2 sm:px-6 sm:py-3 text-right text-xs font-medium text-gray-500">Total</th>
                      <th className="px-3 py-2 sm:px-6 sm:py-3 text-center text-xs font-medium text-gray-500">Metode</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {sessions.map(s => {
                      const fbC = s.items?.reduce((sum, item) => sum + (item.price * item.quantity), 0) || 0;
                      return (
                        <tr key={s.id} className="hover:bg-gray-50">
                          <td className="px-3 py-2 sm:px-6 sm:py-4 text-sm text-gray-500">
                            {format(new Date(s.endTime!), 'HH:mm')}
                          </td>
                          <td className="px-3 py-2 sm:px-6 sm:py-4 text-sm font-medium text-gray-900">{s.unitName}</td>
                          <td className="px-3 py-2 sm:px-6 sm:py-4 text-sm text-gray-500">{s.durationMins} mnt</td>
                          <td className="px-3 py-2 sm:px-6 sm:py-4 text-sm text-gray-500">{s.staffName}</td>
                          <td className="px-3 py-2 sm:px-6 sm:py-4 text-sm text-gray-500 text-right">Rp {(s.rentalCost || 0).toLocaleString('id-ID')}</td>
                          <td className="px-3 py-2 sm:px-6 sm:py-4 text-sm text-gray-500 text-right">Rp {fbC.toLocaleString('id-ID')}</td>
                          <td className="px-3 py-2 sm:px-6 sm:py-4 text-sm font-bold text-gray-900 text-right">Rp {(s.totalCost || 0).toLocaleString('id-ID')}</td>
                          <td className="px-3 py-2 sm:px-6 sm:py-4 text-sm text-center">
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              s.paymentMethod === 'QRIS' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'
                            }`}>
                              {s.paymentMethod || 'Tunai'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {sessions.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-6 py-8 text-center text-gray-500">Belum ada transaksi selesai hari ini</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        </>
      )}
    </div>
  );
}

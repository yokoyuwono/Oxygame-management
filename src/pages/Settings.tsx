import React, { useState, useEffect } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Settings } from '../types';
import { Save, Gamepad2, Coffee, Users, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  
  const [ps3RateDay, setPs3RateDay] = useState<number>(0);
  const [ps3RateNight, setPs3RateNight] = useState<number>(0);
  const [ps4RateDay, setPs4RateDay] = useState<number>(0);
  const [ps4RateNight, setPs4RateNight] = useState<number>(0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const docRef = doc(db, 'settings', 'default');
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data() as Settings;
          setSettings(data);
          
          setPs3RateDay(data.ps3RateDay ?? data.ps3Rate ?? 0);
          setPs3RateNight(data.ps3RateNight ?? data.ps3Rate ?? 0);
          
          setPs4RateDay(data.ps4RateDay ?? data.ps4Rate ?? 0);
          setPs4RateNight(data.ps4RateNight ?? data.ps4Rate ?? 0);
        }
      } catch (error) {
        console.error("Error loading settings", error);
      } finally {
        setLoading(false);
      }
    };
    loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const docRef = doc(db, 'settings', 'default');
      await updateDoc(docRef, {
        ps3RateDay: Number(ps3RateDay),
        ps3RateNight: Number(ps3RateNight),
        ps4RateDay: Number(ps4RateDay),
        ps4RateNight: Number(ps4RateNight),
        ps3Rate: Number(ps3RateDay), // legacy fallback
        ps4Rate: Number(ps4RateDay) // legacy fallback
      });
      setMessage('Pengaturan berhasil disimpan');
      setTimeout(() => setMessage(''), 3000);
    } catch (error) {
      console.error("Error saving settings", error);
      setMessage('Gagal menyimpan pengaturan');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Pengaturan</h1>
      
      <div className="bg-white shadow rounded-lg p-6 mb-6">
        <h2 className="text-lg font-medium text-gray-900 mb-4">Manajemen Data</h2>
        <div className="space-y-3">
          <Link to="/units" className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-100 rounded-lg text-indigo-600">
                <Gamepad2 size={20} />
              </div>
              <span className="font-medium text-gray-900">Kelola Unit PS</span>
            </div>
            <ChevronRight size={20} className="text-gray-400" />
          </Link>
          <Link to="/menu" className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-100 rounded-lg text-orange-600">
                <Coffee size={20} />
              </div>
              <span className="font-medium text-gray-900">Kelola Menu F&B</span>
            </div>
            <ChevronRight size={20} className="text-gray-400" />
          </Link>
          <Link to="/staff" className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg text-green-600">
                <Users size={20} />
              </div>
              <span className="font-medium text-gray-900">Kelola Staff</span>
            </div>
            <ChevronRight size={20} className="text-gray-400" />
          </Link>
        </div>
      </div>

      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-lg font-medium text-gray-900 mb-4">Tarif Rental (per 6 menit)</h2>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-orange-50 p-4 rounded-lg border border-orange-100 space-y-4">
              <h3 className="font-semibold text-orange-800 flex items-center gap-2">
                ☀️ Tarif Siang <span className="text-xs font-normal">(06:00 - 18:00)</span>
              </h3>
              <div>
                <label className="block text-sm font-medium text-gray-700">Tarif PS3 (Rp)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={ps3RateDay}
                  onChange={(e) => setPs3RateDay(Number(e.target.value))}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Tarif PS4 (Rp)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={ps4RateDay}
                  onChange={(e) => setPs4RateDay(Number(e.target.value))}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-100 space-y-4">
              <h3 className="font-semibold text-indigo-800 flex items-center gap-2">
                🌙 Tarif Malam <span className="text-xs font-normal">(18:01 - 05:59)</span>
              </h3>
              <div>
                <label className="block text-sm font-medium text-gray-700">Tarif PS3 (Rp)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={ps3RateNight}
                  onChange={(e) => setPs3RateNight(Number(e.target.value))}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Tarif PS4 (Rp)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={ps4RateNight}
                  onChange={(e) => setPs4RateNight(Number(e.target.value))}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>
          </div>
          
          <p className="text-sm text-gray-500 bg-gray-50 p-3 rounded border">
            * Tarif dihitung per blok (6 menit). Sistem otomatis mendeteksi waktu tiap blok dan menerapkan tarif yang sesuai secara akurat.
          </p>

          {message && (
            <div className={`p-3 rounded-md text-sm ${message.includes('Gagal') ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
              {message}
            </div>
          )}

          <div className="flex justify-end pt-4">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center space-x-2 bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 disabled:opacity-50"
            >
              <Save size={20} />
              <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

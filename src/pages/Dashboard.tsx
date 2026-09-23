import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, getDoc, updateDoc, setDoc, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Unit, RentalSession, Settings, MenuItem, SessionItem } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { Play, Square, Coffee, Check, X, Clock, Gamepad2 } from 'lucide-react';
import { formatDistanceToNowStrict, format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { FoodModal, CheckoutModal } from '../components/Modals';

export default function Dashboard() {
  const { profile } = useAuth();
  const [units, setUnits] = useState<Unit[]>([]);
  const [activeSessions, setActiveSessions] = useState<{ [unitId: string]: RentalSession }>({});
  const [settings, setSettings] = useState<Settings | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  
  // Modals state
  const [checkoutSession, setCheckoutSession] = useState<RentalSession | null>(null);
  const [foodModalSession, setFoodModalSession] = useState<RentalSession | null>(null);
  
  // Refresh timer for UI updates
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    // Load Settings
    getDoc(doc(db, 'settings', 'default')).then(snap => {
      if (snap.exists()) setSettings(snap.data() as Settings);
    });

    // Load active menu items
    const qMenu = query(collection(db, 'menu'), where('isActive', '==', true));
    const unsubMenu = onSnapshot(qMenu, snap => {
      setMenuItems(snap.docs.map(d => ({ id: d.id, ...d.data() } as MenuItem)));
    });

    // Load units
    const qUnits = query(collection(db, 'units'));
    const unsubUnits = onSnapshot(qUnits, snap => {
      const u = snap.docs.map(d => ({ id: d.id, ...d.data() } as Unit));
      u.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      setUnits(u);
    });

    // Load active sessions
    const qSessions = query(collection(db, 'sessions'), where('status', '==', 'Active'));
    const unsubSessions = onSnapshot(qSessions, snap => {
      const sessionsMap: { [key: string]: RentalSession } = {};
      snap.docs.forEach(d => {
        const s = { id: d.id, ...d.data() } as RentalSession;
        sessionsMap[s.unitId] = s;
      });
      setActiveSessions(sessionsMap);
    });

    return () => {
      unsubMenu();
      unsubUnits();
      unsubSessions();
    };
  }, []);

  const handleStart = async (unit: Unit) => {
    if (!profile) return;
    try {
      const newRef = doc(collection(db, 'sessions'));
      const session: RentalSession = {
        id: newRef.id,
        unitId: unit.id,
        unitName: unit.name,
        unitType: unit.type,
        startTime: Date.now(),
        items: [],
        staffId: profile.id,
        staffName: profile.name,
        status: 'Active'
      };
      
      // Update unit status to 'Sedang Bermain'
      await updateDoc(doc(db, 'units', unit.id), { status: 'Sedang Bermain' });
      await setDoc(newRef, session);
    } catch (error) {
      console.error("Error starting session", error);
      alert("Gagal memulai sesi");
    }
  };

  const calculateRentalCost = (session: RentalSession, endTime: number = Date.now()) => {
    if (!settings) return { durationMins: 0, cost: 0 };
    
    const durationMs = endTime - session.startTime;
    const durationMins = Math.ceil(durationMs / 60000);
    
    // Pembulatan ke atas per kelipatan 6 menit
    const blocks = Math.ceil(durationMins / 6);
    
    let cost = 0;
    
    for (let i = 0; i < blocks; i++) {
      const blockTime = new Date(session.startTime + (i * 6 * 60000) + (3 * 60000));
      const hours = blockTime.getHours();
      
      let isDay = false;
      if (hours >= 6 && hours < 18) {
        isDay = true;
      }

      if (session.unitType === 'PS4') {
        if (isDay) {
          cost += (settings.ps4RateDay ?? settings.ps4Rate ?? 0);
        } else {
          cost += (settings.ps4RateNight ?? settings.ps4Rate ?? 0);
        }
      } else { // PS3
        if (isDay) {
          cost += (settings.ps3RateDay ?? settings.ps3Rate ?? 0);
        } else {
          cost += (settings.ps3RateNight ?? settings.ps3Rate ?? 0);
        }
      }
    }
    
    return { durationMins, cost };
  };

  const getFormatDuration = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Dashboard Kasir</h1>
      
      {!settings && (
        <div className="bg-yellow-50 p-4 border border-yellow-200 rounded-md text-yellow-800">
          Pengaturan tarif belum diload. Harap tunggu atau cek Pengaturan.
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4">
        {units.map(unit => {
          const session = activeSessions[unit.id];
          const isMaintenance = unit.status === 'Maintenance';
          const isPlaying = unit.status === 'Sedang Bermain' && session;

          let currentCost = 0;
          let durationStr = '00:00:00';
          if (isPlaying) {
            currentCost = calculateRentalCost(session).cost;
            durationStr = getFormatDuration(now - session.startTime);
          }

          return (
            <div key={unit.id} className={`border rounded-lg shadow-sm overflow-hidden flex flex-col ${
              isMaintenance ? 'bg-gray-100 border-gray-300' : 
              isPlaying ? 'bg-white border-indigo-200 ring-1 ring-indigo-500' : 'bg-white border-gray-200'
            }`}>
              <div className={`p-3 sm:p-4 border-b flex justify-between items-center ${
                isMaintenance ? 'bg-gray-200' : 
                isPlaying ? 'bg-indigo-50' : 'bg-green-50'
              }`}>
                <div>
                  <h3 className="font-bold text-base md:text-lg text-gray-900">{unit.name}</h3>
                  <span className="text-[10px] md:text-xs font-medium text-gray-500 bg-white px-2 py-0.5 rounded-full border shadow-sm">
                    {unit.type}
                  </span>
                </div>
                <div className="text-right">
                  <span className={`text-[10px] md:text-xs font-bold uppercase px-1.5 py-1 sm:px-2 sm:py-1 rounded ${
                    isMaintenance ? 'bg-gray-300 text-gray-700' : 
                    isPlaying ? 'bg-indigo-200 text-indigo-800' : 'bg-green-200 text-green-800'
                  }`}>
                    {unit.status}
                  </span>
                </div>
              </div>
              
              <div className="p-3 sm:p-4 flex-1 flex flex-col justify-center">
                {isMaintenance ? (
                  <div className="text-center text-gray-500 py-4">
                    Unit dalam perbaikan
                  </div>
                ) : isPlaying ? (
                  <div className="space-y-4 text-center">
                    <div>
                      <div className="text-2xl sm:text-4xl font-mono font-bold text-gray-900 tracking-wider">
                        {durationStr}
                      </div>
                      <div className="text-sm text-gray-500 mt-1 flex items-center justify-center">
                        <Clock size={14} className="mr-1" />
                        Mulai {format(new Date(session.startTime), 'HH:mm')}
                      </div>
                    </div>
                    
                    <div className="bg-gray-50 p-2 sm:p-3 rounded-lg border">
                      <div className="flex justify-between text-xs sm:text-sm mb-1">
                        <span className="text-gray-500">Sewa:</span>
                        <span className="font-medium">Rp {currentCost.toLocaleString('id-ID')}</span>
                      </div>
                      <div className="flex justify-between text-xs sm:text-sm">
                        <span className="text-gray-500 truncate mr-1">F&B ({session.items?.length || 0}):</span>
                        <span className="font-medium">
                          Rp {(session.items?.reduce((sum, item) => sum + (item.price * item.quantity), 0) || 0).toLocaleString('id-ID')}
                        </span>
                      </div>
                      <div className="border-t mt-1.5 sm:mt-2 pt-1.5 sm:pt-2 flex justify-between text-sm sm:text-base font-bold text-indigo-700">
                        <span>Total:</span>
                        <span>
                          Rp {(currentCost + (session.items?.reduce((sum, item) => sum + (item.price * item.quantity), 0) || 0)).toLocaleString('id-ID')}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6 text-gray-400">
                    <Gamepad2 size={48} className="mx-auto mb-2 opacity-50" />
                    <p>Unit siap digunakan</p>
                  </div>
                )}
              </div>

              <div className="p-2 sm:p-3 bg-gray-50 border-t flex gap-1.5 sm:gap-2">
                {!isMaintenance && !isPlaying && (
                  <button 
                    onClick={() => handleStart(unit)}
                    className="flex-1 bg-green-600 hover:bg-green-700 text-white py-1.5 sm:py-2 rounded-md text-sm sm:text-base font-medium flex justify-center items-center gap-1 transition-colors"
                  >
                    <Play size={16} className="sm:w-[18px] sm:h-[18px]" /> Start
                  </button>
                )}
                
                {isPlaying && (
                  <>
                    <button 
                      onClick={() => setFoodModalSession(session)}
                      className="flex-1 bg-orange-500 hover:bg-orange-600 text-white py-1.5 sm:py-2 rounded-md text-sm sm:text-base font-medium flex justify-center items-center gap-1 transition-colors"
                    >
                      <Coffee size={16} className="sm:w-[18px] sm:h-[18px]" /> F&B
                    </button>
                    <button 
                      onClick={() => setCheckoutSession(session)}
                      className="flex-1 bg-red-600 hover:bg-red-700 text-white py-1.5 sm:py-2 rounded-md text-sm sm:text-base font-medium flex justify-center items-center gap-1 transition-colors"
                    >
                      <Square size={16} className="sm:w-[18px] sm:h-[18px]" /> Stop
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modals */}
      {foodModalSession && (
        <FoodModal 
          session={foodModalSession} 
          menuItems={menuItems}
          onClose={() => setFoodModalSession(null)} 
        />
      )}
      
      {checkoutSession && settings && (
        <CheckoutModal 
          session={checkoutSession}
          settings={settings}
          onClose={() => setCheckoutSession(null)}
        />
      )}
    </div>
  );
}


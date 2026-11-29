import React, { useState } from 'react';
import { doc, updateDoc, collection, addDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { logFirestoreError, OperationType } from '../lib/firestoreError';
import { useAuth } from '../contexts/AuthContext';
import { RentalSession, MenuItem, SessionItem, Settings } from '../types';
import { X, Plus, Minus, ShoppingCart, Check } from 'lucide-react';
import { format } from 'date-fns';

export function FoodModal({ 
  session, 
  menuItems, 
  onClose 
}: { 
  session: RentalSession, 
  menuItems: MenuItem[], 
  onClose: () => void 
}) {
  const [cart, setCart] = useState<SessionItem[]>(session.items || []);
  const [mobileView, setMobileView] = useState<'menu' | 'cart'>('menu');

  const addToCart = (menuItem: MenuItem) => {
    const existing = cart.find(item => item.menuItemId === menuItem.id);
    if (existing) {
      setCart(cart.map(item => 
        item.menuItemId === menuItem.id 
          ? { ...item, quantity: item.quantity + 1 } 
          : item
      ));
    } else {
      setCart([...cart, {
        menuItemId: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: 1
      }]);
    }
  };

  const removeFromCart = (menuItemId: string) => {
    const existing = cart.find(item => item.menuItemId === menuItemId);
    if (existing && existing.quantity > 1) {
      setCart(cart.map(item => 
        item.menuItemId === menuItemId 
          ? { ...item, quantity: item.quantity - 1 } 
          : item
      ));
    } else {
      setCart(cart.filter(item => item.menuItemId !== menuItemId));
    }
  };

  const handleSave = async () => {
    try {
      await updateDoc(doc(db, 'sessions', session.id), {
        items: cart
      });
      onClose();
    } catch (error) {
      console.error("Error saving F&B", error);
      alert("Gagal menyimpan pesanan");
    }
  };

  const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm transition-opacity" onClick={onClose}></div>
      
      <div className="relative z-10 w-full bg-white rounded-t-2xl sm:rounded-2xl text-left shadow-xl flex flex-col h-[90vh] md:h-[600px] sm:max-w-3xl">
          
          {/* Header Mobile (Tabs) */}
          <div className="md:hidden flex border-b bg-gray-50 shrink-0">
            <button 
              onClick={() => setMobileView('menu')}
              className={`flex-1 py-3 text-sm font-medium text-center ${mobileView === 'menu' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white' : 'text-gray-500 hover:text-gray-700'}`}
            >
              Pilih Menu
            </button>
            <button 
              onClick={() => setMobileView('cart')}
              className={`flex-1 py-3 text-sm font-medium text-center flex items-center justify-center gap-2 ${mobileView === 'cart' ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white' : 'text-gray-500 hover:text-gray-700'}`}
            >
              Pesanan
              {totalItems > 0 && (
                <span className="bg-indigo-600 text-white text-xs px-2 py-0.5 rounded-full">
                  {totalItems}
                </span>
              )}
            </button>
          </div>

          <div className="bg-white p-4 sm:p-6 flex flex-col md:flex-row flex-1 overflow-hidden">
            
            {/* Menu Selection */}
            <div className={`${mobileView === 'menu' ? 'flex' : 'hidden'} md:flex flex-1 w-full md:w-1/2 flex-col md:border-r pb-2 md:pb-0 pr-0 md:pr-4`}>
              <div className="flex justify-between items-center mb-4 shrink-0">
                <h3 className="text-lg font-medium text-gray-900 hidden md:block">Pilih Menu</h3>
                <h3 className="text-lg font-medium text-gray-900 md:hidden">Menu Tersedia</h3>
                <button className="md:hidden text-gray-400" onClick={onClose}><X size={24} /></button>
              </div>
              <div className="flex-1 overflow-y-auto overscroll-contain pr-2 pb-20 md:pb-4">
                <div className="grid grid-cols-2 gap-3">
                  {menuItems.map(item => (
                    <div 
                      key={item.id} 
                      onClick={() => addToCart(item)}
                      className="relative flex flex-col p-3 border rounded-xl hover:border-indigo-300 hover:shadow-sm bg-white hover:bg-indigo-50/50 transition-all cursor-pointer active:scale-[0.98]"
                    >
                      <div className="flex-1 pr-8">
                        <p className="font-medium text-sm text-gray-900 leading-tight mb-1">{item.name}</p>
                        <p className="text-xs font-semibold text-indigo-600">Rp {item.price.toLocaleString('id-ID')}</p>
                      </div>
                      <div className="absolute bottom-3 right-3">
                        <button 
                          onClick={(e) => { e.stopPropagation(); addToCart(item); }}
                          className="bg-indigo-100 text-indigo-700 p-1.5 rounded-lg hover:bg-indigo-200 active:bg-indigo-300 transition-colors shadow-sm pointer-events-none"
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                {menuItems.length === 0 && <p className="text-gray-500 text-center py-4">Menu kosong</p>}
              </div>
            </div>

            {/* Cart */}
            <div className={`${mobileView === 'cart' ? 'flex' : 'hidden'} md:flex flex-1 w-full md:w-1/2 flex-col pl-0 md:pl-4`}>
              <div className="flex justify-between items-center mb-4 shrink-0">
                <h3 className="text-lg font-medium text-gray-900 flex items-center gap-2">
                  <ShoppingCart size={20} /> <span className="hidden md:inline">Pesanan {session.unitName}</span>
                  <span className="md:hidden">Daftar Pesanan</span>
                </h3>
                <button className="text-gray-400 md:hidden" onClick={onClose}><X size={24} /></button>
                <button className="hidden md:block text-gray-400" onClick={onClose}><X size={24} /></button>
              </div>
              
              <div className="flex-1 overflow-y-auto overscroll-contain space-y-2 pr-2 pb-4">
                {cart.map(item => (
                  <div key={item.menuItemId} className="flex justify-between items-center p-2 border-b">
                    <div className="flex-1">
                      <p className="font-medium text-sm text-gray-900">{item.name}</p>
                      <p className="text-xs text-gray-500">Rp {(item.price * item.quantity).toLocaleString('id-ID')}</p>
                    </div>
                    <div className="flex items-center space-x-3">
                      <button onClick={() => removeFromCart(item.menuItemId)} className="text-red-500 bg-red-50 p-1 rounded hover:bg-red-100 transition-colors">
                        <Minus size={16} />
                      </button>
                      <span className="font-medium w-4 text-center">{item.quantity}</span>
                      <button onClick={() => addToCart({ id: item.menuItemId } as any)} className="text-green-500 bg-green-50 p-1 rounded hover:bg-green-100 transition-colors">
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>
                ))}
                {cart.length === 0 && <p className="text-gray-500 text-center py-4 text-sm">Belum ada pesanan</p>}
              </div>
              
              <div className="pt-4 border-t shrink-0">
                <div className="flex justify-between items-center font-bold text-lg mb-4">
                  <span>Total F&B:</span>
                  <span>Rp {total.toLocaleString('id-ID')}</span>
                </div>
                <button
                  onClick={handleSave}
                  className="w-full bg-indigo-600 text-white py-3 rounded-md font-medium hover:bg-indigo-700 transition-colors shadow-sm"
                >
                  Simpan Pesanan
                </button>
              </div>
            </div>

          </div>
        </div>
      </div>
    );
  }

export function CheckoutModal({ 
  session, 
  settings, 
  onClose 
}: { 
  session: RentalSession, 
  settings: Settings, 
  onClose: () => void 
}) {
  const { profile } = useAuth();
  const [paymentMethod, setPaymentMethod] = useState<'Tunai' | 'QRIS' | 'Split'>('Tunai');
  const [splitTunai, setSplitTunai] = useState<number | ''>('');
  const [splitQris, setSplitQris] = useState<number | ''>('');
  const [processing, setProcessing] = useState(false);
  
  // Calculate final costs
  const [endTime] = useState(Date.now());
  const durationMs = endTime - session.startTime;
  const durationMins = Math.ceil(durationMs / 60000);
  const blocks = Math.ceil(durationMins / 6);
  
  // Hitung tarif secara akurat per-blok
  let rentalCost = 0;
  let dayBlocks = 0;
  let nightBlocks = 0;
  
  // Iterate setiap blok
  for (let i = 0; i < blocks; i++) {
    // Cari waktu pada tengah-tengah blok ini
    const blockTime = new Date(session.startTime + (i * 6 * 60000) + (3 * 60000));
    const hours = blockTime.getHours();
    
    // Siang: 06:00 - 18:00 (hours 6 s.d. 17)
    // Malam: 18:01 - 05:59 (hours 18 s.d. 23, 0 s.d. 5)
    let isDay = false;
    if (hours >= 6 && hours < 18) {
      isDay = true;
    }

    if (session.unitType === 'PS4') {
      if (isDay) {
        rentalCost += (settings.ps4RateDay ?? settings.ps4Rate ?? 0);
        dayBlocks++;
      } else {
        rentalCost += (settings.ps4RateNight ?? settings.ps4Rate ?? 0);
        nightBlocks++;
      }
    } else { // PS3
      if (isDay) {
        rentalCost += (settings.ps3RateDay ?? settings.ps3Rate ?? 0);
        dayBlocks++;
      } else {
        rentalCost += (settings.ps3RateNight ?? settings.ps3Rate ?? 0);
        nightBlocks++;
      }
    }
  }
  
  const fbCost = session.items?.reduce((sum, item) => sum + (item.price * item.quantity), 0) || 0;
  const calculatedTotalCost = rentalCost + fbCost;

  const [finalTotalCost, setFinalTotalCost] = useState<number | ''>(calculatedTotalCost);
  const [isEditingTotal, setIsEditingTotal] = useState(false);
  const activeTotal = typeof finalTotalCost === 'number' ? finalTotalCost : 0;

  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleCheckout = async () => {
    setErrorMsg('');
    if (paymentMethod === 'Split') {
      const tunaiVal = Number(splitTunai) || 0;
      const qrisVal = Number(splitQris) || 0;
      if (tunaiVal + qrisVal !== activeTotal) {
        setErrorMsg(`Total Split (Rp ${(tunaiVal + qrisVal).toLocaleString('id-ID')}) tidak sama dengan Total Tagihan (Rp ${activeTotal.toLocaleString('id-ID')})`);
        return;
      }
    }

    setProcessing(true);
    try {
      // 1. Update session to completed with checkout handler info
      const updateData: Record<string, any> = {
        status: 'Completed',
        endTime,
        durationMins,
        rentalCost,
        totalCost: activeTotal,
        paymentMethod,
        checkoutStaffId: profile?.id || session.staffId,
        checkoutStaffName: profile?.name || session.staffName,
      };
      
      if (paymentMethod === 'Split') {
        updateData.splitTunai = Number(splitTunai) || 0;
        updateData.splitQris = Number(splitQris) || 0;
      }

      await updateDoc(doc(db, 'sessions', session.id), updateData);
      
      // 2. Set unit back to 'Kosong'
      await updateDoc(doc(db, 'units', session.unitId), {
        status: 'Kosong'
      });
      
      onClose();
    } catch (error) {
      logFirestoreError(error, OperationType.UPDATE, `sessions/${session.id}`);
      setErrorMsg("Checkout gagal");
      setProcessing(false);
    }
  };

  const handleCancel = async () => {
    setProcessing(true);
    setErrorMsg('');
    try {
      await updateDoc(doc(db, 'sessions', session.id), {
        status: 'Cancelled',
        endTime,
        cancelReason: 'Salah Start'
      });
      await updateDoc(doc(db, 'units', session.unitId), {
        status: 'Kosong'
      });
      onClose();
    } catch (error) {
      console.error("Error cancelling", error);
      setErrorMsg("Gagal membatalkan sesi");
      setProcessing(false);
    }
  };

  const formatTime = (ms: number) => {
    return format(new Date(ms), 'HH:mm');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm transition-opacity" onClick={onClose}></div>
      
      <div className="relative z-10 w-full bg-white rounded-t-2xl sm:rounded-2xl text-left shadow-xl flex flex-col max-h-[90vh] sm:max-h-[600px] sm:max-w-md">
          <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4 flex-1 overflow-y-auto overscroll-contain">
            <div className="flex justify-between items-center mb-5 border-b pb-3">
              <h3 className="text-xl font-bold text-gray-900">Checkout {session.unitName}</h3>
              <button className="text-gray-400 hover:text-gray-600" onClick={onClose}><X size={24} /></button>
            </div>
            
            <div className="space-y-4">
              <div className="bg-gray-50 p-4 rounded-lg border space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Mulai</span>
                  <span className="font-medium">{formatTime(session.startTime)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Selesai</span>
                  <span className="font-medium">{formatTime(endTime)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Total Durasi</span>
                  <span className="font-medium text-right">
                    {durationMins} Menit ({blocks} blok)
                    <div className="text-xs text-gray-400 font-normal mt-0.5">
                      {dayBlocks > 0 && <span>☀️ {dayBlocks} Siang </span>}
                      {nightBlocks > 0 && <span>🌙 {nightBlocks} Malam</span>}
                    </div>
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t">
                  <span className="text-gray-500">Biaya Sewa</span>
                  <span className="font-medium">Rp {rentalCost.toLocaleString('id-ID')}</span>
                </div>
                
                {session.items && session.items.length > 0 && (
                  <div className="pt-2 border-t mt-2">
                    <span className="text-gray-500 mb-1 block">Pesanan F&B:</span>
                    {session.items.map(item => (
                      <div key={item.menuItemId} className="flex justify-between text-xs text-gray-600 ml-2">
                        <span>{item.quantity}x {item.name}</span>
                        <span>Rp {(item.price * item.quantity).toLocaleString('id-ID')}</span>
                      </div>
                    ))}
                    <div className="flex justify-between mt-1 pt-1 border-t border-dashed">
                      <span className="text-gray-500">Total F&B</span>
                      <span className="font-medium">Rp {fbCost.toLocaleString('id-ID')}</span>
                    </div>
                  </div>
                )}
              </div>
              
              <div className="flex flex-col gap-2 bg-indigo-50 p-4 rounded-lg border border-indigo-100">
                <div className="flex justify-between items-center text-xl font-bold text-indigo-700">
                  <span>TOTAL TAGIHAN</span>
                  {isEditingTotal ? (
                    <div className="flex items-center gap-2">
                      <span className="text-sm">Rp</span>
                      <input 
                        type="number"
                        value={finalTotalCost}
                        onChange={(e) => setFinalTotalCost(e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-32 rounded border-indigo-200 p-1 text-right text-lg text-indigo-700 bg-white shadow-inner"
                        autoFocus
                        onBlur={() => setIsEditingTotal(false)}
                        onKeyDown={(e) => { if (e.key === 'Enter') setIsEditingTotal(false); }}
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 cursor-pointer group" onClick={() => setIsEditingTotal(true)}>
                      <span>Rp {activeTotal.toLocaleString('id-ID')}</span>
                      <span className="text-xs font-normal text-indigo-400 group-hover:text-indigo-600 underline">Ubah</span>
                    </div>
                  )}
                </div>
                {activeTotal !== calculatedTotalCost && (
                  <div className="text-xs text-indigo-500 text-right">
                    Asli: Rp {calculatedTotalCost.toLocaleString('id-ID')}
                  </div>
                )}
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Metode Pembayaran</label>
                <div className="grid grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Tunai')}
                    className={`py-3 border rounded-md font-medium text-sm flex justify-center items-center gap-2 ${
                      paymentMethod === 'Tunai' 
                        ? 'bg-indigo-600 text-white border-indigo-600' 
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {paymentMethod === 'Tunai' && <Check size={16} />} Tunai
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('QRIS')}
                    className={`py-3 border rounded-md font-medium text-sm flex justify-center items-center gap-2 ${
                      paymentMethod === 'QRIS' 
                        ? 'bg-indigo-600 text-white border-indigo-600' 
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {paymentMethod === 'QRIS' && <Check size={16} />} QRIS
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Split')}
                    className={`py-3 border rounded-md font-medium text-sm flex justify-center items-center gap-2 ${
                      paymentMethod === 'Split' 
                        ? 'bg-indigo-600 text-white border-indigo-600' 
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {paymentMethod === 'Split' && <Check size={16} />} Split
                  </button>
                </div>
                
                {paymentMethod === 'Split' && (
                  <div className="mt-4 grid grid-cols-2 gap-3 p-3 bg-gray-50 border rounded-lg">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Nominal Tunai</label>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500 text-sm">Rp</span>
                        <input
                          type="number"
                          value={splitTunai}
                          onChange={(e) => {
                            const val = e.target.value === '' ? '' : Number(e.target.value);
                            setSplitTunai(val);
                            if (typeof val === 'number') {
                              setSplitQris(Math.max(0, activeTotal - val));
                            } else {
                              setSplitQris('');
                            }
                          }}
                          className="pl-9 w-full rounded-md border-gray-300 border p-2 text-sm focus:border-indigo-500 focus:ring-indigo-500"
                          placeholder="0"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Nominal QRIS</label>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500 text-sm">Rp</span>
                        <input
                          type="number"
                          value={splitQris}
                          onChange={(e) => {
                            const val = e.target.value === '' ? '' : Number(e.target.value);
                            setSplitQris(val);
                            if (typeof val === 'number') {
                              setSplitTunai(Math.max(0, activeTotal - val));
                            } else {
                              setSplitTunai('');
                            }
                          }}
                          className="pl-9 w-full rounded-md border-gray-300 border p-2 text-sm focus:border-indigo-500 focus:ring-indigo-500"
                          placeholder="0"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="bg-gray-50 px-4 py-4 pb-8 sm:pb-4 sm:px-6 flex flex-col gap-2 shrink-0 rounded-b-2xl">
            {errorMsg && (
              <div className="bg-red-50 text-red-700 p-3 rounded-md text-sm mb-2 border border-red-100">
                {errorMsg}
              </div>
            )}
            
            {showCancelConfirm ? (
              <div className="bg-red-50 border border-red-200 p-4 rounded-lg flex flex-col gap-3">
                <p className="text-sm text-red-800 font-medium">Batalkan sesi ini tanpa biaya? (Hanya gunakan jika salah start)</p>
                <div className="flex gap-2 justify-end">
                  <button
                    onClick={() => setShowCancelConfirm(false)}
                    disabled={processing}
                    className="px-4 py-2 bg-white border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Kembali
                  </button>
                  <button
                    onClick={handleCancel}
                    disabled={processing}
                    className="px-4 py-2 bg-red-600 text-white rounded-md text-sm font-medium hover:bg-red-700 disabled:opacity-50 flex items-center justify-center min-w-[100px]"
                  >
                    {processing ? '...' : 'Ya, Batalkan'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row-reverse gap-2 w-full">
                <button
                  onClick={handleCheckout}
                  disabled={processing}
                  className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-3 bg-green-600 text-base font-medium text-white hover:bg-green-700 focus:outline-none disabled:opacity-50 sm:w-auto sm:text-sm"
                >
                  {processing ? 'Memproses...' : 'Selesaikan Pembayaran'}
                </button>
                <button
                  onClick={() => setShowCancelConfirm(true)}
                  disabled={processing}
                  className="w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-3 bg-white text-base font-medium text-red-600 hover:bg-red-50 focus:outline-none sm:w-auto sm:text-sm"
                >
                  Batalkan Sesi
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

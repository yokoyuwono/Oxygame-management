import React from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Gamepad2, Settings, Users, Coffee, Receipt, BarChart3, LogOut } from 'lucide-react';
import { cn } from '../lib/utils';

export default function Layout() {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isAdmin = profile?.role === 'Admin';

  const navItems = [
    { name: 'Dashboard', path: '/', icon: Gamepad2, show: true, showOnMobile: true },
    { name: 'Units', path: '/units', icon: Gamepad2, show: isAdmin, showOnMobile: false },
    { name: 'F&B', path: '/menu', icon: Coffee, show: isAdmin, showOnMobile: false },
    { name: 'Staff', path: '/staff', icon: Users, show: isAdmin, showOnMobile: false },
    { name: 'Pengeluaran', path: '/expenses', icon: Receipt, show: true, showOnMobile: true },
    { name: 'Laporan', path: '/reports', icon: BarChart3, show: isAdmin, showOnMobile: true },
    { name: 'Pengaturan', path: '/settings', icon: Settings, show: isAdmin, showOnMobile: true },
  ];

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
      {/* Mobile top bar */}
      <div className="md:hidden bg-white border-b flex items-center justify-between p-4 sticky top-0 z-20">
        <div className="flex items-center space-x-2 text-indigo-600 font-bold text-xl">
          <Gamepad2 />
          <span>RentalPS</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-sm font-medium text-gray-900">
            {profile?.name}
          </div>
          <button onClick={handleSignOut} className="text-gray-500 hover:text-red-600 transition-colors">
            <LogOut size={20} />
          </button>
        </div>
      </div>

      {/* Desktop Sidebar */}
      <div className="hidden md:flex fixed inset-y-0 left-0 bg-white border-r w-64 transform transition-transform duration-200 ease-in-out z-10 md:relative md:translate-x-0 flex-col">
        <div className="p-6 flex items-center space-x-2 text-indigo-600 font-bold text-2xl">
          <Gamepad2 size={32} />
          <span>RentalPS</span>
        </div>

        <div className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
          {navItems.filter(item => item.show).map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "flex items-center space-x-3 px-3 py-2.5 rounded-lg transition-colors font-medium text-sm",
                  isActive 
                    ? "bg-indigo-50 text-indigo-700" 
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                )}
              >
                <item.icon size={20} className={isActive ? "text-indigo-600" : "text-gray-400"} />
                <span>{item.name}</span>
              </Link>
            )
          })}
        </div>

        <div className="p-4 border-t">
          <div className="flex items-center mb-4 px-3">
            <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold uppercase mr-3">
              {profile?.name?.[0] || 'U'}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-medium text-gray-900 truncate">{profile?.name}</p>
              <p className="text-xs text-gray-500">{profile?.role}</p>
            </div>
          </div>
          <button 
            onClick={handleSignOut}
            className="w-full flex items-center space-x-2 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          >
            <LogOut size={20} />
            <span>Keluar</span>
          </button>
        </div>
      </div>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto p-4 pb-[60px] md:p-8">
        <Outlet />
      </main>
      
      {/* Mobile Bottom Navigation */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t flex justify-around items-center z-30 pb-2 pt-1">
        {navItems.filter(item => item.show && item.showOnMobile).map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex flex-col items-center justify-center w-full py-2 transition-colors",
                isActive ? "text-indigo-600" : "text-gray-500 hover:text-gray-900"
              )}
            >
              <item.icon size={20} className="mb-1" />
              <span className="text-[10px] text-center">{item.name}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, CarFront, Grid2x2, Car, Ticket, Receipt, LineChart, Bell, LogOut, X, Map } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { toast } from 'sonner';

export default function Sidebar({ isOpen, setIsOpen }: { isOpen: boolean, setIsOpen: (val: boolean) => void }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    toast.success('Signed out successfully');
    navigate('/login');
  };

  const navs = [
    { name: 'Dashboard', path: '/dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
    { name: 'Entry/Exit', path: '/entry-exit', icon: <CarFront className="w-5 h-5" /> },
    { name: 'Slot View', path: '/slots', icon: <Grid2x2 className="w-5 h-5" /> },
    { name: 'Vehicles', path: '/vehicles', icon: <Car className="w-5 h-5" /> },
    { name: 'Visitor Pass', path: '/visitor-pass', icon: <Ticket className="w-5 h-5" /> },
    { name: 'Billing', path: '/billing', icon: <Receipt className="w-5 h-5" /> },
    { name: 'Reports', path: '/reports', icon: <LineChart className="w-5 h-5" /> },
    { name: 'Alerts', path: '/alerts', icon: <Bell className="w-5 h-5" /> },
    { name: 'Parking Map', path: '/map', icon: <Map className="w-5 h-5" /> },
  ];

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden" onClick={() => setIsOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`print:hidden fixed md:relative h-screen shrink-0 inset-y-0 left-0 z-40 w-64 md:w-20 lg:w-64 bg-[#12182b]/90 backdrop-blur-xl border-r border-white/5 transform transition-transform duration-300 ease-in-out flex flex-col ${isOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0`}>
        
        {/* Logo */}
        <div className="flex items-center justify-between h-20 px-6 md:px-0 lg:px-6 md:justify-center lg:justify-start border-b border-white/5 shrink-0">
          <div className="flex items-center">
            <div className="w-10 h-10 rounded-xl bg-[#00f5ff]/10 flex items-center justify-center border border-[#00f5ff]/20 shadow-[0_0_15px_rgba(0,245,255,0.15)] lg:mr-3">
              <CarFront className="w-6 h-6 text-[#00f5ff]" />
            </div>
            <span className="font-bold text-xl tracking-tight text-white md:hidden lg:block">ParkFlow <span className="text-[#00f5ff]">V2</span></span>
          </div>
          <button onClick={() => setIsOpen(false)} className="md:hidden text-neutral-400 hover:text-white">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 overflow-y-auto py-6 px-4 md:px-2 lg:px-4 space-y-2 scrollbar-hide">
          {navs.map((n) => (
            <NavLink
              key={n.name}
              to={n.path}
              onClick={() => setIsOpen(false)}
              className={({ isActive }) =>
                `flex items-center px-4 py-3 md:justify-center lg:justify-start rounded-xl transition-all group ${
                  isActive
                    ? 'bg-[#00f5ff]/10 text-[#00f5ff] font-bold border border-[#00f5ff]/20 shadow-[0_0_15px_rgba(0,245,255,0.05)]'
                    : 'text-neutral-400 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <div className="shrink-0">{n.icon}</div>
              <span className="ml-3 md:hidden lg:block">{n.name}</span>
            </NavLink>
          ))}
        </nav>

        {/* User Info */}
        <div className="p-4 md:p-2 lg:p-4 border-t border-white/5 shrink-0 bg-black/20">
          <div className="flex items-center md:justify-center lg:justify-start gap-3 mb-4 px-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#00f5ff] to-blue-500 flex items-center justify-center text-black font-bold shrink-0">
              {user?.email?.charAt(0).toUpperCase()}
            </div>
            <div className="overflow-hidden md:hidden lg:block">
              <p className="text-sm font-bold text-white truncate">{user?.email}</p>
              <p className="text-xs text-[#00f5ff]">Admin</p>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="w-full flex items-center justify-center lg:justify-start gap-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 py-2.5 px-4 rounded-lg transition-colors border border-rose-500/20 text-sm font-bold"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="md:hidden lg:block">Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}

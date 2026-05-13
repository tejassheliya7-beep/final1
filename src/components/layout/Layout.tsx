import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import { Menu, Search, Sun, Moon } from 'lucide-react';
import { useParking } from '@/context/ParkingContext';

export default function Layout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [theme, setTheme] = useState('dark');
  const { vehicles, slots } = useParking();
  const location = useLocation();

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    if (newTheme === 'light') {
      document.documentElement.classList.add('light-theme');
    } else {
      document.documentElement.classList.remove('light-theme');
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#0a0f1e] text-white selection:bg-[#00f5ff]/30">
      <Sidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />
      
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <header className="h-20 border-b border-white/5 flex items-center justify-between px-6 shrink-0 bg-[#0a0f1e]/80 backdrop-blur-md z-10 print:hidden">
          <div className="flex items-center gap-4 w-full md:w-auto">
            <button onClick={() => setSidebarOpen(true)} className="md:hidden p-2 bg-white/5 rounded-lg text-neutral-400 hover:text-white">
              <Menu className="w-6 h-6" />
            </button>
            
            {/* Global Search */}
            <div className="relative hidden md:block w-96">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <input 
                type="text" 
                placeholder="Global search plates, slots, owners..." 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-[#00f5ff]/50 transition-colors placeholder:text-neutral-500"
              />
              {searchQuery && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-[#12182b] border border-white/10 rounded-xl p-2 shadow-2xl max-h-64 overflow-y-auto">
                  {vehicles.filter(v => v.plate.toLowerCase().includes(searchQuery.toLowerCase()) || v.owner?.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 ? (
                    <div className="p-3 text-center text-sm text-neutral-500">No active vehicles found</div>
                  ) : vehicles.filter(v => v.plate.toLowerCase().includes(searchQuery.toLowerCase()) || v.owner?.toLowerCase().includes(searchQuery.toLowerCase())).map(v => (
                    <div key={v.id} className="p-3 hover:bg-white/5 rounded-lg cursor-pointer transition-colors flex justify-between items-center">
                      <div>
                        <p className="font-bold text-[#00f5ff]">{v.plate} <span className="text-neutral-400 text-xs font-normal ml-2">{v.owner || 'Unknown'}</span></p>
                      </div>
                      <span className="text-xs font-mono bg-white/10 px-2 py-1 rounded">Slot: {slots.find(s => s.id === v.slot_id)?.code}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          
          <button onClick={toggleTheme} className="p-2.5 bg-white/5 hover:bg-white/10 rounded-xl transition-colors border border-white/5 text-neutral-400 hover:text-[#00f5ff]">
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
        </header>

        <main key={location.pathname} className="flex-1 overflow-y-auto p-4 md:p-6 scrollbar-hide relative page-transition">
          <div className="max-w-7xl mx-auto h-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

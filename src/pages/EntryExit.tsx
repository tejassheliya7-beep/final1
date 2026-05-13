import React, { useState, useEffect } from 'react';
import { useParking, type Vehicle } from '@/context/ParkingContext';
import { supabase } from '@/lib/supabase';
import { Plus, Search, LogOut, Image as ImageIcon, X } from 'lucide-react';
import VehicleForm from '@/components/parking/VehicleForm';

export default function EntryExit() {
  const { vehicles, slots, exitVehicle } = useParking();
  const [activeTab, setActiveTab] = useState<'active' | 'history' | 'all'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [history, setHistory] = useState<Vehicle[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    if (activeTab === 'history' || activeTab === 'all') {
      fetchHistory();
    }
  }, [activeTab]);

  const fetchHistory = async () => {
    setLoadingHistory(true);
    const { data } = await supabase.from('vehicles').select('*').not('exit_time', 'is', null).order('exit_time', { ascending: false });
    setHistory(data || []);
    setLoadingHistory(false);
  };

  const getFilteredData = () => {
    let sourceData: Vehicle[] = [];
    if (activeTab === 'active') sourceData = vehicles;
    else if (activeTab === 'history') sourceData = history;
    else sourceData = [...vehicles, ...history].sort((a, b) => b.entry_time - a.entry_time);

    return sourceData.filter(v => 
      v.plate.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (v.owner && v.owner.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (slots.find(s => s.id === v.slot_id)?.code.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Entry & Exit</h2>
          <p className="text-neutral-400">Manage vehicle movements and parking assignments</p>
        </div>
        <button 
          onClick={() => setShowForm(true)}
          className="bg-[#00f5ff] hover:bg-[#00d5ff] text-[#0a0f1e] font-bold px-5 py-2.5 rounded-lg flex items-center gap-2 shadow-[0_0_15px_rgba(0,245,255,0.4)] transition-all"
        >
          <Plus className="w-5 h-5" />
          New Entry
        </button>
      </div>

      <div className="glass-card flex flex-col md:flex-row justify-between items-center p-4 gap-4">
        <div className="flex space-x-2 bg-black/20 p-1.5 rounded-xl w-full md:w-auto overflow-x-auto border border-white/5">
          {['active', 'history', 'all'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`px-5 py-2 rounded-lg font-medium text-sm capitalize transition-colors whitespace-nowrap ${
                activeTab === tab ? 'bg-[#00f5ff]/20 text-[#00f5ff]' : 'text-neutral-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input 
            type="text" 
            placeholder="Search plate, owner, slot..." 
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-black/20 border border-white/10 rounded-lg pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#00f5ff]/50 transition-colors"
          />
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left whitespace-nowrap">
            <thead className="text-xs uppercase text-neutral-400 border-b border-white/10 bg-[#0a0f1e]/50">
              <tr>
                <th className="py-4 px-6 font-medium">Status</th>
                <th className="py-4 px-6 font-medium">Photo</th>
                <th className="py-4 px-6 font-medium">Plate</th>
                <th className="py-4 px-6 font-medium">Type</th>
                <th className="py-4 px-6 font-medium">Slot</th>
                <th className="py-4 px-6 font-medium">Owner</th>
                <th className="py-4 px-6 font-medium">Entry</th>
                <th className="py-4 px-6 font-medium">Exit/Fee</th>
                <th className="py-4 px-6 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {getFilteredData().length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-neutral-500">
                    No vehicles found matching your criteria
                  </td>
                </tr>
              ) : getFilteredData().map(v => {
                const slot = slots.find(s => s.id === v.slot_id);
                const isExit = !!v.exit_time;
                
                return (
                  <tr key={v.id} className="hover:bg-white/5 transition-colors group">
                    <td className="py-4 px-6">
                      <span className={`inline-flex items-center gap-1 text-[10px] uppercase font-bold px-2.5 py-1 rounded-full ${
                        isExit ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      }`}>
                        {isExit ? 'OUT' : 'IN'}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      {v.photo_url ? (
                        <a href={v.photo_url} target="_blank" rel="noreferrer" className="w-12 h-8 rounded block overflow-hidden border border-white/10 hover:opacity-80 transition-opacity">
                          <img src={v.photo_url} alt="Vehicle" className="w-full h-full object-cover" />
                        </a>
                      ) : (
                        <div className="w-12 h-8 rounded bg-white/5 flex items-center justify-center border border-white/10">
                          <ImageIcon className="w-4 h-4 text-neutral-600" />
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-6 font-mono text-white tracking-wider font-medium">{v.plate}</td>
                    <td className="py-4 px-6 capitalize text-neutral-300">{v.type}</td>
                    <td className="py-4 px-6 font-mono text-[#00f5ff] font-medium">{slot?.code || '?'}</td>
                    <td className="py-4 px-6 text-neutral-300">{v.owner || '-'}</td>
                    <td className="py-4 px-6 text-neutral-400">
                      {new Date(v.entry_time).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="py-4 px-6 text-neutral-400">
                      {isExit ? (
                        <div>
                          <div className="text-white font-medium">${v.amount}</div>
                          <div className="text-xs">{new Date(v.exit_time!).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</div>
                        </div>
                      ) : '-'}
                    </td>
                    <td className="py-4 px-6 text-right">
                      {!isExit && (
                        <button
                          onClick={() => exitVehicle(v.id)}
                          className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 px-4 py-1.5 rounded-lg flex items-center gap-1.5 ml-auto transition-colors text-sm font-medium"
                        >
                          <LogOut className="w-4 h-4" />
                          Exit
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          <div className="bg-[#12182b] border border-white/10 rounded-2xl w-full max-w-xl my-8 relative shadow-[0_0_50px_rgba(0,0,0,0.5)]">
            <button 
              onClick={() => setShowForm(false)}
              className="absolute right-6 top-6 text-neutral-400 hover:text-white transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
            <VehicleForm onSuccess={() => setShowForm(false)} onCancel={() => setShowForm(false)} />
          </div>
        </div>
      )}
    </div>
  );
}

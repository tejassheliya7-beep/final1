import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Save, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export default function Billing() {
  const [loading, setLoading] = useState(true);
  const [configs, setConfigs] = useState<any[]>([]);
  const [globalMode, setGlobalMode] = useState('college');
  const [savingMode, setSavingMode] = useState(false);
  
  const [feeHistory, setFeeHistory] = useState<any[]>([]);
  const [revenueToday, setRevenueToday] = useState(0);
  const [chartData, setChartData] = useState<any[]>([]);
  const [savingRow, setSavingRow] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    
    // Fetch configs
    const { data: configData } = await supabase.from('billing_config').select('*').order('vehicle_type');
    setConfigs(configData || []);
    if (configData && configData.length > 0) {
      setGlobalMode(configData[0].mode);
    }
    
    // Fetch history
    const { data: logData } = await supabase.from('activity_log').select('*').gt('fee', 0).order('exit_time', { ascending: false });
    setFeeHistory(logData || []);
    
    // Revenue today
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const todayRev = (logData || []).filter(l => l.exit_time >= startOfDay.getTime()).reduce((acc, curr) => acc + (curr.fee || 0), 0);
    setRevenueToday(todayRev);
    
    // Chart data (last 7 days)
    const last7Days = Array(7).fill(0).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      d.setHours(0, 0, 0, 0);
      return { date: d, timestamp: d.getTime(), label: d.toLocaleDateString([], { weekday: 'short' }), total: 0 };
    });
    
    (logData || []).forEach(log => {
      if (!log.exit_time) return;
      const logDay = new Date(log.exit_time).setHours(0, 0, 0, 0);
      const dayIndex = last7Days.findIndex(d => d.timestamp === logDay);
      if (dayIndex !== -1) {
        last7Days[dayIndex].total += log.fee;
      }
    });
    
    setChartData(last7Days);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const toggleMode = async () => {
    const newMode = globalMode === 'college' ? 'commercial' : 'college';
    setSavingMode(true);
    setGlobalMode(newMode);
    
    const promises = configs.map(c => 
      supabase.from('billing_config').update({ mode: newMode }).eq('id', c.id)
    );
    await Promise.all(promises);
    toast.success(`System set to ${newMode.toUpperCase()} mode`);
    setSavingMode(false);
  };

  const handleRateChange = (id: string, rate: string) => {
    setConfigs(configs.map(c => c.id === id ? { ...c, hourly_rate: parseFloat(rate) || 0 } : c));
  };

  const saveRate = async (config: any) => {
    setSavingRow(config.id);
    const { error } = await supabase.from('billing_config').update({ hourly_rate: config.hourly_rate }).eq('id', config.id);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success(`${config.vehicle_type} rate saved successfully`);
    }
    setSavingRow(null);
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Billing & Rates</h2>
          <p className="text-neutral-400">Configure pricing models and monitor revenue streams</p>
        </div>
        
        <div className="glass-card flex items-center p-1.5 rounded-xl border-white/5">
          <button 
            disabled={savingMode}
            onClick={() => globalMode !== 'college' && toggleMode()}
            className={`px-6 py-2.5 rounded-lg font-bold text-sm transition-all ${globalMode === 'college' ? 'bg-[#00f5ff] text-black shadow-[0_0_15px_rgba(0,245,255,0.3)]' : 'text-neutral-400 hover:text-white'}`}
          >
            College Mode (Free)
          </button>
          <button 
            disabled={savingMode}
            onClick={() => globalMode !== 'commercial' && toggleMode()}
            className={`px-6 py-2.5 rounded-lg font-bold text-sm transition-all ${globalMode === 'commercial' ? 'bg-amber-500 text-black shadow-[0_0_15px_rgba(245,158,11,0.3)]' : 'text-neutral-400 hover:text-white'}`}
          >
            Commercial Mode (Paid)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-6">
          <div className="glass-card p-6 border-white/5 relative overflow-hidden">
            <div className="absolute -right-10 -top-10 w-32 h-32 bg-emerald-500/10 blur-3xl rounded-full pointer-events-none" />
            <h3 className="font-bold text-white mb-4">Today's Revenue</h3>
            <div className="flex items-end gap-2">
              <span className="text-5xl font-bold text-emerald-400 tracking-tight">${revenueToday.toFixed(2)}</span>
              <span className="text-neutral-400 pb-1 font-medium">USD</span>
            </div>
            {globalMode === 'college' && (
              <div className="mt-4 bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-2">
                <span className="text-lg">⚠️</span> Fees are disabled in College Mode
              </div>
            )}
          </div>

          <div className="glass-card p-6 border-white/5">
            <h3 className="font-bold text-white mb-5">Rate Configuration</h3>
            <div className="space-y-4">
              {configs.map(config => (
                <div key={config.id} className="flex items-center gap-3">
                  <div className="w-16 font-medium capitalize text-neutral-300">{config.vehicle_type}</div>
                  <div className="flex-1 relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500 font-bold">$</span>
                    <input 
                      type="number" 
                      min="0"
                      value={config.hourly_rate}
                      onChange={e => handleRateChange(config.id, e.target.value)}
                      className="w-full bg-black/20 border border-white/10 rounded-lg pl-8 pr-4 py-2.5 text-white focus:outline-none focus:border-[#00f5ff]/50 font-mono transition-colors"
                    />
                  </div>
                  <span className="text-sm text-neutral-500 font-medium">/ hr</span>
                  <button 
                    onClick={() => saveRate(config)}
                    disabled={savingRow === config.id}
                    className="bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 p-2.5 rounded-lg text-white transition-colors"
                  >
                    {savingRow === config.id ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card p-6 h-[350px] border-white/5">
            <h3 className="font-bold text-white mb-6">7-Day Revenue Trend</h3>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                <XAxis dataKey="label" stroke="#ffffff50" tick={{ fill: '#ffffff50', fontSize: 12, fontWeight: 500 }} axisLine={false} tickLine={false} dy={10} />
                <YAxis stroke="#ffffff50" tick={{ fill: '#ffffff50', fontSize: 12, fontWeight: 500 }} tickFormatter={(val) => `$${val}`} axisLine={false} tickLine={false} />
                <Tooltip 
                  cursor={{ fill: '#ffffff05' }}
                  contentStyle={{ backgroundColor: '#12182b', border: '1px solid #ffffff10', borderRadius: '12px', color: '#fff', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)' }}
                  itemStyle={{ color: '#00f5ff', fontWeight: 'bold' }}
                />
                <Bar dataKey="total" fill="#00f5ff" radius={[6, 6, 0, 0]} name="Revenue" maxBarSize={50} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="glass-card overflow-hidden border-white/5">
            <div className="p-5 border-b border-white/10 bg-black/20">
              <h3 className="font-bold text-white">Recent Paid Transactions</h3>
            </div>
            <div className="overflow-x-auto max-h-[400px]">
              <table className="w-full text-sm text-left whitespace-nowrap">
                <thead className="text-xs uppercase text-neutral-400 border-b border-white/10 bg-[#0a0f1e]/90 sticky top-0 backdrop-blur-md">
                  <tr>
                    <th className="py-4 px-6 font-medium">Time</th>
                    <th className="py-4 px-6 font-medium">Plate</th>
                    <th className="py-4 px-6 font-medium">Type</th>
                    <th className="py-4 px-6 font-medium">Duration</th>
                    <th className="py-4 px-6 font-medium text-right">Fee Collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {loading ? (
                    <tr><td colSpan={5} className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-[#00f5ff]" /></td></tr>
                  ) : feeHistory.length === 0 ? (
                    <tr><td colSpan={5} className="py-12 text-center text-neutral-500">No commercial transactions recorded yet</td></tr>
                  ) : feeHistory.map(log => (
                    <tr key={log.id} className="hover:bg-white/5 transition-colors">
                      <td className="py-4 px-6 text-neutral-400">{new Date(log.exit_time).toLocaleString()}</td>
                      <td className="py-4 px-6 font-mono text-white tracking-wider">{log.plate}</td>
                      <td className="py-4 px-6 capitalize text-neutral-300">{log.vehicle_type}</td>
                      <td className="py-4 px-6 text-neutral-400">{log.duration_minutes} mins</td>
                      <td className="py-4 px-6 text-right font-bold text-emerald-400 text-base">${log.fee}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

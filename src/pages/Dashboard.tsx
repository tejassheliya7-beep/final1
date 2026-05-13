import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useParking, type Slot } from '@/context/ParkingContext';
import { supabase } from '@/lib/supabase';
import { getActiveConversions } from '@/services/slotConversion';
import { Car, AlertTriangle, DollarSign, ArrowRightLeft, ArrowUpRight, ArrowDownRight, LayoutGrid } from 'lucide-react';

export default function Dashboard() {
  const { slots, vehicles } = useParking();
  const [loading, setLoading] = useState(true);
  const [revenueToday, setRevenueToday] = useState(0);
  const [alertsCount, setAlertsCount] = useState(0);
  const [logs, setLogs] = useState<any[]>([]);
  const [conversions, setConversions] = useState<Slot[]>([]);

  const fetchData = async () => {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [
      { data: revData },
      { count: alertCount },
      { data: logsData },
      convData
    ] = await Promise.all([
      supabase.from('activity_log').select('fee').gte('logged_at', startOfDay.getTime()),
      supabase.from('alerts').select('*', { count: 'exact', head: true }).eq('resolved', false),
      supabase.from('activity_log').select('*').order('logged_at', { ascending: false }).limit(10),
      getActiveConversions()
    ]);

    setRevenueToday(revData?.reduce((acc, curr) => acc + (curr.fee || 0), 0) || 0);
    setAlertsCount(alertCount || 0);
    setConversions(convData || []);

    const recentOut = (logsData || []).map(l => ({
      ...l,
      isExit: true,
      timestamp: l.exit_time || l.logged_at
    }));

    // Generate recent INs from context vehicles
    const recentIn = [...vehicles].sort((a, b) => b.entry_time - a.entry_time).slice(0, 10).map(v => {
      const slot = slots.find(s => s.id === v.slot_id);
      return {
        id: v.id,
        plate: v.plate,
        vehicle_type: v.type,
        slot_code: slot?.code || '?',
        entry_time: v.entry_time,
        exit_time: null,
        duration_minutes: null,
        fee: null,
        isExit: false,
        timestamp: v.entry_time
      };
    });

    const merged = [...recentIn, ...recentOut].sort((a, b) => b.timestamp - a.timestamp).slice(0, 10);
    setLogs(merged);
  };

  useEffect(() => {
    fetchData().finally(() => setLoading(false));

    const interval = setInterval(() => {
      fetchData();
    }, 30000);

    return () => clearInterval(interval);
  }, [vehicles, slots]); // Re-run when vehicles/slots context updates

  const parkedCount = vehicles.length;
  const availableCount = slots.length - parkedCount;

  const navigate = useNavigate();

  const zones = [
    { id: 'A', name: 'Zone A', icon: '🚗', color: 'bg-blue-500' },
    { id: 'B', name: 'Zone B', icon: '🏍️', color: 'bg-green-500' },
    { id: 'C', name: 'Zone C', icon: '⚡', color: 'bg-yellow-500' },
    { id: 'D', name: 'Zone D', icon: '🚙', color: 'bg-purple-500' },
    { id: 'E', name: 'Zone E', icon: '🚌', color: 'bg-orange-500' },
  ];

  const zoneStats = zones.map(z => {
    const zSlots = slots.filter(s => s.original_zone === z.id);
    const total = zSlots.length || 20;
    const occupied = zSlots.filter(s => s.status === 'occupied').length;
    const converted = zSlots.filter(s => s.is_converted).length;
    return { ...z, total, occupied, converted, percentage: Math.round((occupied / total) * 100) };
  });

  return (
    <div className="space-y-6 pb-12">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Dashboard Overview</h2>
          <p className="text-neutral-400">Real-time metrics for ParkFlow V2</p>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Currently Parked" value={parkedCount.toString()} icon={<Car className="text-blue-400" />} loading={loading} />
        <StatCard title="Available Slots" value={availableCount.toString()} icon={<LayoutGrid className="text-emerald-400" />} loading={loading} />
        <StatCard title="Revenue Today" value={`$${revenueToday}`} icon={<DollarSign className="text-amber-400" />} loading={loading} />
        <StatCard title="Active Alerts" value={alertsCount.toString()} icon={<AlertTriangle className={alertsCount > 0 ? "text-rose-400" : "text-neutral-400"} />} loading={loading} />
      </div>

      {/* Occupancy */}
      <h3 className="text-lg font-semibold mt-8 mb-4">Zone Occupancy</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {zoneStats.map(z => (
          <div 
            key={z.id} 
            onClick={() => navigate(`/slots?zone=${z.id}`)}
            className="glass-card p-5 relative overflow-hidden flex flex-col justify-between min-h-[140px] cursor-pointer transition-all duration-300 hover:scale-[1.02] hover:bg-white/[0.07] active:scale-95 group"
          >
            <div className="flex justify-between items-start mb-4">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{z.icon}</span>
                <span className="font-semibold">{z.name}</span>
              </div>
              <span className="text-xl font-bold font-mono text-[#00f5ff]">{z.occupied}/{z.total}</span>
            </div>
            
            <div className="w-full">
              <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden mb-3">
                <div className={`h-full ${z.color} transition-all duration-500`} style={{ width: `${z.percentage}%` }} />
              </div>
              
              {z.converted > 0 && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-medium">
                  <ArrowRightLeft className="w-3 h-3" />
                  {z.converted} converted
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        {/* Active Conversions */}
        {conversions.length > 0 && (
          <div className="lg:col-span-1 glass-card p-5 flex flex-col h-full max-h-[400px]">
            <h3 className="font-semibold mb-4 flex items-center gap-2 shrink-0">
              <ArrowRightLeft className="w-5 h-5 text-[#00f5ff]" />
              Active Conversions
            </h3>
            <div className="flex-1 overflow-y-auto space-y-3 pr-2 scrollbar-hide">
              {conversions.map(c => (
                <div key={c.id} className="p-3 rounded-lg bg-white/5 border border-white/10 flex flex-col gap-1">
                  <span className="font-mono text-[#00f5ff] font-bold text-lg">{c.code}</span>
                  <span className="text-sm text-neutral-300">
                    → <span className="text-white font-medium capitalize">{c.converted_to}</span> (was {c.converted_from})
                  </span>
                  <span className="text-xs text-neutral-500 mt-1">Ratio: 1 to {c.conversion_ratio}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Activity */}
        <div className={`glass-card p-5 flex flex-col h-full max-h-[400px] ${conversions.length > 0 ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
          <h3 className="font-semibold mb-4 shrink-0">Recent Activity</h3>
          <div className="overflow-x-auto overflow-y-auto flex-1 scrollbar-hide">
            <table className="w-full text-sm text-left whitespace-nowrap">
              <thead className="text-xs uppercase text-neutral-400 border-b border-white/10 sticky top-0 bg-[#0a0f1e]/90 backdrop-blur-md z-10">
                <tr>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Plate</th>
                  <th className="py-3 px-4 font-medium">Type</th>
                  <th className="py-3 px-4 font-medium">Slot</th>
                  <th className="py-3 px-4 font-medium">Time</th>
                  <th className="py-3 px-4 font-medium">Duration</th>
                  <th className="py-3 px-4 font-medium text-right">Fee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {loading ? (
                  Array(5).fill(0).map((_, i) => (
                    <tr key={i}>
                      <td className="py-3 px-4"><div className="h-6 w-14 bg-white/5 animate-pulse rounded-full" /></td>
                      <td className="py-3 px-4"><div className="h-5 w-24 bg-white/5 animate-pulse rounded" /></td>
                      <td className="py-3 px-4"><div className="h-5 w-16 bg-white/5 animate-pulse rounded" /></td>
                      <td className="py-3 px-4"><div className="h-5 w-16 bg-white/5 animate-pulse rounded" /></td>
                      <td className="py-3 px-4"><div className="h-5 w-20 bg-white/5 animate-pulse rounded" /></td>
                      <td className="py-3 px-4"><div className="h-5 w-16 bg-white/5 animate-pulse rounded" /></td>
                      <td className="py-3 px-4"><div className="h-5 w-12 bg-white/5 animate-pulse rounded ml-auto" /></td>
                    </tr>
                  ))
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-neutral-500">No recent activity</td>
                  </tr>
                ) : logs.map(log => {
                  const timeDisplay = new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                  
                  return (
                    <tr key={log.id} className="hover:bg-white/5 transition-colors group">
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center gap-1 text-[10px] uppercase font-bold px-2 py-1 rounded-full ${
                          log.isExit ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        }`}>
                          {log.isExit ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                          {log.isExit ? 'OUT' : 'IN'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-white tracking-wider">{log.plate}</td>
                      <td className="py-3 px-4 capitalize text-neutral-300">{log.vehicle_type}</td>
                      <td className="py-3 px-4 font-mono text-[#00f5ff]">{log.slot_code}</td>
                      <td className="py-3 px-4 text-neutral-400">{timeDisplay}</td>
                      <td className="py-3 px-4 text-neutral-400">{log.duration_minutes ? `${log.duration_minutes}m` : '-'}</td>
                      <td className="py-3 px-4 text-right text-white font-medium">
                        {log.fee ? `$${log.fee}` : '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, loading }: { title: string, value: string, icon: React.ReactNode, loading: boolean }) {
  return (
    <div className="glass-card p-5 flex items-center justify-between">
      <div>
        <p className="text-sm font-medium text-neutral-400 mb-1">{title}</p>
        {loading ? (
          <div className="h-8 w-20 bg-white/10 animate-pulse rounded-md" />
        ) : (
          <h4 className="text-3xl font-bold text-white">{value}</h4>
        )}
      </div>
      <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
        {icon}
      </div>
    </div>
  );
}

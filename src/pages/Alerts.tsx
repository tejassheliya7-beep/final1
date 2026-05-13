import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { ShieldAlert, AlertTriangle, Info, RefreshCw, CheckCircle2, Clock, Trash2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export default function Alerts() {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unresolved' | 'resolved'>('unresolved');

  const fetchAlerts = async () => {
    setLoading(true);
    let query = supabase.from('alerts').select('*').order('created_at', { ascending: false });
    
    if (filter === 'unresolved') query = query.eq('resolved', false);
    if (filter === 'resolved') query = query.eq('resolved', true);

    const { data, error } = await query;
    if (error) toast.error(error.message);
    setAlerts(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchAlerts();
    
    const sub = supabase.channel('public:alerts')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'alerts' }, () => {
        fetchAlerts();
      })
      .subscribe();
      
    return () => { supabase.removeChannel(sub); };
  }, [filter]);

  const resolveAlert = async (id: string) => {
    const { error } = await supabase.from('alerts').update({ resolved: true }).eq('id', id);
    if (error) toast.error(error.message);
    else {
      toast.success('Alert marked as resolved');
      fetchAlerts();
    }
  };

  const clearResolved = async () => {
    if(!confirm("Clear all resolved alerts?")) return;
    const { error } = await supabase.from('alerts').delete().eq('resolved', true);
    if (error) toast.error(error.message);
    else {
      toast.success('Cleared all resolved alerts');
      fetchAlerts();
    }
  };

  const getIcon = (type: string) => {
    switch(type) {
      case 'Overstay': return <Clock className="w-5 h-5 text-rose-400" />;
      case 'Zone Full': return <AlertTriangle className="w-5 h-5 text-amber-400" />;
      case 'Low Availability': return <Info className="w-5 h-5 text-orange-400" />;
      case 'Conversion': return <RefreshCw className="w-5 h-5 text-[#00f5ff]" />;
      default: return <ShieldAlert className="w-5 h-5 text-white" />;
    }
  };

  const getTimeAgo = (timestamp: number) => {
    const mins = Math.floor((Date.now() - timestamp) / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">System Alerts</h2>
          <p className="text-neutral-400">Monitor automated warnings and facility anomalies</p>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="glass-card flex items-center p-1 rounded-xl">
            {(['all', 'unresolved', 'resolved'] as const).map(f => (
              <button 
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-all capitalize ${filter === f ? 'bg-white/10 text-white' : 'text-neutral-400 hover:text-white'}`}
              >
                {f}
              </button>
            ))}
          </div>
          
          <button 
            onClick={clearResolved}
            className="bg-white/5 hover:bg-rose-500/10 hover:text-rose-400 text-neutral-400 px-4 py-2.5 rounded-xl flex items-center gap-2 transition-colors border border-white/5 hover:border-rose-500/20 text-sm font-medium"
          >
            <Trash2 className="w-4 h-4" /> Clear Resolved
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {loading ? (
          <div className="py-20 text-center flex flex-col items-center">
            <Loader2 className="w-8 h-8 animate-spin text-[#00f5ff] mb-4" />
            <p className="text-neutral-400">Loading alerts...</p>
          </div>
        ) : alerts.length === 0 ? (
          <div className="glass-card py-20 text-center flex flex-col items-center border-white/5">
            <ShieldAlert className="w-12 h-12 text-neutral-600 mb-4" />
            <p className="text-neutral-400 text-lg">No alerts found</p>
            <p className="text-neutral-500 text-sm">Your facility is operating normally.</p>
          </div>
        ) : alerts.map(alert => (
          <div key={alert.id} className={`glass-card p-5 border-l-4 transition-all ${alert.resolved ? 'border-l-emerald-500/50 opacity-60' : 'border-l-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.1)]'} flex flex-col md:flex-row items-start md:items-center justify-between gap-4`}>
            <div className="flex items-start gap-4">
              <div className={`p-3 rounded-xl ${alert.resolved ? 'bg-emerald-500/10' : 'bg-black/40 border border-white/5'}`}>
                {alert.resolved ? <CheckCircle2 className="w-5 h-5 text-emerald-400" /> : getIcon(alert.type)}
              </div>
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h4 className={`font-bold ${alert.resolved ? 'text-neutral-300' : 'text-white'} flex items-center gap-2`}>
                    {alert.type}
                  </h4>
                  <span className="text-xs text-neutral-500 bg-black/40 px-2 py-0.5 rounded-full font-medium">
                    {getTimeAgo(alert.created_at)}
                  </span>
                </div>
                <p className="text-neutral-400 text-sm">{alert.message}</p>
                
                {(alert.plate || alert.slot_id) && (
                  <div className="flex items-center gap-3 mt-3">
                    {alert.plate && <span className="text-xs font-mono bg-white/5 text-[#00f5ff] px-2 py-1 rounded border border-white/10">{alert.plate}</span>}
                    {alert.slot_id && <span className="text-xs font-mono bg-white/5 text-amber-400 px-2 py-1 rounded border border-white/10">Slot Data Present</span>}
                  </div>
                )}
              </div>
            </div>
            
            {!alert.resolved && (
              <button 
                onClick={() => resolveAlert(alert.id)}
                className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 px-5 py-2.5 rounded-lg font-bold text-sm transition-colors border border-emerald-500/20 flex items-center gap-2 shrink-0 w-full md:w-auto justify-center"
              >
                <CheckCircle2 className="w-4 h-4" /> Resolve
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Download, Printer, Search, Loader2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, Legend } from 'recharts';

export default function Reports() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<'week' | 'month' | 'all'>('week');

  const [metrics, setMetrics] = useState({ total: 0, revenue: 0, avgDuration: 0, peakHour: '' });
  const [peakHoursData, setPeakHoursData] = useState<any[]>([]);
  const [pieData, setPieData] = useState<any[]>([]);

  useEffect(() => {
    fetchLogs();
  }, [dateFilter]);

  const fetchLogs = async () => {
    setLoading(true);
    let query = supabase.from('activity_log').select('*').order('logged_at', { ascending: false });
    
    if (dateFilter === 'week') {
      const weekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
      query = query.gte('logged_at', weekAgo);
    } else if (dateFilter === 'month') {
      const monthAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
      query = query.gte('logged_at', monthAgo);
    }
    
    const { data } = await query;
    const logData = data || [];
    setLogs(logData);

    // Compute Metrics
    const total = logData.length;
    const revenue = logData.reduce((acc, curr) => acc + (curr.fee || 0), 0);
    const validDurations = logData.filter(l => l.duration_minutes);
    const avgDuration = validDurations.length > 0 
      ? Math.round(validDurations.reduce((acc, curr) => acc + curr.duration_minutes, 0) / validDurations.length) 
      : 0;

    // Peak Hours Array
    const hours = Array(24).fill(0);
    logData.forEach(l => {
      const h = new Date(l.entry_time).getHours();
      hours[h]++;
    });
    
    let maxHourIdx = 0;
    let maxHourVal = 0;
    const peakChartData = hours.map((count, i) => {
      if (count > maxHourVal) {
        maxHourVal = count;
        maxHourIdx = i;
      }
      return { hour: `${i}:00`, entries: count };
    });

    const peakHour = `${maxHourIdx}:00 - ${maxHourIdx+1}:00`;
    setPeakHoursData(peakChartData);
    
    // Pie Chart Data
    const types: Record<string, number> = {};
    logData.forEach(l => {
      const t = l.vehicle_type || 'Unknown';
      types[t] = (types[t] || 0) + 1;
    });
    
    const COLORS = ['#00f5ff', '#10b981', '#f59e0b', '#8b5cf6'];
    const pieChartData = Object.keys(types).map((key, i) => ({
      name: key.toUpperCase(),
      value: types[key],
      color: COLORS[i % COLORS.length]
    }));
    
    setPieData(pieChartData);
    setMetrics({ total, revenue, avgDuration, peakHour });
    setLoading(false);
  };

  const handleCSV = () => {
    if (logs.length === 0) return;
    const headers = ['ID', 'Plate', 'Owner', 'Type', 'Slot', 'Entry', 'Exit', 'Duration(min)', 'Fee'];
    const csvRows = logs.map(l => [
      l.id, l.plate, l.owner || '', l.vehicle_type, l.slot_code,
      new Date(l.entry_time).toISOString(),
      l.exit_time ? new Date(l.exit_time).toISOString() : '',
      l.duration_minutes || '',
      l.fee || 0
    ].map(v => `"${v}"`).join(','));
    
    const csvContent = [headers.join(','), ...csvRows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `parkflow_report_${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handlePrint = () => {
    window.print();
  };

  const filtered = logs.filter(l => 
    l.plate?.toLowerCase().includes(searchQuery.toLowerCase()) || 
    l.slot_code?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6 pb-12 print:text-black">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 print:hidden">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Reports & Analytics</h2>
          <p className="text-neutral-400">Export and analyze historical facility data</p>
        </div>
        
        <div className="flex flex-wrap gap-3">
          <select 
            value={dateFilter}
            onChange={e => setDateFilter(e.target.value as any)}
            className="bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-[#00f5ff]/50 transition-colors"
          >
            <option value="week" className="bg-[#12182b]">This Week</option>
            <option value="month" className="bg-[#12182b]">This Month</option>
            <option value="all" className="bg-[#12182b]">All Time</option>
          </select>
          <button onClick={handlePrint} className="bg-white/10 hover:bg-white/20 px-5 py-2.5 rounded-lg flex items-center gap-2 transition-colors font-medium text-white border border-white/5">
            <Printer className="w-4 h-4" /> Print PDF
          </button>
          <button onClick={handleCSV} className="bg-[#00f5ff] text-[#0a0f1e] hover:bg-[#00d5ff] font-bold px-5 py-2.5 rounded-lg flex items-center gap-2 transition-colors shadow-[0_0_15px_rgba(0,245,255,0.3)]">
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 print:grid-cols-4 print:gap-2">
        <div className="glass-card p-6 print:border-black print:text-black print:shadow-none print:bg-white border-white/5">
          <p className="text-sm font-medium text-neutral-400 print:text-gray-600 mb-1">Total Vehicles</p>
          <h4 className="text-3xl font-bold text-white print:text-black">{loading ? '-' : metrics.total}</h4>
        </div>
        <div className="glass-card p-6 print:border-black print:text-black print:shadow-none print:bg-white border-white/5">
          <p className="text-sm font-medium text-neutral-400 print:text-gray-600 mb-1">Total Revenue</p>
          <h4 className="text-3xl font-bold text-emerald-400 print:text-green-700">{loading ? '-' : `$${metrics.revenue.toFixed(2)}`}</h4>
        </div>
        <div className="glass-card p-6 print:border-black print:text-black print:shadow-none print:bg-white border-white/5">
          <p className="text-sm font-medium text-neutral-400 print:text-gray-600 mb-1">Avg Duration</p>
          <h4 className="text-3xl font-bold text-[#00f5ff] print:text-blue-700">{loading ? '-' : `${metrics.avgDuration}m`}</h4>
        </div>
        <div className="glass-card p-6 print:border-black print:text-black print:shadow-none print:bg-white border-white/5">
          <p className="text-sm font-medium text-neutral-400 print:text-gray-600 mb-1">Peak Hour</p>
          <h4 className="text-3xl font-bold text-amber-400 print:text-orange-700">{loading ? '-' : metrics.peakHour}</h4>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 print:block print:space-y-6">
        <div className="lg:col-span-2 glass-card p-6 h-[350px] print:h-[300px] print:break-inside-avoid print:border-black print:shadow-none border-white/5">
          <h3 className="font-bold text-white print:text-black mb-6">Entries by Hour of Day</h3>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={peakHoursData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
              <XAxis dataKey="hour" stroke="#ffffff50" tick={{ fill: '#ffffff50', fontSize: 12 }} axisLine={false} tickLine={false} dy={10} />
              <YAxis stroke="#ffffff50" tick={{ fill: '#ffffff50', fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: '#ffffff05' }} contentStyle={{ backgroundColor: '#12182b', borderColor: '#ffffff10', borderRadius: '8px' }} />
              <Bar dataKey="entries" fill="#00f5ff" radius={[4, 4, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        
        <div className="lg:col-span-1 glass-card p-6 h-[350px] print:h-[300px] print:break-inside-avoid print:border-black print:shadow-none border-white/5">
          <h3 className="font-bold text-white print:text-black mb-2">Vehicle Breakdown</h3>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={70} outerRadius={90} paddingAngle={5}>
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} stroke="transparent" />
                ))}
              </Pie>
              <Tooltip contentStyle={{ backgroundColor: '#12182b', borderColor: '#ffffff10', borderRadius: '8px' }} itemStyle={{ color: '#fff' }} />
              <Legend verticalAlign="bottom" height={36} iconType="circle" />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="glass-card overflow-hidden print:border-black print:shadow-none border-white/5 print:mt-8">
        <div className="p-5 border-b border-white/10 bg-black/20 flex flex-col md:flex-row justify-between items-center gap-4 print:hidden">
          <h3 className="font-bold text-white">Full Activity Log</h3>
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            <input 
              type="text" 
              placeholder="Search plate or slot code..." 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-black/20 border border-white/10 rounded-lg pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#00f5ff]/50 transition-colors"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left whitespace-nowrap print:text-black">
            <thead className="text-xs uppercase text-neutral-400 border-b border-white/10 bg-[#0a0f1e]/50 print:bg-gray-100 print:text-black">
              <tr>
                <th className="py-4 px-6 font-medium">Date</th>
                <th className="py-4 px-6 font-medium">Plate</th>
                <th className="py-4 px-6 font-medium">Type</th>
                <th className="py-4 px-6 font-medium">Slot</th>
                <th className="py-4 px-6 font-medium">Entry</th>
                <th className="py-4 px-6 font-medium">Exit</th>
                <th className="py-4 px-6 font-medium">Duration</th>
                <th className="py-4 px-6 font-medium text-right">Fee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 print:divide-gray-300">
              {loading ? (
                <tr><td colSpan={8} className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-[#00f5ff]" /></td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="py-12 text-center text-neutral-500">No logs match your filter criteria</td></tr>
              ) : filtered.map(log => (
                <tr key={log.id} className="hover:bg-white/5 transition-colors print:hover:bg-transparent">
                  <td className="py-4 px-6 text-neutral-400 print:text-gray-700">{new Date(log.logged_at).toLocaleDateString()}</td>
                  <td className="py-4 px-6 font-mono font-medium text-white print:text-black tracking-wider">{log.plate}</td>
                  <td className="py-4 px-6 capitalize text-neutral-300 print:text-gray-800">{log.vehicle_type}</td>
                  <td className="py-4 px-6 font-mono font-medium text-[#00f5ff] print:text-blue-700">{log.slot_code}</td>
                  <td className="py-4 px-6 text-neutral-400 print:text-gray-700">{new Date(log.entry_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                  <td className="py-4 px-6 text-neutral-400 print:text-gray-700">{log.exit_time ? new Date(log.exit_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}</td>
                  <td className="py-4 px-6 text-neutral-400 print:text-gray-700">{log.duration_minutes ? `${log.duration_minutes}m` : '-'}</td>
                  <td className="py-4 px-6 text-right font-bold text-emerald-400 print:text-green-700">${log.fee || 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

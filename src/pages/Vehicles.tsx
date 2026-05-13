import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Plus, Search, Trash2, X, Loader2, ShieldCheck, Ban } from 'lucide-react';
import { toast } from 'sonner';

export default function Vehicles() {
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    plate: '',
    owner_name: '',
    vehicle_type: 'car',
    id_dept: '',
    status: 'Active'
  });

  const fetchVehicles = async () => {
    setLoading(true);
    const { data } = await supabase.from('registered_vehicles').select('*').order('registered_at', { ascending: false });
    setVehicles(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchVehicles();
  }, []);

  const handleDelete = async (id: string) => {
    if(!confirm("Are you sure you want to delete this registered vehicle?")) return;
    const { error } = await supabase.from('registered_vehicles').delete().eq('id', id);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Vehicle deleted successfully");
      fetchVehicles();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await supabase.from('registered_vehicles').insert({
      id: crypto.randomUUID(),
      plate: formData.plate.toUpperCase(),
      owner_name: formData.owner_name,
      vehicle_type: formData.vehicle_type,
      id_dept: formData.id_dept,
      status: formData.status,
      registered_at: Date.now()
    });
    setSubmitting(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Vehicle registered successfully");
    setShowForm(false);
    setFormData({ plate: '', owner_name: '', vehicle_type: 'car', id_dept: '', status: 'Active' });
    fetchVehicles();
  };

  const filtered = vehicles.filter(v => 
    v.plate.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (v.owner_name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) || 
    (v.id_dept?.toLowerCase() || '').includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Registered Vehicles</h2>
          <p className="text-neutral-400">Manage permanent staff, faculty, or resident vehicles</p>
        </div>
        <button 
          onClick={() => setShowForm(true)}
          className="bg-[#00f5ff] hover:bg-[#00d5ff] text-[#0a0f1e] font-bold px-5 py-2.5 rounded-lg flex items-center gap-2 shadow-[0_0_15px_rgba(0,245,255,0.4)] transition-all"
        >
          <Plus className="w-5 h-5" />
          Register Vehicle
        </button>
      </div>

      <div className="glass-card p-4 border-white/5">
        <div className="relative w-full md:w-96 mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input 
            type="text" 
            placeholder="Search by plate, owner, or department..." 
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-black/20 border border-white/10 rounded-lg pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#00f5ff]/50 transition-colors"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left whitespace-nowrap">
            <thead className="text-xs uppercase text-neutral-400 border-b border-white/10 bg-[#0a0f1e]/50">
              <tr>
                <th className="py-4 px-6 font-medium">Status</th>
                <th className="py-4 px-6 font-medium">Plate</th>
                <th className="py-4 px-6 font-medium">Owner</th>
                <th className="py-4 px-6 font-medium">Type</th>
                <th className="py-4 px-6 font-medium">ID / Dept</th>
                <th className="py-4 px-6 font-medium">Registered Date</th>
                <th className="py-4 px-6 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr><td colSpan={7} className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-[#00f5ff]" /></td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="py-12 text-center text-neutral-500">No registered vehicles found</td></tr>
              ) : filtered.map(v => (
                <tr key={v.id} className="hover:bg-white/5 transition-colors">
                  <td className="py-4 px-6">
                    <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                      v.status === 'Active' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    }`}>
                      {v.status === 'Active' ? <ShieldCheck className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                      {v.status}
                    </span>
                  </td>
                  <td className="py-4 px-6 font-mono font-bold text-[#00f5ff] text-base">{v.plate}</td>
                  <td className="py-4 px-6 text-white font-medium">{v.owner_name}</td>
                  <td className="py-4 px-6 capitalize text-neutral-300">{v.vehicle_type}</td>
                  <td className="py-4 px-6 text-neutral-300">{v.id_dept || '-'}</td>
                  <td className="py-4 px-6 text-neutral-400">
                    {new Date(v.registered_at).toLocaleDateString()}
                  </td>
                  <td className="py-4 px-6 text-right">
                    <button
                      onClick={() => handleDelete(v.id)}
                      className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 p-2 rounded-lg transition-colors inline-block border border-transparent hover:border-rose-500/20"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#12182b] border border-white/10 rounded-2xl w-full max-w-md relative shadow-[0_0_50px_rgba(0,0,0,0.5)] overflow-hidden">
            <div className="p-5 border-b border-white/10 flex justify-between items-center bg-black/20">
              <h3 className="font-bold text-lg text-white">Register Vehicle</h3>
              <button onClick={() => setShowForm(false)} className="text-neutral-400 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Plate Number</label>
                <input required value={formData.plate} onChange={e => setFormData({...formData, plate: e.target.value.toUpperCase()})} className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-white font-mono uppercase focus:border-[#00f5ff]/50 outline-none transition-colors" placeholder="ABC 1234" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Owner Name</label>
                <input required value={formData.owner_name} onChange={e => setFormData({...formData, owner_name: e.target.value})} className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:border-[#00f5ff]/50 outline-none transition-colors" placeholder="John Doe" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">ID / Department</label>
                <input value={formData.id_dept} onChange={e => setFormData({...formData, id_dept: e.target.value})} className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:border-[#00f5ff]/50 outline-none transition-colors" placeholder="Faculty - CS" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Type</label>
                  <select value={formData.vehicle_type} onChange={e => setFormData({...formData, vehicle_type: e.target.value})} className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-white capitalize focus:border-[#00f5ff]/50 outline-none transition-colors">
                    <option value="car" className="bg-[#12182b]">Car</option>
                    <option value="suv" className="bg-[#12182b]">SUV</option>
                    <option value="ev" className="bg-[#12182b]">EV</option>
                    <option value="bike" className="bg-[#12182b]">Bike</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Status</label>
                  <select value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})} className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:border-[#00f5ff]/50 outline-none transition-colors">
                    <option value="Active" className="bg-[#12182b]">Active</option>
                    <option value="Blocked" className="bg-[#12182b]">Blocked</option>
                  </select>
                </div>
              </div>
              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setShowForm(false)} className="px-5 py-2.5 rounded-lg text-neutral-400 font-medium hover:text-white hover:bg-white/5 transition-colors">Cancel</button>
                <button type="submit" disabled={submitting} className="bg-[#00f5ff] text-[#0a0f1e] px-6 py-2.5 rounded-lg font-bold hover:bg-[#00d5ff] transition-colors flex items-center gap-2">
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Vehicle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

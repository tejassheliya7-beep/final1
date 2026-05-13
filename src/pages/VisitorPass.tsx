import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useParking } from '@/context/ParkingContext';
import { Printer, Ticket, CheckCircle2, Loader2, Ban } from 'lucide-react';
import { toast } from 'sonner';
import { QRCodeSVG } from 'qrcode.react';

export default function VisitorPass() {
  const { slots } = useParking();
  const [passes, setPasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [formData, setFormData] = useState({ plate: '', owner_name: '', vehicle_type: 'car', duration: '1' });
  const [customDuration, setCustomDuration] = useState('');
  const [generatedPass, setGeneratedPass] = useState<any | null>(null);
  const [submitting, setSubmitting] = useState(false);
  
  const passRef = useRef<HTMLDivElement>(null);

  const fetchPasses = async () => {
    setLoading(true);
    const { data } = await supabase.from('visitor_passes').select('*').eq('status', 'active').order('issued_at', { ascending: false });
    setPasses(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchPasses(); }, []);

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (printWindow && passRef.current) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Visitor Pass - ${generatedPass?.plate}</title>
            <style>
              body { font-family: monospace; display: flex; justify-content: center; padding-top: 50px; margin: 0; background: #fff; color: #000; }
              .card { border: 3px dashed #000; padding: 30px; width: 350px; text-align: center; border-radius: 10px; }
              .title { font-size: 20px; font-weight: bold; text-transform: uppercase; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 20px; }
              .plate { font-size: 32px; font-weight: bold; margin: 15px 0; background: #eee; padding: 10px; border: 1px solid #000; border-radius: 5px; letter-spacing: 2px; }
              .slot { font-size: 24px; font-weight: bold; }
              .detail { font-size: 14px; margin: 8px 0; text-align: left; }
              .qr-container { margin-top: 25px; padding-top: 20px; border-top: 2px dashed #ccc; display: flex; justify-content: center; }
            </style>
          </head>
          <body>
            <div class="card">
              <div class="title">ParkFlow Visitor Pass</div>
              <div class="detail"><strong>Pass ID:</strong> ${generatedPass?.id}</div>
              <div class="detail"><strong>Visitor:</strong> ${generatedPass?.owner_name}</div>
              <div class="plate">${generatedPass?.plate}</div>
              <div class="slot">SLOT: ${generatedPass?.slot_code || 'Unassigned'}</div>
              <div class="detail" style="margin-top:20px;"><strong>Issued:</strong> ${new Date(generatedPass?.issued_at).toLocaleString()}</div>
              <div class="detail"><strong>Valid Until:</strong> ${new Date(generatedPass?.expires_at).toLocaleString()}</div>
              <div class="qr-container">
                ${passRef.current.querySelector('svg')?.outerHTML || ''}
              </div>
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 500);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    
    const availableSlot = slots.find(s => s.type === formData.vehicle_type && s.status === 'available');
    
    const hours = formData.duration === 'custom' ? parseFloat(customDuration || '1') : parseFloat(formData.duration);
    const now = Date.now();
    const expires = now + (hours * 3600000);
    const passId = crypto.randomUUID().split('-')[0].toUpperCase();
    
    const passData = {
      id: passId,
      plate: formData.plate.toUpperCase(),
      owner_name: formData.owner_name,
      vehicle_type: formData.vehicle_type,
      slot_id: availableSlot ? availableSlot.id : null,
      issued_at: now,
      expires_at: expires,
      status: 'active'
    };

    const { error } = await supabase.from('visitor_passes').insert(passData);
    setSubmitting(false);

    if (error) {
      toast.error(error.message);
      return;
    }
    
    toast.success("Visitor pass generated successfully");
    setGeneratedPass({ ...passData, slot_code: availableSlot ? availableSlot.code : 'N/A' });
    setFormData({ plate: '', owner_name: '', vehicle_type: 'car', duration: '1' });
    setCustomDuration('');
    fetchPasses();
  };

  const handleRevoke = async (id: string) => {
    if(!confirm("Are you sure you want to revoke this visitor pass?")) return;
    await supabase.from('visitor_passes').update({ status: 'revoked' }).eq('id', id);
    toast.success("Pass revoked successfully");
    fetchPasses();
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Visitor Passes</h2>
          <p className="text-neutral-400">Issue temporary access passes for guests</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-6">
          <div className="glass-card p-6 border-white/5">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Ticket className="w-5 h-5 text-[#00f5ff]" />
              Issue New Pass
            </h3>
            <form onSubmit={handleGenerate} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Visitor Plate</label>
                <input required value={formData.plate} onChange={e => setFormData({...formData, plate: e.target.value.toUpperCase()})} className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-white font-mono uppercase focus:border-[#00f5ff]/50 outline-none transition-colors" placeholder="VIS 1234" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Visitor Name</label>
                <input required value={formData.owner_name} onChange={e => setFormData({...formData, owner_name: e.target.value})} className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:border-[#00f5ff]/50 outline-none transition-colors" placeholder="Jane Smith" />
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
                  <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Duration</label>
                  <select value={formData.duration} onChange={e => setFormData({...formData, duration: e.target.value})} className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:border-[#00f5ff]/50 outline-none transition-colors">
                    <option value="1" className="bg-[#12182b]">1 Hour</option>
                    <option value="2" className="bg-[#12182b]">2 Hours</option>
                    <option value="4" className="bg-[#12182b]">4 Hours</option>
                    <option value="8" className="bg-[#12182b]">8 Hours</option>
                    <option value="custom" className="bg-[#12182b]">Custom</option>
                  </select>
                </div>
              </div>
              
              {formData.duration === 'custom' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Custom Hours</label>
                  <input type="number" min="0.5" step="0.5" required value={customDuration} onChange={e => setCustomDuration(e.target.value)} className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:border-[#00f5ff]/50 outline-none transition-colors" placeholder="24" />
                </div>
              )}

              <button type="submit" disabled={submitting} className="w-full mt-4 bg-[#00f5ff] text-[#0a0f1e] px-6 py-3 rounded-lg font-bold hover:bg-[#00d5ff] transition-colors flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(0,245,255,0.2)]">
                {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                Generate Pass
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          {generatedPass && (
            <div className="glass-card p-6 border-emerald-500/20 bg-emerald-500/5 relative overflow-hidden flex flex-col md:flex-row gap-6 items-center md:items-start justify-between">
              <div className="absolute -right-10 -top-10 w-40 h-40 bg-emerald-500/10 blur-3xl rounded-full pointer-events-none"></div>
              
              <div className="flex-1 space-y-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/20 text-emerald-400 rounded-full text-[10px] font-bold uppercase tracking-wider border border-emerald-500/30 mb-3">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Pass Activated
                  </div>
                  <h3 className="text-2xl font-bold text-white tracking-tight">Pass <span className="text-[#00f5ff]">#{generatedPass.id}</span></h3>
                  <p className="text-neutral-400 text-sm mt-1">Issued to {generatedPass.owner_name}</p>
                </div>
                
                <div className="grid grid-cols-2 gap-4 bg-black/20 p-4 rounded-xl border border-white/5">
                  <div>
                    <p className="text-xs text-neutral-500 uppercase font-semibold">Plate</p>
                    <p className="font-mono font-bold text-white text-lg">{generatedPass.plate}</p>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500 uppercase font-semibold">Assigned Slot</p>
                    <p className="font-mono font-bold text-[#00f5ff] text-lg">{generatedPass.slot_code}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-neutral-500 uppercase font-semibold">Valid Until</p>
                    <p className="text-white font-medium">{new Date(generatedPass.expires_at).toLocaleString()}</p>
                  </div>
                </div>

                <button onClick={handlePrint} className="bg-white/10 hover:bg-white/20 text-white border border-white/10 px-6 py-2.5 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 w-full md:w-auto">
                  <Printer className="w-4 h-4" /> Print Thermal Pass
                </button>
              </div>

              <div className="bg-white p-4 rounded-xl shrink-0 border border-white/20" ref={passRef}>
                <QRCodeSVG value={JSON.stringify({ id: generatedPass.id, plate: generatedPass.plate, type: 'visitor_pass' })} size={140} level="H" />
              </div>
            </div>
          )}

          <div className="glass-card overflow-hidden border-white/5">
            <div className="p-4 border-b border-white/10 bg-black/20">
              <h3 className="font-bold text-white">Active Visitor Passes</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left whitespace-nowrap">
                <thead className="text-xs uppercase text-neutral-400 border-b border-white/10 bg-[#0a0f1e]/50">
                  <tr>
                    <th className="py-4 px-6 font-medium">Pass ID</th>
                    <th className="py-4 px-6 font-medium">Plate</th>
                    <th className="py-4 px-6 font-medium">Name</th>
                    <th className="py-4 px-6 font-medium">Expires</th>
                    <th className="py-4 px-6 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {loading ? (
                    <tr><td colSpan={5} className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-[#00f5ff]" /></td></tr>
                  ) : passes.length === 0 ? (
                    <tr><td colSpan={5} className="py-12 text-center text-neutral-500">No active visitor passes</td></tr>
                  ) : passes.map(p => {
                    const isExpired = Date.now() > p.expires_at;
                    return (
                      <tr key={p.id} className={`hover:bg-white/5 transition-colors ${isExpired ? 'opacity-50' : ''}`}>
                        <td className="py-4 px-6 font-mono font-bold text-[#00f5ff]">#{p.id}</td>
                        <td className="py-4 px-6 font-mono text-white text-base">{p.plate}</td>
                        <td className="py-4 px-6 text-white font-medium">{p.owner_name}</td>
                        <td className="py-4 px-6 text-neutral-400">
                          {new Date(p.expires_at).toLocaleString()}
                          {isExpired && <span className="ml-3 text-rose-400 text-[10px] uppercase font-bold px-2 py-0.5 bg-rose-500/10 rounded-full border border-rose-500/20">Expired</span>}
                        </td>
                        <td className="py-4 px-6 text-right">
                          <button
                            onClick={() => handleRevoke(p.id)}
                            className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 px-3 py-1.5 rounded-lg flex items-center gap-1.5 ml-auto transition-colors text-xs font-bold uppercase"
                          >
                            <Ban className="w-3.5 h-3.5" /> Revoke
                          </button>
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
    </div>
  );
}

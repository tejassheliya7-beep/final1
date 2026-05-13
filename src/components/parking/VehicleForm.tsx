import React, { useState, useRef, useEffect } from 'react';
import { useParking } from '@/context/ParkingContext';
import { supabase } from '@/lib/supabase';
import { Camera, Upload, X, Loader2, Image as ImageIcon, Scan, CheckCircle2, XCircle } from 'lucide-react';
import { toast } from 'sonner';

export default function VehicleForm({ 
  onSuccess, 
  onCancel,
  initialSlotId = '',
  initialType = 'car'
}: { 
  onSuccess: () => void, 
  onCancel: () => void,
  initialSlotId?: string,
  initialType?: string
}) {
  const { slots, addVehicle } = useParking();
  
  const [scanMode, setScanMode] = useState<'none' | 'options' | 'camera'>('none');
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState<'none' | 'success' | 'error'>('none');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    plate: '',
    type: initialType,
    owner: '',
    phone: '',
    slot_id: initialSlotId || 'auto'
  });
  
  const [billingMode, setBillingMode] = useState('college');
  const [hourlyRate, setHourlyRate] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchBilling = async () => {
      const { data } = await supabase.from('billing_config').select('*').eq('vehicle_type', formData.type).single();
      if (data) {
        setBillingMode(data.mode);
        setHourlyRate(data.hourly_rate);
      }
    };
    fetchBilling();
  }, [formData.type]);

  useEffect(() => {
    return () => {
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, [stream]);

  const startCamera = async () => {
    setScanMode('camera');
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      toast.error('Could not access camera');
      setScanMode('options');
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
        const b64 = canvas.toDataURL('image/jpeg', 0.8);
        setPhotoBase64(b64);
        stopCamera();
        setScanMode('none');
        analyzeImage(b64);
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const b64 = reader.result as string;
        setPhotoBase64(b64);
        setScanMode('none');
        analyzeImage(b64);
      };
      reader.readAsDataURL(file);
    }
  };

  const analyzeImage = async (base64Image: string) => {
    setAiLoading(true);
    setAiStatus('none');
    
    const base64Data = base64Image.split(',')[1];
    
    try {
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: "You are a vehicle plate recognition AI. Analyze the image and respond ONLY in this JSON format with no markdown: { \"plate\": \"string\", \"type\": \"car\"|\"suv\"|\"ev\"|\"bike\", \"owner\": \"\", \"phone\": \"\" }" },
              { inline_data: { mime_type: "image/jpeg", data: base64Data } }
            ]
          }]
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`API error: ${response.status} - ${errText}`);
      }

      const data = await response.json();
      const content = data.candidates[0].content.parts[0].text;
      
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("Invalid response format");
      
      const parsed = JSON.parse(jsonMatch[0]);
      const matchedType = ['car', 'suv', 'ev', 'bike', 'bus'].find(t => t === parsed.type?.toLowerCase()) || 'car';
      
      const availableSlot = slots.find(s => s.type === matchedType && s.status === 'available');
      
      setFormData({
        plate: parsed.plate || '',
        type: matchedType,
        owner: parsed.owner || '',
        phone: parsed.phone || '',
        slot_id: availableSlot ? availableSlot.id : ''
      });
      
      setAiStatus('success');
    } catch (err: any) {
      console.error('AI Scan Error:', err);
      toast.error(`Scan failed: ${err.message}`);
      setAiStatus('error');
    } finally {
      setAiLoading(false);
    }
  };

  const uploadToSupabase = async (base64Str: string) => {
    try {
      const base64Data = base64Str.split(',')[1];
      const byteCharacters = atob(base64Data);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: 'image/jpeg' });
      
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.jpg`;
      const { data, error } = await supabase.storage.from('vehicle-photos').upload(fileName, blob);
      
      if (error) throw error;
      
      const { data: { publicUrl } } = supabase.storage.from('vehicle-photos').getPublicUrl(fileName);
      return publicUrl;
    } catch (err) {
      console.error('Upload Error:', err);
      return null;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // We allow submission without slot_id if context auto-handles conversion
    // Context addVehicle handles conversion if slot_id is empty
    setIsSubmitting(true);
    let photo_url = null;
    if (photoBase64) {
      photo_url = await uploadToSupabase(photoBase64);
    }
    
    try {
      await addVehicle({
        ...formData,
        photo_url,
        plate: formData.plate.toUpperCase()
      });
      onSuccess();
    } catch (err) {
      // Error toasted in context
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredSlots = slots.filter(s => s.type === formData.type && (s.status === 'available' || s.id === formData.slot_id));
  const isNativeFull = slots.filter(s => s.type === formData.type && s.status === 'available').length === 0;

  useEffect(() => {
    if (isNativeFull && formData.slot_id === 'auto') {
      setFormData(prev => ({ ...prev, slot_id: 'dynamic' }));
    } else if (!isNativeFull && formData.slot_id === 'dynamic') {
      setFormData(prev => ({ ...prev, slot_id: 'auto' }));
    }
  }, [isNativeFull, formData.slot_id]);

  return (
    <div className="flex flex-col h-full max-h-[90vh]">
      <div className="p-6 border-b border-white/10 shrink-0">
        <h2 className="text-xl font-bold text-white">New Entry</h2>
        <p className="text-sm text-neutral-400">Register a new vehicle into the facility</p>
      </div>

      <div className="p-6 overflow-y-auto flex-1 space-y-6">
        {/* Scan Section */}
        <div className="space-y-4 bg-white/5 rounded-xl p-4 border border-white/10">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-[#00f5ff] flex items-center gap-2">
              <Scan className="w-5 h-5" /> AI Scanner
            </h3>
            {scanMode === 'none' && !photoBase64 && !aiLoading && (
              <button 
                type="button"
                onClick={() => setScanMode('options')}
                className="bg-[#00f5ff]/10 text-[#00f5ff] hover:bg-[#00f5ff]/20 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
              >
                📷 Scan Vehicle
              </button>
            )}
          </div>

          {scanMode === 'options' && (
            <div className="flex gap-3 mt-2">
              <button 
                type="button"
                onClick={startCamera}
                className="flex-1 bg-white/10 hover:bg-white/20 py-3 rounded-lg flex flex-col items-center gap-2 transition-colors border border-white/10 text-sm font-medium"
              >
                <Camera className="w-5 h-5" /> 📸 Take Photo
              </button>
              <button 
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 bg-white/10 hover:bg-white/20 py-3 rounded-lg flex flex-col items-center gap-2 transition-colors border border-white/10 text-sm font-medium"
              >
                <Upload className="w-5 h-5" /> 🖼️ Upload Photo
              </button>
              <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileUpload} />
            </div>
          )}

          {scanMode === 'camera' && (
            <div className="relative rounded-lg overflow-hidden bg-black aspect-video mt-2 border border-white/10">
              <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
              <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-4">
                <button type="button" onClick={stopCamera} className="bg-neutral-800/80 p-3 rounded-full text-white backdrop-blur hover:bg-neutral-700/80 transition-colors">
                  <X className="w-6 h-6" />
                </button>
                <button type="button" onClick={capturePhoto} className="bg-[#00f5ff] p-3 rounded-full text-black shadow-[0_0_15px_rgba(0,245,255,0.5)] hover:scale-105 transition-transform">
                  <Camera className="w-6 h-6" />
                </button>
              </div>
            </div>
          )}

          {aiLoading && (
            <div className="flex items-center gap-3 text-[#00f5ff] bg-[#00f5ff]/10 p-3 rounded-lg border border-[#00f5ff]/20 mt-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm font-medium">🔍 AI scanning vehicle...</span>
            </div>
          )}

          {aiStatus === 'success' && !aiLoading && (
            <div className="flex items-start gap-3 bg-emerald-500/10 p-3 rounded-lg border border-emerald-500/20 mt-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-emerald-400">✅ AI filled the form — review and confirm</p>
                {photoBase64 && (
                  <img src={photoBase64} alt="Captured" className="w-24 h-16 object-cover rounded mt-2 border border-emerald-500/30" />
                )}
              </div>
            </div>
          )}

          {aiStatus === 'error' && !aiLoading && (
            <div className="flex items-center gap-3 bg-rose-500/10 p-3 rounded-lg border border-rose-500/20 mt-2">
              <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
              <p className="text-sm font-medium text-rose-400">❌ Could not read vehicle — fill manually</p>
            </div>
          )}
        </div>

        {/* Form Fields */}
        <form id="vehicle-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Plate Number</label>
              <input 
                required
                value={formData.plate}
                onChange={e => setFormData({...formData, plate: e.target.value.toUpperCase()})}
                className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-white font-mono uppercase focus:border-[#00f5ff]/50 outline-none transition-colors"
                placeholder="ABC 1234"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Vehicle Type</label>
              <select 
                value={formData.type}
                onChange={e => {
                  setFormData({...formData, type: e.target.value, slot_id: 'auto'});
                }}
                className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-white capitalize focus:border-[#00f5ff]/50 outline-none transition-colors"
              >
                <option value="car" className="bg-[#12182b]">Car</option>
                <option value="suv" className="bg-[#12182b]">SUV</option>
                <option value="ev" className="bg-[#12182b]">EV</option>
                <option value="bike" className="bg-[#12182b]">Bike</option>
                <option value="bus" className="bg-[#12182b]">Bus</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Owner (Optional)</label>
              <input 
                value={formData.owner}
                onChange={e => setFormData({...formData, owner: e.target.value})}
                className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:border-[#00f5ff]/50 outline-none transition-colors"
                placeholder="John Doe"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Phone (Optional)</label>
              <input 
                value={formData.phone}
                onChange={e => setFormData({...formData, phone: e.target.value})}
                className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-white focus:border-[#00f5ff]/50 outline-none transition-colors"
                placeholder="+1 234 567 890"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Assign Slot</label>
            <select 
              value={formData.slot_id}
              onChange={e => setFormData({...formData, slot_id: e.target.value})}
              className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-[#00f5ff] font-mono font-bold focus:border-[#00f5ff]/50 outline-none transition-colors"
            >
              <option value="auto" disabled={isNativeFull} className="bg-[#12182b] text-emerald-400 font-sans font-bold disabled:text-neutral-600 disabled:font-normal">
                ✅ Auto Assign (Native Slot) {isNativeFull ? '(Zone Full)' : ''}
              </option>
              <option value="dynamic" disabled={!isNativeFull} className="bg-[#12182b] text-purple-400 font-sans font-bold disabled:text-neutral-600 disabled:font-normal">
                🔄 Dynamic Parking (Merge/Break) {!isNativeFull ? '(Not needed)' : ''}
              </option>
              {filteredSlots.filter((s, index, self) => self.findIndex(t => t.code === s.code) === index).map(s => (
                <option key={s.id} value={s.id} className="bg-[#12182b] text-white font-mono">
                  {s.code} {s.is_converted ? `(Converted)` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Entry Time</label>
            <input 
              readOnly
              value={new Date().toLocaleTimeString()}
              className="w-full bg-black/40 border border-white/5 rounded-lg px-4 py-2.5 text-neutral-500 cursor-not-allowed"
            />
          </div>

          {billingMode === 'commercial' && (
            <div className="bg-[#00f5ff]/5 border border-[#00f5ff]/20 rounded-lg p-3 flex justify-between items-center">
              <span className="text-sm text-[#00f5ff]">Commercial Rate preview</span>
              <span className="font-bold text-white">${hourlyRate}/hr</span>
            </div>
          )}
        </form>
      </div>

      <div className="p-6 border-t border-white/10 bg-black/20 shrink-0 flex gap-3 justify-end">
        <button 
          type="button" 
          onClick={onCancel}
          className="px-6 py-2.5 rounded-lg font-medium text-neutral-300 hover:text-white hover:bg-white/5 transition-colors"
        >
          Cancel
        </button>
        <button 
          form="vehicle-form"
          type="submit" 
          disabled={isSubmitting}
          className="bg-[#00f5ff] hover:bg-[#00d5ff] text-[#0a0f1e] px-6 py-2.5 rounded-lg font-bold shadow-[0_0_15px_rgba(0,245,255,0.3)] transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
          Confirm Entry
        </button>
      </div>
    </div>
  );
}

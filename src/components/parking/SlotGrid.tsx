import React, { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useParking, type Slot, type Vehicle } from '@/context/ParkingContext';
import { SlotCard } from './SlotCard';
import VehicleForm from './VehicleForm';
import { X, Clock, User, Phone, LogOut, Image as ImageIcon } from 'lucide-react';

export function SlotGrid() {
  const { slots, vehicles, exitVehicle } = useParking();
  const [searchParams] = useSearchParams();
  const filterZone = searchParams.get('zone');

  const [selectedVehicle, setSelectedVehicle] = useState<{slot: Slot, vehicle: Vehicle} | null>(null);
  const [showFormForSlot, setShowFormForSlot] = useState<Slot | null>(null);

  const zones = [
    { id: 'A', name: 'Zone A', typeName: 'Cars', icon: '🚗' },
    { id: 'B', name: 'Zone B', typeName: 'Bikes', icon: '🏍️' },
    { id: 'C', name: 'Zone C', typeName: 'EVs', icon: '⚡' },
    { id: 'D', name: 'Zone D', typeName: 'SUVs', icon: '🚙' },
    { id: 'E', name: 'Zone E', typeName: 'Buses', icon: '🚌' }
  ];

  const displayedZones = filterZone 
    ? zones.filter(z => z.id.toUpperCase() === filterZone.toUpperCase()) 
    : zones;

  const handleExit = async () => {
    if (selectedVehicle?.vehicle) {
      await exitVehicle(selectedVehicle.vehicle.id);
      setSelectedVehicle(null);
    }
  };

  const getDuration = (entryTime: number) => {
    const diffMs = Date.now() - entryTime;
    const diffMins = Math.floor(diffMs / 60000);
    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  };

  return (
    <div className="space-y-12">
      {filterZone && (
        <div className="flex justify-between items-center border-b border-white/5 pb-4 mb-4">
          <div className="text-neutral-400">Showing filtered view for {displayedZones[0]?.name || filterZone}</div>
          <Link to="/slots" className="text-xs font-semibold bg-white/5 px-3 py-1.5 rounded-md border border-white/10 hover:bg-white/10 transition-colors">
            View All Zones
          </Link>
        </div>
      )}

      {displayedZones.map(zone => {
        // Find slots belonging to this zone physically (using original_zone)
        const zoneSlots = slots.filter(s => s.original_zone === zone.id);
        if (zoneSlots.length === 0) return null;
        
        const available = zoneSlots.filter(s => s.status === 'available').length;
        const total = zoneSlots.length;

        return (
          <div key={zone.id} className="space-y-4">
            <div className="flex items-center gap-3 border-b border-white/10 pb-3">
              <h3 className="text-xl font-semibold text-white">
                {zone.name} — <span className="text-neutral-300">{zone.icon} {zone.typeName}</span>
              </h3>
              <span className="text-sm font-mono bg-[#00f5ff]/10 px-3 py-1 rounded-full text-[#00f5ff] border border-[#00f5ff]/20">
                {available}/{total} available
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {zoneSlots.sort((a, b) => a.code.localeCompare(b.code)).map(slot => {
                const vehicle = vehicles.find(v => v.slot_id === slot.id);
                return (
                  <SlotCard 
                    key={slot.id} 
                    slot={slot} 
                    vehicle={vehicle} 
                    onClick={(s, v) => {
                      if (v) {
                        setShowFormForSlot(null);
                        setSelectedVehicle(selectedVehicle?.slot.id === s.id ? null : { slot: s, vehicle: v });
                      } else {
                        setSelectedVehicle(null);
                        setShowFormForSlot(showFormForSlot?.id === s.id ? null : s);
                      }
                    }} 
                  />
                );
              })}
            </div>

            {/* Inline popup for occupied slot in this zone */}
            {selectedVehicle?.slot.original_zone === zone.id && (
              <div className="bg-[#12182b] border border-[#00f5ff]/30 rounded-2xl w-full max-w-3xl mx-auto relative shadow-[0_0_50px_rgba(0,245,255,0.1)] mt-6 overflow-hidden animate-in fade-in slide-in-from-top-4">
                <div className="p-5 border-b border-white/10 bg-black/20 flex justify-between items-center">
                  <div>
                    <h3 className="font-bold text-lg text-white">Slot {selectedVehicle.slot.code}</h3>
                    <span className="text-xs text-[#00f5ff] uppercase tracking-wider font-semibold">Occupied by {selectedVehicle.vehicle.type}</span>
                  </div>
                  <button onClick={() => setSelectedVehicle(null)} className="text-neutral-400 hover:text-white transition-colors">
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className="p-6 space-y-6">
                  <div className="flex gap-4">
                    {selectedVehicle.vehicle.photo_url ? (
                      <img src={selectedVehicle.vehicle.photo_url} alt="Vehicle" className="w-24 h-24 object-cover rounded-xl border border-white/10 shadow-lg" />
                    ) : (
                      <div className="w-24 h-24 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shadow-inner">
                        <ImageIcon className="w-8 h-8 text-neutral-600" />
                      </div>
                    )}
                    
                    <div className="flex flex-col justify-center space-y-2">
                      <div className="bg-[#00f5ff]/10 border border-[#00f5ff]/30 text-[#00f5ff] font-mono text-xl font-bold px-3 py-1.5 rounded-lg inline-block w-fit shadow-[inset_0_0_10px_rgba(0,245,255,0.1)]">
                        {selectedVehicle.vehicle.plate}
                      </div>
                      <div className="flex items-center text-sm text-neutral-400 gap-1.5">
                        <Clock className="w-4 h-4" />
                        {getDuration(selectedVehicle.vehicle.entry_time)} so far
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 bg-white/5 p-4 rounded-xl border border-white/5">
                    <div className="flex items-center gap-3">
                      <User className="w-4 h-4 text-neutral-400" />
                      <span className="text-sm text-white">{selectedVehicle.vehicle.owner || 'No owner recorded'}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Phone className="w-4 h-4 text-neutral-400" />
                      <span className="text-sm text-white">{selectedVehicle.vehicle.phone || 'No phone recorded'}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Clock className="w-4 h-4 text-neutral-400" />
                      <span className="text-sm text-white">Entry: {new Date(selectedVehicle.vehicle.entry_time).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                <div className="p-5 border-t border-white/10 bg-black/20">
                  <button 
                    onClick={handleExit}
                    className="w-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 px-4 py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(244,63,94,0.15)]"
                  >
                    <LogOut className="w-5 h-5" />
                    Exit Vehicle
                  </button>
                </div>
              </div>
            )}

            {/* Inline form for available slot in this zone */}
            {showFormForSlot?.original_zone === zone.id && (
              <div className="bg-[#12182b] border border-[#00f5ff]/30 rounded-2xl w-full max-w-3xl mx-auto relative shadow-[0_0_50px_rgba(0,245,255,0.1)] mt-6 overflow-hidden animate-in fade-in slide-in-from-top-4">
                <button 
                  onClick={() => setShowFormForSlot(null)}
                  className="absolute right-6 top-6 text-neutral-400 hover:text-white transition-colors z-10"
                >
                  <X className="w-6 h-6" />
                </button>
                <VehicleForm 
                  onSuccess={() => setShowFormForSlot(null)} 
                  onCancel={() => setShowFormForSlot(null)} 
                  initialSlotId={showFormForSlot.id}
                  initialType={showFormForSlot.type}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

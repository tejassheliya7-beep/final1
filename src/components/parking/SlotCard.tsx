import React from 'react';
import type { Slot, Vehicle } from '@/context/ParkingContext';
import { Zap, ArrowRightLeft, Clock } from 'lucide-react';

interface Props {
  slot: Slot;
  vehicle?: Vehicle;
  onClick: (slot: Slot, vehicle?: Vehicle) => void;
}

export function SlotCard({ slot, vehicle, onClick }: Props) {
  const isOccupied = slot.status === 'occupied';
  const isConverted = slot.is_converted;

  let bgClass = 'bg-emerald-500/10 border-emerald-500/20';
  let textClass = 'text-emerald-400';
  
  if (isOccupied) {
    bgClass = 'bg-rose-500/10 border-rose-500/20';
    textClass = 'text-rose-400';
  } else if (isConverted) {
    bgClass = 'bg-amber-500/10 border-amber-500/20';
    textClass = 'text-amber-400';
  }

  const getTypeIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'car': return '🚗';
      case 'bike': return '🏍️';
      case 'ev': return '⚡';
      case 'suv': return '🚙';
      default: return '🚗';
    }
  };

  return (
    <button 
      onClick={() => onClick(slot, vehicle)}
      className={`relative w-full p-4 rounded-xl border flex flex-col justify-between aspect-square transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer shadow-lg ${bgClass}`}
    >
      <div className="flex justify-between items-start w-full">
        <span className={`font-mono font-bold text-lg ${textClass}`}>{slot.code}</span>
        <div className="flex items-center gap-2">
          {isConverted && (
            <div className="group relative">
              <div className="bg-amber-500/20 p-1 rounded-full border border-amber-500/30">
                <ArrowRightLeft className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <div className="absolute -top-8 right-0 bg-black/90 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10 border border-white/10 shadow-xl">
                Originally {slot.converted_from}
              </div>
            </div>
          )}
          <span className="text-2xl drop-shadow-md">{getTypeIcon(slot.type)}</span>
        </div>
      </div>

      <div className="flex flex-col items-start w-full mt-2">
        {isOccupied && vehicle ? (
          <>
            <span className="font-mono font-bold text-white text-lg tracking-wider mb-1">{vehicle.plate}</span>
            <div className={`flex items-center text-xs ${textClass} opacity-80`}>
              <Clock className="w-3 h-3 mr-1" />
              {new Date(vehicle.entry_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
            {slot.type === 'ev' && (
              <div className="mt-3 bg-emerald-500/20 text-emerald-400 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full flex items-center gap-1 border border-emerald-500/30">
                <Zap className="w-3 h-3 fill-emerald-400" /> Charging
              </div>
            )}
          </>
        ) : (
          <span className={`text-sm font-bold mt-auto uppercase tracking-wider ${textClass}`}>
            Available
          </span>
        )}
      </div>
    </button>
  );
}

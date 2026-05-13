import React from 'react';
import { useParking } from '@/context/ParkingContext';

export default function ParkingMap() {
  const { slots } = useParking();

  // Define grid structure: 4 rows, 5 columns
  const rows = 4;
  const cols = 5;

  const renderGrid = (zoneId: string, zoneName: string, icon: string) => {
    const zoneSlots = slots.filter(s => s.original_zone === zoneId).sort((a, b) => a.code.localeCompare(b.code));
    
    // Create a 2D array representing the 4x5 grid
    const grid: any[][] = [];
    for (let r = 0; r < rows; r++) {
      grid[r] = [];
      for (let c = 0; c < cols; c++) {
        const index = (r * cols) + c;
        grid[r][c] = zoneSlots[index];
      }
    }

    return (
      <div key={zoneId} className="bg-white/5 border border-white/10 rounded-2xl p-6 relative overflow-hidden">
        <h3 className="text-xl font-bold text-white flex items-center gap-2 mb-6">
          <span className="text-2xl">{icon}</span> {zoneName}
        </h3>
        <div className="grid grid-rows-4 gap-4">
          {grid.map((row, rIdx) => (
            <div key={rIdx} className="grid grid-cols-5 gap-4">
              {row.map((slot, cIdx) => (
                <div 
                  key={cIdx} 
                  className={`
                    flex items-center justify-center h-16 rounded-lg font-mono font-bold border
                    ${slot?.status === 'available' ? 'bg-[#00f5ff]/10 border-[#00f5ff]/30 text-[#00f5ff]' : 'bg-rose-500/10 border-rose-500/30 text-rose-500'}
                  `}
                >
                  {slot ? slot.code : 'N/A'}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-white">Physical Parking Map</h1>
        <p className="text-neutral-400">
          This map defines the absolute physical layout of the parking grid. Multi-slot dynamic vehicles (like Buses) will use this layout to find adjacent slots horizontally or vertically.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {renderGrid('A', 'Zone A (Cars)', '🚗')}
        {renderGrid('B', 'Zone B (Bikes)', '🏍️')}
        {renderGrid('C', 'Zone C (EVs)', '⚡')}
        {renderGrid('D', 'Zone D (SUVs)', '🚙')}
        {renderGrid('E', 'Zone E (Buses)', '🚌')}
      </div>
    </div>
  );
}

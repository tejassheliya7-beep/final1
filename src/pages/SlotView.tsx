import React from 'react';
import { SlotGrid } from '@/components/parking/SlotGrid';

export default function SlotView() {
  return (
    <div className="space-y-6 pb-12">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Slot View</h2>
          <p className="text-neutral-400">Visual grid of all parking zones and availability</p>
        </div>
      </div>

      <div className="glass-card p-6 border-white/5 shadow-2xl">
        <SlotGrid />
      </div>
    </div>
  );
}

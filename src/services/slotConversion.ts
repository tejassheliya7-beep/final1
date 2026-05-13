import { supabase } from '@/lib/supabase';
import type { Slot } from '@/context/ParkingContext';

const nativeZones: Record<string, string> = {
  car: 'A',
  bike: 'B',
  ev: 'C',
  suv: 'D',
  bus: 'E'
};

const conversionRules: Record<string, { from: string; ratio: number }[]> = {
  // 1 BUS = 3 CARS = 3 EV = 3 SUV = 6 BIKES
  bus: [
    { from: 'car', ratio: 3 },
    { from: 'ev', ratio: 3 },
    { from: 'suv', ratio: 3 },
    { from: 'bike', ratio: 6 }
  ],
  suv: [
    { from: 'car', ratio: 1 },
    { from: 'ev', ratio: 1 },
    { from: 'bike', ratio: 2 }
  ],
  ev: [
    { from: 'car', ratio: 1 },
    { from: 'suv', ratio: 1 },
    { from: 'bike', ratio: 2 }
  ],
  car: [
    { from: 'ev', ratio: 1 },
    { from: 'suv', ratio: 1 },
    { from: 'bike', ratio: 2 }
  ],
  bike: [
    { from: 'car', ratio: 1 }, // takes 1 full slot (wastes half)
    { from: 'ev', ratio: 1 },
    { from: 'suv', ratio: 1 }
  ]
};

function findAdjacentGroup(slots: Slot[], count: number): Slot[] | null {
  if (count <= 1) return slots.length > 0 ? [slots[0]] : null;

  const slotMap = new Map<number, Slot>();
  slots.forEach(s => {
    const numMatch = s.code.match(/-(\d+)$/);
    if (numMatch) {
      const idx = parseInt(numMatch[1], 10) - 1;
      slotMap.set(idx, s);
    }
  });

  const cols = 5;
  const rows = 4;

  // Horizontal check
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols - count; c++) {
      const group: Slot[] = [];
      for (let i = 0; i < count; i++) {
        const idx = r * cols + c + i;
        if (slotMap.has(idx)) {
          group.push(slotMap.get(idx)!);
        } else {
          break;
        }
      }
      if (group.length === count) return group;
    }
  }

  // Vertical check
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r <= rows - count; r++) {
      const group: Slot[] = [];
      for (let i = 0; i < count; i++) {
        const idx = (r + i) * cols + c;
        if (slotMap.has(idx)) {
          group.push(slotMap.get(idx)!);
        } else {
          break;
        }
      }
      if (group.length === count) return group;
    }
  }

  return null;
}

export async function checkAndConvert(vehicleType: string): Promise<string | null> {
  // 1. Check if the zone for this vehicle type is 100% full
  const { data: availableSameType, error: countError } = await supabase
    .from('slots')
    .select('id')
    .eq('type', vehicleType)
    .eq('status', 'available');

  if (countError) {
    console.error('Error checking available slots:', countError);
    return null;
  }

  // If not full, no conversion needed
  if (availableSameType && availableSameType.length > 0) {
    return null;
  }

  // 2. Find empty slots in compatible zones using ratio rules
  const rules = conversionRules[vehicleType];
  if (!rules) return null;

  for (const rule of rules) {
    const { data: availableCandidates, error: candidateError } = await supabase
      .from('slots')
      .select('*')
      .eq('type', rule.from)
      .eq('status', 'available');

    if (candidateError) {
      console.error('Error fetching conversion candidates:', candidateError);
      continue;
    }

    const candidates = rule.ratio > 1 
      ? findAdjacentGroup(availableCandidates || [], rule.ratio)
      : (availableCandidates || []).slice(0, 1);

    if (candidates && candidates.length === rule.ratio) {
      const primarySlot = candidates[0];
      const secondarySlots = candidates.slice(1);

      // 3. Update primary slot
      const { error: updateError } = await supabase
        .from('slots')
        .update({
          is_converted: true,
          converted_to: vehicleType,
          converted_from: rule.from,
          conversion_ratio: rule.ratio,
          type: vehicleType
        })
        .eq('id', primarySlot.id);

      if (updateError) {
        console.error('Error updating slot conversion:', updateError);
        return null;
      }

      // Update secondary slots to link them and mark occupied
      if (secondarySlots.length > 0) {
        const secondaryIds = secondarySlots.map(s => s.id);
        await supabase.from('slots').update({
          is_converted: true,
          converted_to: `linked:${primarySlot.id}`,
          converted_from: rule.from,
          status: 'occupied',
          type: vehicleType
        }).in('id', secondaryIds);
      }

      // 4. Insert an alert
      const zoneX = nativeZones[vehicleType] || 'Unknown';
      const zoneY = nativeZones[rule.from] || primarySlot.zone;
      const alertMsg = `Zone ${zoneX} full \u2014 ${rule.ratio} slot(s) converted from Zone ${zoneY} to fit ${vehicleType}`;
      
      await supabase.from('alerts').insert([{
        id: crypto.randomUUID(),
        type: 'conversion',
        message: alertMsg,
        plate: null,
        slot_code: primarySlot.code,
        created_at: Date.now(),
        resolved: false
      }]);

      return primarySlot.id;
    }
  }

  return null;
}

export async function revertConvertedSlot(slotId: string): Promise<void> {
  const { data: slot, error: fetchError } = await supabase
    .from('slots')
    .select('*')
    .eq('id', slotId)
    .single();

  if (fetchError || !slot) return;

  if (slot.is_converted) {
    const originalType = slot.converted_from || 'car';

    // Free primary slot
    const { error: updateError } = await supabase
      .from('slots')
      .update({
        is_converted: false,
        converted_to: null,
        converted_from: null,
        type: originalType,
        conversion_ratio: 1,
        status: 'available'
      })
      .eq('id', slotId);

    if (updateError) {
      console.error('Error reverting slot:', updateError);
      return;
    }

    // Free linked secondary slots
    if (slot.conversion_ratio > 1) {
       await supabase.from('slots').update({
         is_converted: false,
         converted_to: null,
         converted_from: null,
         type: originalType,
         conversion_ratio: 1,
         status: 'available'
       }).eq('converted_to', `linked:${slotId}`);
    }

    await supabase.from('alerts').insert([{
      id: crypto.randomUUID(),
      type: 'reversion',
      message: `Converted slot(s) reverted to original type ${originalType}`,
      plate: null,
      slot_code: slot.code,
      created_at: Date.now(),
      resolved: false
    }]);
  }
}

export async function getActiveConversions(): Promise<Slot[]> {
  const { data, error } = await supabase
    .from('slots')
    .select('*')
    .eq('is_converted', true);

  if (error) {
    console.error('Error fetching active conversions:', error);
    return [];
  }
  return data || [];
}

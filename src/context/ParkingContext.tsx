import React, { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { checkAndConvert, revertConvertedSlot } from '@/services/slotConversion';

export type Slot = {
  id: string;
  code: string;
  zone: string;
  type: string;
  status: string;
  is_converted: boolean;
  converted_from: string | null;
  converted_to: string | null;
  conversion_ratio: number;
  original_zone: string | null;
};

export type Vehicle = {
  id: string;
  plate: string;
  type: string;
  owner: string | null;
  phone: string | null;
  slot_id: string;
  entry_time: number;
  exit_time: number | null;
  amount: number | null;
  photo_url: string | null;
};

type ParkingContextType = {
  slots: Slot[];
  vehicles: Vehicle[];
  loading: boolean;
  fetchSlots: () => Promise<void>;
  fetchVehicles: () => Promise<void>;
  addVehicle: (data: Partial<Vehicle>) => Promise<void>;
  exitVehicle: (id: string) => Promise<void>;
  registerVehicle: (data: any) => Promise<void>;
  fetchRegistered: () => Promise<any[]>;
  fetchLogs: () => Promise<any[]>;
  fetchStats: () => Promise<any>;
};

const ParkingContext = createContext<ParkingContextType | undefined>(undefined);

export const useParking = () => {
  const context = useContext(ParkingContext);
  if (!context) throw new Error('useParking must be used within ParkingProvider');
  return context;
};

export const ParkingProvider = ({ children }: { children: ReactNode }) => {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);

  const slotsRef = React.useRef(slots);
  const vehiclesRef = React.useRef(vehicles);

  useEffect(() => {
    slotsRef.current = slots;
    vehiclesRef.current = vehicles;
  }, [slots, vehicles]);

  const seedSlots = async () => {
    try {
      const newSlots = [];
      const zones = [
        { zone: 'A', type: 'car' },
        { zone: 'B', type: 'bike' },
        { zone: 'C', type: 'ev' },
        { zone: 'D', type: 'suv' },
        { zone: 'E', type: 'bus' },
      ];

      for (const z of zones) {
        for (let i = 1; i <= 20; i++) {
          const code = `${z.zone}-${i.toString().padStart(2, '0')}`;
          newSlots.push({
            id: crypto.randomUUID(),
            code,
            zone: z.zone,
            type: z.type,
            status: 'available',
            is_converted: false,
            conversion_ratio: 1,
            original_zone: z.zone
          });
        }
      }

      const { error } = await supabase.from('slots').insert(newSlots);
      if (error) throw error;
      toast.success('Slots seeded automatically');
      
      // Fetch the newly inserted slots
      const { data: fetchResult, error: fetchError } = await supabase.from('slots').select('*').order('code');
      if (fetchError) throw fetchError;
      setSlots(fetchResult || []);
    } catch (error: any) {
      toast.error(error.message || 'Failed to seed slots');
    }
  };

  const fetchSlots = async () => {
    try {
      const { data, error } = await supabase.from('slots').select('*').order('code');
      if (error) throw error;
      
      if (!data || data.length === 0) {
        await seedSlots();
      } else {
        const uniqueSlots = data.filter((s, index, self) => self.findIndex(t => t.code === s.code) === index);
        
        if (uniqueSlots.length < 100) {
          const existingCodes = new Set(uniqueSlots.map(s => s.code));
          const newSlots = [];
          const zones = [
            { zone: 'A', type: 'car' },
            { zone: 'B', type: 'bike' },
            { zone: 'C', type: 'ev' },
            { zone: 'D', type: 'suv' },
            { zone: 'E', type: 'bus' },
          ];
          for (const z of zones) {
            for (let i = 1; i <= 20; i++) {
              const code = `${z.zone}-${i.toString().padStart(2, '0')}`;
              if (!existingCodes.has(code)) {
                newSlots.push({
                  id: crypto.randomUUID(),
                  code,
                  zone: z.zone,
                  type: z.type,
                  status: 'available',
                  is_converted: false,
                  conversion_ratio: 1,
                  original_zone: z.zone
                });
              }
            }
          }
          if (newSlots.length > 0) {
            await supabase.from('slots').insert(newSlots);
            const { data: newData } = await supabase.from('slots').select('*').order('code');
            if (newData) {
               setSlots(newData.filter((s, index, self) => self.findIndex(t => t.code === s.code) === index));
               return;
            }
          }
        }
        
        setSlots(uniqueSlots);
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to fetch slots');
    }
  };

  const fetchVehicles = async () => {
    try {
      const { data, error } = await supabase.from('vehicles').select('*').is('exit_time', null);
      if (error) throw error;
      setVehicles(data || []);
    } catch (error: any) {
      toast.error(error.message || 'Failed to fetch vehicles');
    }
  };

  useEffect(() => {
    const initData = async () => {
      if (!supabaseConfigured) {
        setLoading(false);
        return;
      }
      setLoading(true);
      await Promise.all([fetchSlots(), fetchVehicles()]);
      
      // Ensure bus billing config exists
      try {
         const { data: busConfig } = await supabase.from('billing_config').select('*').eq('vehicle_type', 'bus').single();
         if (!busConfig) {
            await supabase.from('billing_config').insert([{ vehicle_type: 'bus', hourly_rate: 50, mode: 'college' }]);
         }
      } catch (e) {
         // Ignore
      }
      
      setLoading(false);
    };

    initData();

    const slotSubscription = supabase
      .channel('public:slots')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'slots' }, () => {
        fetchSlots();
      })
      .subscribe();

    const vehicleSubscription = supabase
      .channel('public:vehicles')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vehicles' }, () => {
        fetchVehicles();
      })
      .subscribe();

    // Automated 5-min alert checker
    const alertInterval = setInterval(async () => {
      try {
        const { data: existingAlerts } = await supabase.from('alerts').select('*').eq('resolved', false);
        const unresolvedMessages = new Set((existingAlerts || []).map(a => a.message));

        const currentSlots = slotsRef.current;
        const currentVehicles = vehiclesRef.current;

        // 1. Low availability
        const zones = ['A', 'B', 'C', 'D', 'E'];
        for (const z of zones) {
          const zoneSlots = currentSlots.filter(s => s.original_zone === z);
          if (zoneSlots.length > 0) {
            const available = zoneSlots.filter(s => s.status === 'available').length;
            const ratio = available / zoneSlots.length;
            if (ratio < 0.20) {
              const msg = `Zone ${z} availability dropped below 20% (${available} slots left)`;
              if (!unresolvedMessages.has(msg)) {
                await supabase.from('alerts').insert([{
                  id: crypto.randomUUID(), type: 'Low Availability', message: msg, created_at: Date.now()
                }]);
              }
            }
          }
        }

        // 2. Overstay (24h)
        const now = Date.now();
        currentVehicles.forEach(async v => {
          const duration = now - v.entry_time;
          if (duration > 24 * 60 * 60 * 1000) {
            const msg = `Vehicle ${v.plate} has been parked for over 24 hours`;
            if (!unresolvedMessages.has(msg)) {
              await supabase.from('alerts').insert([{
                id: crypto.randomUUID(), type: 'Overstay', message: msg, plate: v.plate, slot_id: v.slot_id, created_at: Date.now()
              }]);
            }
          }
        });
      } catch (err) {
        console.error("Alert generation failed", err);
      }
    }, 5 * 60 * 1000);

    return () => {
      supabase.removeChannel(slotSubscription);
      supabase.removeChannel(vehicleSubscription);
      clearInterval(alertInterval);
    };
  }, []);

  const addVehicle = async (data: Partial<Vehicle>) => {
    try {
      let targetSlotId = data.slot_id;

      if (targetSlotId === 'auto' || !targetSlotId) {
        const availableNativeList = slots.filter(s => s.type === data.type && s.status === 'available');
        if (availableNativeList.length > 0) {
          // Smart Picker: Pick from the end of the zone to prevent breaking contiguous blocks
          const sorted = availableNativeList.sort((a, b) => b.code.localeCompare(a.code));
          targetSlotId = sorted[0].id;
        } else {
          throw new Error(`Zone full. No available native slots for ${data.type}. Please select Dynamic Parking.`);
        }
      } else if (targetSlotId === 'dynamic') {
        const convertedSlotId = await checkAndConvert(data.type as string);
        if (convertedSlotId) {
          targetSlotId = convertedSlotId;
        } else {
          throw new Error(`Dynamic Parking failed. Not enough connected slots available to convert for a ${data.type}.`);
        }
      }

      const { data: slot, error: slotFetchError } = await supabase
        .from('slots')
        .select('*')
        .eq('id', targetSlotId)
        .single();
        
      if (slotFetchError || !slot) throw new Error('Slot not found');
      
      if (slot.type !== data.type) {
        throw new Error(`Invalid slot type. Cannot park ${data.type} in a ${slot.type} slot (Zone ${slot.zone}).`);
      }

      if (slot.status !== 'available') {
        throw new Error(`Slot ${slot.code} is not available.`);
      }

      const id = crypto.randomUUID();
      const entry_time = Date.now();

      const { error } = await supabase.from('vehicles').insert([{
        id,
        ...data,
        slot_id: targetSlotId,
        entry_time
      }]);
      if (error) throw error;

      const { error: slotError } = await supabase.from('slots')
        .update({ status: 'occupied' })
        .eq('id', targetSlotId);
      if (slotError) throw slotError;

      await fetchSlots();
      await fetchVehicles();

      toast.success('Vehicle parked successfully');
    } catch (error: any) {
      toast.error(error.message || 'Failed to add vehicle');
      throw error;
    }
  };

  const exitVehicle = async (id: string) => {
    try {
      const vehicle = vehicles.find(v => v.id === id);
      if (!vehicle) throw new Error('Vehicle not found');

      const { data: configData, error: configError } = await supabase
        .from('billing_config')
        .select('*')
        .eq('vehicle_type', vehicle.type)
        .single();
        
      if (configError && configError.code !== 'PGRST116') {
        throw configError;
      }

      const hourly_rate = configData?.hourly_rate || 0;
      const exit_time = Date.now();
      const duration_ms = exit_time - vehicle.entry_time;
      const duration_minutes = Math.max(1, Math.ceil(duration_ms / (1000 * 60)));
      const hours = Math.ceil(duration_minutes / 60);
      const fee = hours * hourly_rate;

      const { error: updateError } = await supabase.from('vehicles')
        .update({ exit_time, amount: fee })
        .eq('id', id);
      if (updateError) throw updateError;

      const { error: slotError } = await supabase.from('slots')
        .update({ status: 'available' })
        .eq('id', vehicle.slot_id);
      if (slotError) throw slotError;

      await revertConvertedSlot(vehicle.slot_id);

      const slot = slots.find(s => s.id === vehicle.slot_id);

      await fetchSlots();
      await fetchVehicles();

      const { error: logError } = await supabase.from('activity_log').insert([{
        id: crypto.randomUUID(),
        plate: vehicle.plate,
        owner: vehicle.owner || null,
        vehicle_type: vehicle.type,
        slot_code: slot?.code || '',
        entry_time: vehicle.entry_time,
        exit_time,
        duration_minutes,
        fee,
        logged_at: Date.now()
      }]);
      if (logError) throw logError;

      toast.success(`Vehicle exited. Fee: $${fee}`);
    } catch (error: any) {
      toast.error(error.message || 'Failed to exit vehicle');
      throw error;
    }
  };

  const registerVehicle = async (data: any) => {
    try {
      const id = crypto.randomUUID();
      const registered_at = Date.now();
      const { error } = await supabase.from('registered_vehicles').insert([{ id, ...data, registered_at }]);
      if (error) throw error;
      toast.success('Vehicle registered successfully');
    } catch (error: any) {
      toast.error(error.message || 'Failed to register vehicle');
      throw error;
    }
  };

  const fetchRegistered = async () => {
    try {
      const { data, error } = await supabase.from('registered_vehicles').select('*');
      if (error) throw error;
      return data || [];
    } catch (error: any) {
      toast.error(error.message || 'Failed to fetch registered vehicles');
      return [];
    }
  };

  const fetchLogs = async () => {
    try {
      const { data, error } = await supabase.from('activity_log').select('*').order('logged_at', { ascending: false });
      if (error) throw error;
      return data || [];
    } catch (error: any) {
      toast.error(error.message || 'Failed to fetch logs');
      return [];
    }
  };

  const fetchStats = async () => {
    try {
      const totalSlots = slots.length;
      const availableSlots = slots.filter(s => s.status === 'available').length;
      const occupiedSlots = totalSlots - availableSlots;
      
      const { data: logsData } = await supabase.from('activity_log').select('fee');
      const totalRevenue = logsData?.reduce((sum, log) => sum + (log.fee || 0), 0) || 0;

      return { totalSlots, availableSlots, occupiedSlots, totalRevenue };
    } catch (error: any) {
      toast.error(error.message || 'Failed to fetch stats');
      return {};
    }
  };

  return (
    <ParkingContext.Provider value={{
      slots, vehicles, loading, fetchSlots, fetchVehicles,
      addVehicle, exitVehicle, registerVehicle, fetchRegistered, fetchLogs, fetchStats
    }}>
      {loading ? (
        <div className="fixed inset-0 bg-background flex flex-col items-center justify-center z-50">
          <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
          <p className="text-muted-foreground animate-pulse">Loading system data...</p>
        </div>
      ) : children}
    </ParkingContext.Provider>
  );
};

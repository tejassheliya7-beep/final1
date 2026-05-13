const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://yuzwhublffkelzwgyhjs.supabase.co';
const supabaseKey = 'sb_publishable_PfzpMMJmUme5Nnyqf6uQxQ_Bei_uoNz';

const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  console.log('Starting DB Cleanup...');
  
  // 1. Get all slots
  const { data: slots, error: slotsErr } = await supabase.from('slots').select('*').order('code');
  if (slotsErr) {
    console.error('Error fetching slots', slotsErr);
    return;
  }
  console.log(`Found ${slots.length} total slots rows in DB.`);
  
  // 2. Get all vehicles
  const { data: vehicles, error: vehErr } = await supabase.from('vehicles').select('*');
  if (vehErr) {
     console.error('Error fetching vehicles', vehErr);
     return;
  }
  
  // 3. Identify duplicate groups
  const codeMap = new Map();
  const duplicatesToDelete = [];
  const migrations = new Map(); // old_id -> keep_id

  slots.forEach(s => {
     if (!codeMap.has(s.code)) {
        codeMap.set(s.code, s.id); // The first one encountered is the master
     } else {
        const keepId = codeMap.get(s.code);
        duplicatesToDelete.push(s.id);
        migrations.set(s.id, keepId); // Map this extra copy to the master ID
     }
  });
  
  console.log(`Identified ${duplicatesToDelete.length} extra duplicate slot rows to remove.`);
  
  // 4. Handle vehicle migrations: if any vehicle points to a slot that is being deleted, re-point it.
  for (const v of vehicles) {
     if (migrations.has(v.slot_id)) {
         const newId = migrations.get(v.slot_id);
         console.log(`Vehicle ${v.plate} points to deleted slot ID ${v.slot_id}. Re-pointing to master slot ID ${newId}.`);
         const { error: upErr } = await supabase.from('vehicles').update({ slot_id: newId }).eq('id', v.id);
         if (upErr) console.error(`Failed to re-point vehicle ${v.plate}`, upErr);
     }
  }

  // 5. Batch delete the duplicates!
  // We do it in chunks because of URL limit just in case.
  const chunkSize = 50;
  for (let i = 0; i < duplicatesToDelete.length; i += chunkSize) {
      const chunk = duplicatesToDelete.slice(i, i + chunkSize);
      console.log(`Deleting chunk of ${chunk.length} extra slots...`);
      const { error: delErr } = await supabase.from('slots').delete().in('id', chunk);
      if (delErr) {
          console.error('Error deleting slots chunk', delErr);
      }
  }

  console.log('SUCCESS! DB is now deduplicated. You might want to delete and recreate some tables if constraint violations remain.');
}

run();

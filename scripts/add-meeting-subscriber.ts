/**
 * Add (or update) a meeting_subscribers row with an optional display name.
 * Usage: npx tsx scripts/add-meeting-subscriber.ts <email> <name>
 */
import { config } from 'dotenv';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';

config({ path: resolve(process.cwd(), '.env.local') });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const [emailArg, ...nameParts] = process.argv.slice(2);
const email = (emailArg || '').trim().toLowerCase();
const name = nameParts.join(' ').trim();

if (!email || !email.includes('@')) {
  console.error('Usage: npx tsx scripts/add-meeting-subscriber.ts <email> <name>');
  process.exit(1);
}

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function main() {
  const row: Record<string, string> = { email, source: 'manual' };
  if (name) row.name = name;

  const { data, error } = await supabase
    .from('meeting_subscribers')
    .upsert(row, { onConflict: 'email' })
    .select();

  if (error) {
    console.error('❌ Failed to add subscriber:', error.message);
    process.exit(1);
  }

  console.log('✅ Subscriber saved:', JSON.stringify(data, null, 2));
}

main();

/**
 * Onboard a member so the /meetings schedule unlocks for them:
 *   1. create an auth user (email_confirm true, random password) if missing
 *      → signup trigger auto-creates the profiles row
 *   2. upsert the profile's full_name/email
 *   3. insert an active subscriptions row for MEETING_PRODUCT_ID
 * Usage: npx tsx scripts/onboard-meeting-member.ts <email> <full name>
 */
import { config } from 'dotenv';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

config({ path: resolve(process.cwd(), '.env.local') });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const MEETING_PRODUCT_ID = 'f0848f83-ad00-4528-9936-b2a19f5e3ba2';

const [emailArg, ...nameParts] = process.argv.slice(2);
const email = (emailArg || '').trim().toLowerCase();
const fullName = nameParts.join(' ').trim();

if (!email || !email.includes('@')) {
  console.error('Usage: npx tsx scripts/onboard-meeting-member.ts <email> <full name>');
  process.exit(1);
}

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function main() {
  // 1. Ensure auth user exists
  let userId: string;
  const { data: existing } = await supabase.auth.admin.listUsers();
  const found = existing.users.find(u => (u.email || '').toLowerCase() === email);

  if (found) {
    userId = found.id;
    console.log('✅ Auth user already exists:', email, '→', userId);
  } else {
    const password = randomUUID() + randomUUID();
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (error || !data.user) {
      console.error('❌ createUser failed:', error?.message);
      process.exit(1);
    }
    userId = data.user.id;
    console.log('✅ Created auth user:', email, '→', userId);
  }

  // 2. Ensure the profile row carries the real name/email (idempotent)
  const { error: profileErr } = await supabase
    .from('profiles')
    .upsert({ id: userId, email, full_name: fullName }, { onConflict: 'id' });
  if (profileErr) {
    console.error('❌ profile upsert failed:', profileErr.message);
    process.exit(1);
  }

  // 3. Expire any existing active subscriptions, then insert the meeting subscription
  await supabase
    .from('subscriptions')
    .update({ status: 'expired' })
    .eq('user_id', userId)
    .eq('status', 'active');

  const start = new Date();
  const end = new Date(start);
  end.setFullYear(end.getFullYear() + 1);

  const { data: sub, error: subErr } = await supabase
    .from('subscriptions')
    .insert({
      user_id: userId,
      product_id: MEETING_PRODUCT_ID,
      status: 'active',
      start_date: start.toISOString(),
      end_date: end.toISOString(),
    })
    .select();

  if (subErr) {
    console.error('❌ subscription insert failed:', subErr.message);
    process.exit(1);
  }

  console.log('✅ Active meeting subscription:', JSON.stringify(sub, null, 2));
  console.log('🎉 /meetings unlocked for', email);
}

main();

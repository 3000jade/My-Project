import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';

const DEMO_EMAILS = new Set([
  'admin@pt.com',
  'broker@pt.com',
  'agent@pt.com',
  'client@pt.com',
]);

async function listAllAuthUsers() {
  const all: any[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const batch = data?.users || [];
    all.push(...batch);
    if (batch.length < 1000) break;
  }
  return all;
}

async function main() {
  console.log('================================================================');
  console.log('   Human Shelter Realty | User Accounts Cleanup Tool            ');
  console.log('================================================================\n');

  if (!isSupabaseConfigured) {
    console.error('❌ Supabase is not configured. Aborting.');
    process.exit(1);
  }

  // 1. Fetch all Supabase Auth users
  let users: any[];
  try {
    users = await listAllAuthUsers();
  } catch (authErr: any) {
    console.error('❌ Failed to fetch users:', authErr.message);
    process.exit(1);
  }
  console.log(`Total Supabase Auth Accounts Found: ${users.length}\n`);

  // 2. Fetch Profiles
  const { data: profiles } = await supabaseAdmin.from('profiles').select('*');
  const profileMap = new Map((profiles || []).map((p: any) => [p.id, p]));

  const accountsToKeep: any[] = [];
  const usersToDelete: any[] = [];

  for (const u of users) {
    const profile = profileMap.get(u.id);
    const role = (u.user_metadata?.role || profile?.role || '').toLowerCase();
    const email = (u.email || '').toLowerCase();

    if (DEMO_EMAILS.has(email)) {
      accountsToKeep.push({
        id: u.id,
        email: u.email,
        role: role || 'user',
        fullName: u.user_metadata?.full_name || profile?.full_name || 'Demo User',
      });
    } else {
      usersToDelete.push({
        id: u.id,
        email: u.email,
        role: role || 'user',
        fullName: u.user_metadata?.full_name || profile?.full_name || 'N/A',
      });
    }
  }

  console.log('🛡️  ACCOUNTS TO PRESERVE (4 DEMO ACCOUNTS):');
  if (accountsToKeep.length === 0) {
    console.log(' (None detected)');
  } else {
    accountsToKeep.forEach((b) => {
      console.log(` • [PRESERVE] ${b.email} | Role: ${b.role} | ID: ${b.id}`);
    });
  }

  console.log('\n🗑️  ACCOUNTS TO REMOVE (ALL OTHER ROLES):');
  if (usersToDelete.length === 0) {
    console.log(' (No non-broker users found to clean)');
  } else {
    usersToDelete.forEach((u) => {
      console.log(` • [DELETE]   ${u.email} | Role: ${u.role} | ID: ${u.id}`);
    });
  }

  const executeClean = process.argv.includes('--execute') || process.argv.includes('--confirm');

  if (!executeClean) {
    console.log('\n----------------------------------------------------------------');
    console.log('ℹ️  DRY RUN ONLY. No users were deleted.');
    console.log('To execute this cleanup, run:');
    console.log(' 👉 npx tsx src/scripts/clean-users.ts --execute');
    console.log('================================================================\n');
    return;
  }

  console.log('\n----------------------------------------------------------------');
  console.log('Executing User Cleanup...');

  let deletedCount = 0;
  for (const u of usersToDelete) {
    try {
      // 1. Clear properties referencing this user
      await supabaseAdmin.from('properties').update({ list_agent_key: null, created_by: null }).eq('list_agent_key', u.id);
      await supabaseAdmin.from('properties').update({ list_agent_key: null, created_by: null }).eq('created_by', u.id);

      // 2. Clear notifications, inquiries, and appointments referencing this user
      await supabaseAdmin.from('notifications').delete().eq('user_id', u.id);
      await supabaseAdmin.from('inquiries').delete().eq('assigned_agent_id', u.id);
      await supabaseAdmin.from('appointments').update({ agent_id: null }).eq('agent_id', u.id);
      await supabaseAdmin.from('appointments').delete().eq('agent_id', u.id);

      // 3. Clear invitations referencing this user
      await supabaseAdmin.from('agent_invitations').delete().eq('email', u.email);
      await supabaseAdmin.from('agent_invitations').update({ invited_by: null }).eq('invited_by', u.id);

      // 4. Clear audit links on ALL profiles that might point to this user
      await supabaseAdmin.from('profiles').update({ verified_by: null }).eq('verified_by', u.id);
      await supabaseAdmin.from('profiles').update({ suspended_by: null }).eq('suspended_by', u.id);

      // 5. Delete this user's profile
      await supabaseAdmin.from('profiles').delete().eq('id', u.id);

      // 6. Delete from Supabase Auth
      const { error: delAuthErr } = await supabaseAdmin.auth.admin.deleteUser(u.id);
      if (delAuthErr) {
        console.error(` ❌ Failed to delete ${u.email}: ${delAuthErr.message}`);
      } else {
        console.log(` ✅ Deleted: ${u.email} (${u.id})`);
        deletedCount++;
      }
    } catch (err: any) {
      console.error(` ❌ Error deleting ${u.email}: ${err.message}`);
    }
  }

  console.log('================================================================');
  console.log(`Cleanup Complete! ${deletedCount} user(s) removed.`);
  console.log(`Preserved ${accountsToKeep.length} demo account(s).`);
  console.log('================================================================\n');
}

main().catch(console.error);

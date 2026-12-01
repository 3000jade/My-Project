import fs from 'fs';
import path from 'path';
import { Client } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

async function runMigrations() {
  const connectionString = process.env.SUPABASE_DB_URL || 'postgresql://postgres:postgres@localhost:54322/postgres';
  const client = new Client({ connectionString });
  
  try {
    await client.connect();
    console.log('Connected to Supabase DB.');

    const files = [
      'supabase_schema.sql',
      'agent_invitations_migration.sql',
      'property_edit_approval_migration.sql',
      'invitation_atomic_claim_migration.sql',
      'agent_audit_events_migration.sql',
      'agent_credential_documents_migration.sql',
      'inquiries_module_migration.sql',
      'agent_management_v2_migration.sql',
      'agent_biodata_branches_permissions_migration.sql',
      'property_assignment_confirmation_migration.sql',
      'user_profiles_preferences_migration.sql',
      'subdivision_map_tables_migration.sql',
      'communication_audit_session_migration.sql',
      'user_sessions_migration.sql',
      'cleanup_unused_property_columns_migration.sql',
      'cms_content_migration.sql',
      'cms_expand_content_types_migration.sql',
      'enterprise_scheduling_phase1_migration.sql',
    ];

    for (const file of files) {
      const filePath = path.join(__dirname, '../models', file);
      console.log(`Executing ${file}...`);
      const sql = fs.readFileSync(filePath, 'utf8');
      
      await client.query(sql);
      console.log(`✅ Successfully executed ${file}`);
    }
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

runMigrations();

// Where saves live. Online accounts need a Supabase project; while the two values
// below are empty the game runs without accounts (saves stay in each browser).
//
// To point the game at a Supabase project, fill in ONLY the two values of PROJECT
// (Supabase dashboard -> Project Settings -> API / API Keys):
//   url     -> Project URL, e.g. https://abcdefghijklmnop.supabase.co
//   anonKey -> the "publishable" key (sb_publishable_...) or the legacy "anon" key.
// Both are public by design: they only identify the project, and access is
// enforced by RLS + submit_save() in supabase/schema.sql.
// NEVER put the service_role key or a secret key (sb_secret_...) here: it skips
// every rule and this file ships to every player. A unit test refuses it.
// A hosted project (*.supabase.co) is already allowed by the CSP in index.html;
// any other host must be added to its connect-src.
const PROJECT = { url: 'https://nkjbdoqhjneqelzngode.supabase.co', anonKey: 'sb_publishable_LtBD-PFBZ4_2h5zhBX9jRw_V2GR64Zy' };

// Unit tests point the save code at a fake project (tests/unit.test.mjs); the
// page itself never sets this (the CSP allows no inline scripts).
const TEST = (globalThis as any).__POKEUY_TEST_SUPABASE__ as typeof PROJECT | undefined;
const SUPABASE_URL = (TEST ?? PROJECT).url;
const SUPABASE_ANON_KEY = (TEST ?? PROJECT).anonKey;

export const SUPABASE_READY = /^https:\/\/[^/]+$/.test(SUPABASE_URL.replace(/\/$/, '')) && SUPABASE_ANON_KEY.length > 20;

export const SAVE_CONFIG = Object.freeze({
  backend: (SUPABASE_READY ? 'supabase' : 'local') as 'local' | 'supabase',
  slots: 10, // keep in step with the slot check in supabase/schema.sql
  supabase: Object.freeze({
    url: SUPABASE_URL.replace(/\/$/, ''),
    anonKey: SUPABASE_ANON_KEY,
  }),
});

// Online bug reports: errors and notes are POSTed here automatically so you can
// read reports from every device in one place. Uses the same Supabase as saves.
// Only the public key is needed (the table is insert-only; see supabase/bug_reports.sql).
export const REPORT_CONFIG = Object.freeze({
  enabled: SUPABASE_READY,
  url: SAVE_CONFIG.supabase.url,
  anonKey: SAVE_CONFIG.supabase.anonKey,
});

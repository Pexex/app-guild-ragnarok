// =====================================================================
// Configuração do Supabase
// Copie os dois valores em: Supabase > Project Settings > API (ou "Data API")
//   - Project URL          -> SUPABASE_URL
//   - anon / public key    -> SUPABASE_ANON_KEY   (a "publishable key" também serve)
// A chave anon é pública por natureza: a proteção dos dados é feita pelo RLS
// definido em supabase/schema.sql. NUNCA coloque aqui a chave service_role/secret.
// =====================================================================
window.APP_CONFIG = {
  SUPABASE_URL: 'https://tmenznkkroafgizagsbj.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_JrZcLDcP0qHFZycGhZ7NeQ_uHA2MUUp',
  NOME_GUILD: 'Sem milagre eu não consigo',
};

// Configuração PÚBLICA do Supabase para a agenda.
//
// Estes dois valores podem ficar no site: a "publishable key" (ou "anon key")
// foi feita para o navegador e só permite o que as regras RLS do banco deixam.
// NUNCA coloque aqui a "secret key" / "service_role key".
//
// Onde encontrar: Supabase → Project Settings → API Keys.
export const SUPABASE_URL = 'https://afyabfzgxxkczjlrnypd.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_M3CIF8c6PM0rMUXL7S-Ntw_2ZJL_sl3';

// Bucket de fotos dos profissionais (criado pela migração).
export const PHOTO_BUCKET = 'professional-photos';

// WhatsApp usado no botão "Agendar" dos cards de próximos atendimentos.
export const CLINIC_WHATSAPP = '5562999098070';

// Biblioteca oficial do Supabase (versão fixa).
export const SUPABASE_JS_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';

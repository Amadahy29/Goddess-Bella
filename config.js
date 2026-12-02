// Fill these from Supabase -> Project Settings -> API. The anon key is MEANT to be public
// (security comes from the database rules in supabase/setup.sql). NEVER put the service_role key here.
const SUPABASE_URL = "https://YOUR-PROJECT-ID.supabase.co";
const SUPABASE_ANON_KEY = "YOUR-ANON-PUBLIC-KEY";
// Fans log in with a short username; the site adds this domain behind the scenes.
const LOGIN_DOMAIN = "members.goddessbella.site";

// Payments
const REVOLUT_USER = "bellaa";                        // from revolut.me/bellaa
const THRONE_URL   = "https://throne.com/thecruelmistress";
const CURRENCY     = "EUR";
const CURRENCY_SYMBOL = "€";
const SUPPORT_BOT  = "https://t.me/GoddessBellaBot";

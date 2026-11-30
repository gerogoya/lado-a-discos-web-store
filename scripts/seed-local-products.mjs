import { localSupabase } from "./local-supabase.mjs";
const config = localSupabase();
process.env.NEXT_PUBLIC_SUPABASE_URL = config.API_URL;
process.env.SUPABASE_SERVICE_ROLE_KEY = config.SERVICE_ROLE_KEY;
await import("./seed-supabase-products.mjs");

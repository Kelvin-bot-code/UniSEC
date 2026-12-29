import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const normalizeSupabaseUrl = (raw: string): string => {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^[a-z0-9]{15,30}$/i.test(trimmed)) {
    return `https://${trimmed}.supabase.co`;
  }
  return trimmed;
};

const isValidHttpUrl = (url: string): boolean => {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
};

// Get custom config from localStorage if valid, else use .env.local
const getSupabaseCredentials = () => {
  const envUrl = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL || '');
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

  try {
    const saved = localStorage.getItem('unisec_custom_supabase_config');
    if (saved) {
      const parsed = JSON.parse(saved);
      const customUrl = normalizeSupabaseUrl(parsed.url || '');
      const customKey = (parsed.anonKey || '').trim();
      if (isValidHttpUrl(customUrl) && customKey.length > 20) {
        return {
          url: customUrl,
          anonKey: customKey,
          isCustom: true
        };
      } else {
        // Clear malformed saved override so .env.local can work cleanly
        localStorage.removeItem('unisec_custom_supabase_config');
      }
    }
  } catch {
    // ignore storage errors
  }

  return {
    url: isValidHttpUrl(envUrl) ? envUrl : 'https://demo-placeholder.supabase.co',
    anonKey: envKey || 'demo-anon-key',
    isCustom: false
  };
};

const creds = getSupabaseCredentials();
export const activeSupabaseUrl = creds.url;
export const isUsingCustomSupabaseOverride = creds.isCustom;

export const isLiveSupabaseConfigured = Boolean(
  creds.url &&
  creds.anonKey &&
  isValidHttpUrl(creds.url) &&
  !creds.url.includes('demo-placeholder') &&
  !creds.anonKey.includes('demo-anon-key')
);

export const supabase: SupabaseClient = createClient(creds.url, creds.anonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

export interface SupabaseHealth {
  connected: boolean;
  url: string;
  latencyMs: number;
  message: string;
  tableStats?: {
    profiles: number;
    threads: number;
    squadMembers: number;
    matches: number;
  };
}

export const checkSupabaseHealth = async (): Promise<SupabaseHealth> => {
  const currentCreds = getSupabaseCredentials();

  if (!currentCreds.url || currentCreds.url.includes('demo-placeholder')) {
    return {
      connected: false,
      url: currentCreds.url,
      latencyMs: 0,
      message: 'Local Offline Engine Active ($0 Stack Ready for DB)'
    };
  }

  const start = performance.now();
  try {
    const { count: profCount, error } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true });

    const latency = Math.round(performance.now() - start);

    if (error) {
      return {
        connected: false,
        url: currentCreds.url,
        latencyMs: latency,
        message: `Connection Error (${currentCreds.url}): ${error.message}`
      };
    }

    const { count: dirCount } = await supabase
      .from('student_directory')
      .select('*', { count: 'exact', head: true });

    return {
      connected: true,
      url: currentCreds.url,
      latencyMs: latency,
      message: `Live Supabase Connected (${dirCount || 0} directory records, ${profCount || 0} active profiles)`,
      tableStats: {
        profiles: profCount || 0,
        threads: 0,
        squadMembers: 0,
        matches: 0,
      }
    };
  } catch (err: any) {
    const rawMsg = err?.message || 'Network unreachable';
    const hint = rawMsg.toLowerCase().includes('failed to fetch')
      ? `Cannot reach ${currentCreds.url} (check internet/DNS or ad-blocker/VPN).`
      : rawMsg;
    return {
      connected: false,
      url: currentCreds.url,
      latencyMs: Math.round(performance.now() - start),
      message: hint
    };
  }
};

import { SupabaseClient } from '@supabase/supabase-js';
import { AlertSettings, PlaidConnection } from '../types';

const ALERT_SETTINGS_KEY = 'ledgerflow_alert_settings_v1';

export const DEFAULT_ALERT_SETTINGS: AlertSettings = {
  warningThresholdPct: 80,
  browserNotifications: false,
  autoBankSyncHours: 2,
};

export function loadAlertSettings(): AlertSettings {
  try {
    const raw = localStorage.getItem(ALERT_SETTINGS_KEY);
    if (!raw) return DEFAULT_ALERT_SETTINGS;
    return { ...DEFAULT_ALERT_SETTINGS, ...(JSON.parse(raw) as Partial<AlertSettings>) };
  } catch {
    return DEFAULT_ALERT_SETTINGS;
  }
}

export function saveAlertSettings(settings: AlertSettings): void {
  localStorage.setItem(ALERT_SETTINGS_KEY, JSON.stringify(settings));
}

async function getAuthHeaders(supabase: SupabaseClient): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new Error('Please sign in to Cloud Sync first.');
  }
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function createPlaidLinkToken(supabase: SupabaseClient): Promise<string> {
  const headers = await getAuthHeaders(supabase);
  const res = await fetch('/api/plaid/create-link-token', { method: 'POST', headers });
  const body = (await res.json()) as { link_token?: string; error?: string };
  if (!res.ok || !body.link_token) {
    throw new Error(body.error || 'Failed to create Plaid link token');
  }
  return body.link_token;
}

export async function exchangePlaidPublicToken(
  supabase: SupabaseClient,
  payload: {
    public_token: string;
    budget_id: string;
    institution_name: string;
    owner_name: string;
  }
): Promise<{ added: number }> {
  const headers = await getAuthHeaders(supabase);
  const res = await fetch('/api/plaid/exchange-token', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const body = (await res.json()) as { sync?: { added: number }; error?: string };
  if (!res.ok) {
    throw new Error(body.error || 'Failed to link bank account');
  }
  return { added: body.sync?.added || 0 };
}

export async function fetchPlaidConnections(
  supabase: SupabaseClient,
  budgetId: string
): Promise<PlaidConnection[]> {
  const headers = await getAuthHeaders(supabase);
  const res = await fetch(`/api/plaid/sync?budget_id=${encodeURIComponent(budgetId)}`, {
    method: 'GET',
    headers,
  });
  const body = (await res.json()) as { connections?: PlaidConnection[]; error?: string };
  if (!res.ok) {
    throw new Error(body.error || 'Failed to load bank connections');
  }
  return body.connections || [];
}

export async function syncPlaidBanks(
  supabase: SupabaseClient,
  budgetId: string
): Promise<{ added: number; modified: number; removed: number; connections: PlaidConnection[] }> {
  const headers = await getAuthHeaders(supabase);
  const res = await fetch('/api/plaid/sync', {
    method: 'POST',
    headers,
    body: JSON.stringify({ budget_id: budgetId }),
  });
  const body = (await res.json()) as {
    added?: number;
    modified?: number;
    removed?: number;
    connections?: PlaidConnection[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(body.error || 'Bank sync failed');
  }
  return {
    added: body.added || 0,
    modified: body.modified || 0,
    removed: body.removed || 0,
    connections: body.connections || [],
  };
}

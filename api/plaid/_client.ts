import crypto from 'node:crypto';
import { PlaidClient, PlaidEnvironment } from 'plaid';
import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import type { VercelRequest } from '@vercel/node';

function getEncryptionKey(): Buffer {
  const rawSecret = process.env.TOKEN_ENCRYPTION_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!rawSecret) {
    throw new Error('TOKEN_ENCRYPTION_KEY or SUPABASE_SERVICE_ROLE_KEY is required.');
  }
  return crypto.createHash('sha256').update(rawSecret).digest();
}

export function encryptToken(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptToken(stored: string): string {
  if (!stored.startsWith('enc:v1:')) {
    return stored;
  }
  const parts = stored.split(':');
  if (parts.length !== 5) {
    throw new Error('Malformed encrypted token');
  }
  const [, , ivHex, tagHex, dataHex] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function getPlaidClient(): PlaidClient {
  const clientId = process.env.PLAID_CLIENT_ID;
  const secret = process.env.PLAID_SECRET;
  const envName = (process.env.PLAID_ENV || 'sandbox').toLowerCase();

  if (!clientId || !secret) {
    throw new Error('PLAID_CLIENT_ID and PLAID_SECRET environment variables are required.');
  }

  return new PlaidClient({
    environment:
      envName === 'production' ? PlaidEnvironment.Production : PlaidEnvironment.Sandbox,
    clientId,
    secret,
  });
}

export function getSupabaseAdmin(): SupabaseClient {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables are required.');
  }
  return createClient(url, serviceKey);
}

export async function requireSupabaseUser(
  req: VercelRequest,
  admin: SupabaseClient
): Promise<User> {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    throw new Error('Missing Authorization bearer token.');
  }
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) {
    throw new Error('Invalid or expired user session.');
  }
  return data.user;
}

interface CategoryRow {
  id: string;
  name: string;
  type: 'expense' | 'income';
  keywords: string[] | null;
}

function matchCategory(
  description: string,
  type: 'expense' | 'income',
  categories: CategoryRow[]
): string {
  const lower = description.toLowerCase();
  const pool = categories.filter((c) => c.type === type);
  for (const cat of pool) {
    if ((cat.keywords || []).some((kw) => kw && lower.includes(kw.toLowerCase()))) {
      return cat.id;
    }
  }
  if (type === 'income') return pool[0]?.id || 'cat-income';
  return pool.find((c) => c.name.toLowerCase().includes('other'))?.id || pool[0]?.id || 'cat-other';
}

export interface PlaidItemRow {
  id: string;
  budget_id: string;
  user_id: string;
  owner_name: string;
  institution_name: string;
  access_token: string;
  sync_cursor: string | null;
  last_synced_at: string | null;
}

export async function syncPlaidItem(
  plaid: PlaidClient,
  admin: SupabaseClient,
  item: PlaidItemRow
): Promise<{ added: number; modified: number; removed: number }> {
  const { data: catRows } = await admin
    .from('categories')
    .select('id, name, type, keywords')
    .eq('budget_id', item.budget_id);

  const categories = (catRows || []) as CategoryRow[];

  let cursor = item.sync_cursor || undefined;
  let hasMore = true;
  let addedCount = 0;
  let modifiedCount = 0;
  let removedCount = 0;

  const accessToken = decryptToken(item.access_token);

  while (hasMore) {
    const data = await plaid.transactions.sync({
      access_token: accessToken,
      cursor,
      count: 100,
    });
    const upsertList = [...data.added, ...data.modified].map((tx) => {
      // Plaid convention: positive amount = money leaving account (expense); negative = income/refund
      const type: 'expense' | 'income' = tx.amount >= 0 ? 'expense' : 'income';
      const description = tx.merchant_name || tx.name || 'Bank Transaction';
      return {
        id: `plaid-${tx.transaction_id}`,
        budget_id: item.budget_id,
        date: tx.date,
        description,
        amount: Math.abs(tx.amount),
        type,
        category_id: matchCategory(description, type, categories),
        account_name: item.institution_name,
        added_by_user_id: item.user_id,
        added_by_name: item.owner_name,
        import_hash: `plaid:${tx.transaction_id}`,
        created_at: new Date().toISOString(),
      };
    });

    if (upsertList.length > 0) {
      const { error: upsertErr } = await admin
        .from('transactions')
        .upsert(upsertList, { onConflict: 'id' });
      if (upsertErr) throw upsertErr;
    }

    if (data.removed.length > 0) {
      const idsToDelete = data.removed.map((r) => `plaid-${r.transaction_id}`);
      await admin.from('transactions').delete().in('id', idsToDelete);
    }

    addedCount += data.added.length;
    modifiedCount += data.modified.length;
    removedCount += data.removed.length;
    cursor = data.next_cursor;
    hasMore = data.has_more;
  }

  await admin
    .from('plaid_items')
    .update({
      sync_cursor: cursor || null,
      last_synced_at: new Date().toISOString(),
    })
    .eq('id', item.id);

  return { added: addedCount, modified: modifiedCount, removed: removedCount };
}

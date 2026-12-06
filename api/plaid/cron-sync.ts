import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPlaidClient, getSupabaseAdmin, PlaidItemRow, syncPlaidItem } from './_client';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return res.status(503).json({ error: 'CRON_SECRET is not configured on the server.' });
  }

  const auth = req.headers.authorization || '';
  if (auth !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const admin = getSupabaseAdmin();
    const plaid = getPlaidClient();

    const { data: items, error } = await admin.from('plaid_items').select('*');
    if (error) throw error;

    let syncedItems = 0;
    let totalAdded = 0;

    for (const item of (items || []) as PlaidItemRow[]) {
      const result = await syncPlaidItem(plaid, admin, item);
      syncedItems++;
      totalAdded += result.added;
    }

    return res.status(200).json({ ok: true, syncedItems, totalAdded });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Cron sync failed';
    return res.status(500).json({ error: message });
  }
}

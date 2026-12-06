import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  getPlaidClient,
  getSupabaseAdmin,
  PlaidItemRow,
  requireSupabaseUser,
  syncPlaidItem,
} from './_client';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const admin = getSupabaseAdmin();
    const user = await requireSupabaseUser(req, admin);

    const budgetId =
      (req.method === 'GET' ? req.query.budget_id : req.body?.budget_id) as string | undefined;
    if (!budgetId) {
      return res.status(400).json({ error: 'budget_id is required.' });
    }

    const { data: member } = await admin
      .from('budget_members')
      .select('role')
      .eq('budget_id', budgetId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!member) {
      return res.status(403).json({ error: 'Not a member of this budget.' });
    }

    if (req.method === 'GET') {
      const { data: items, error } = await admin
        .from('plaid_items')
        .select('id, budget_id, institution_name, owner_name, last_synced_at')
        .eq('budget_id', budgetId);
      if (error) throw error;
      return res.status(200).json({
        connections: (items || []).map((row) => ({
          id: row.id,
          budgetId: row.budget_id,
          institutionName: row.institution_name,
          ownerName: row.owner_name,
          lastSyncedAt: row.last_synced_at || undefined,
        })),
      });
    }

    if (req.method === 'POST') {
      const plaid = getPlaidClient();
      const { data: items, error } = await admin
        .from('plaid_items')
        .select('*')
        .eq('budget_id', budgetId);
      if (error) throw error;

      let totalAdded = 0;
      let totalModified = 0;
      let totalRemoved = 0;

      for (const item of (items || []) as PlaidItemRow[]) {
        const result = await syncPlaidItem(plaid, admin, item);
        totalAdded += result.added;
        totalModified += result.modified;
        totalRemoved += result.removed;
      }

      const { data: updatedItems } = await admin
        .from('plaid_items')
        .select('id, budget_id, institution_name, owner_name, last_synced_at')
        .eq('budget_id', budgetId);

      return res.status(200).json({
        added: totalAdded,
        modified: totalModified,
        removed: totalRemoved,
        connections: (updatedItems || []).map((row) => ({
          id: row.id,
          budgetId: row.budget_id,
          institutionName: row.institution_name,
          ownerName: row.owner_name,
          lastSyncedAt: row.last_synced_at || undefined,
        })),
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Bank sync failed';
    return res.status(400).json({ error: message });
  }
}

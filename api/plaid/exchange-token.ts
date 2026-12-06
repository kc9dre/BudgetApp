import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  encryptToken,
  getPlaidClient,
  getSupabaseAdmin,
  requireSupabaseUser,
  syncPlaidItem,
} from './_client';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const admin = getSupabaseAdmin();
    const user = await requireSupabaseUser(req, admin);
    const plaid = getPlaidClient();

    const { public_token, budget_id, institution_name, owner_name } = req.body as {
      public_token?: string;
      budget_id?: string;
      institution_name?: string;
      owner_name?: string;
    };

    if (!public_token || !budget_id) {
      return res.status(400).json({ error: 'public_token and budget_id are required.' });
    }

    // Verify user is owner or editor of this budget
    const { data: member } = await admin
      .from('budget_members')
      .select('role, display_name')
      .eq('budget_id', budget_id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!member || (member.role !== 'owner' && member.role !== 'editor')) {
      return res.status(403).json({ error: 'You must be an Owner or Editor to link a bank.' });
    }

    const exchange = await plaid.item.exchangePublicToken({ public_token });
    const itemId = exchange.item_id;
    const accessToken = exchange.access_token;

    const itemRow = {
      id: itemId,
      budget_id,
      user_id: user.id,
      owner_name: owner_name || member.display_name || user.email?.split('@')[0] || 'Member',
      institution_name: institution_name || 'Connected Bank',
      access_token: encryptToken(accessToken),
      sync_cursor: null,
      last_synced_at: null,
    };

    const { error: insertErr } = await admin
      .from('plaid_items')
      .upsert(itemRow, { onConflict: 'id' });
    if (insertErr) throw insertErr;

    const syncResult = await syncPlaidItem(plaid, admin, itemRow);

    return res.status(200).json({
      item_id: itemId,
      institution_name: itemRow.institution_name,
      sync: syncResult,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to exchange Plaid token';
    return res.status(400).json({ error: message });
  }
}

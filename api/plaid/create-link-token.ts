import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPlaidClient, getSupabaseAdmin, requireSupabaseUser } from './_client';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const admin = getSupabaseAdmin();
    const user = await requireSupabaseUser(req, admin);
    const plaid = getPlaidClient();

    const response = await plaid.link.createToken({
      user: { client_user_id: user.id },
      client_name: 'LedgerFlow Budget',
      products: ['transactions'],
      country_codes: ['US', 'CA'],
      language: 'en',
    });

    return res.status(200).json({ link_token: response.link_token });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create Plaid link token';
    return res.status(400).json({ error: message });
  }
}

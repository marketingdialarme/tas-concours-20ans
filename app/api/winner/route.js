import { recordWinner } from '@/lib/airtable';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const { type, recordId, mois } = await req.json();
    await recordWinner(type, recordId, mois);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}

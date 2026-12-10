import { getParticipants } from '@/lib/airtable';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') || 'acquisition';
  const mois = searchParams.get('mois');
  try {
    const list = await getParticipants(type, mois);
    return Response.json({ list });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 500 });
  }
}

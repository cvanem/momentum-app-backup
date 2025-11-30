import { NextResponse } from 'next/server';

export async function GET(req: Request, context: any) {
  try {
    const resolvedParams = context?.params ? await context.params : undefined;
    const id = resolvedParams?.id ?? context?.params?.id;
    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

    const clerkSecret = process.env.CLERK_SECRET_KEY;
    if (!clerkSecret) {
      return NextResponse.json({ error: 'Clerk secret not configured' }, { status: 500 });
    }

    const url = `https://api.clerk.com/v1/users/${encodeURIComponent(id)}`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${clerkSecret}`,
        Accept: 'application/json'
      }
    });

    if (!res.ok) {
      const body = await res.text();
      return NextResponse.json({ error: `Clerk fetch failed: ${res.status}`, body }, { status: 502 });
    }

    const j = await res.json();

    // Normalize to the public shape used by the client
    const out = {
      id: j.id,
      firstName: j.first_name ?? j.firstName ?? null,
      lastName: j.last_name ?? j.lastName ?? null,
      fullName: j.full_name ?? j.fullName ?? j.first_name ?? null,
      imageUrl: j.profile_image_url ?? j.image_url ?? j.imageUrl ?? null
    };

    return NextResponse.json(out, { status: 200 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

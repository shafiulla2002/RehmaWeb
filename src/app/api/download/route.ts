import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get('url');
  const rawFilename = searchParams.get('filename') || 'rhema_gallery_photo.jpg';

  if (!rawUrl || !rawUrl.startsWith('https://firebasestorage.googleapis.com/')) {
    return NextResponse.json({ error: 'Invalid or unsupported download URL' }, { status: 400 });
  }

  const safeFilename = rawFilename.replace(/[^a-zA-Z0-9._-]/g, '_');

  try {
    const upstream = await fetch(rawUrl);
    if (!upstream.ok) {
      return NextResponse.json({ error: 'Failed to fetch media asset' }, { status: upstream.status });
    }

    const arrayBuffer = await upstream.arrayBuffer();
    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${safeFilename}"`,
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Error downloading media asset' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';

const ALLOWED_LANGS = new Set(['en', 'te', 'hi', 'ta', 'kn', 'ml', 'mr']);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim();
    const rawLang = (searchParams.get('lang') || 'en').split('-')[0].toLowerCase();
    const tl = ALLOWED_LANGS.has(rawLang) ? rawLang : 'en';

    if (!q) {
      return NextResponse.json({ error: 'Missing q parameter' }, { status: 400 });
    }

    const clipped = q.slice(0, 220);
    const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(clipped)}&tl=${tl}&client=gtx`;

    let upstream = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'audio/mpeg,audio/*;q=0.9,*/*;q=0.8',
      },
      cache: 'no-store',
    });

    if (!upstream.ok) {
      const fallbackUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(clipped)}&tl=${tl}&client=tw-ob`;
      upstream = await fetch(fallbackUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        },
        cache: 'no-store',
      });
    }

    if (!upstream.ok) {
      return NextResponse.json({ error: 'TTS upstream unavailable' }, { status: 502 });
    }

    const arrayBuffer = await upstream.arrayBuffer();
    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch (err) {
    console.error('[api/tts] error:', err);
    return NextResponse.json({ error: 'Internal TTS error' }, { status: 500 });
  }
}

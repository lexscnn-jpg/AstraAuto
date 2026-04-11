import { NextRequest, NextResponse } from 'next/server'
import { getObjectBuffer, getStorageType, getSignedObjectUrl, toFetchableUrl } from '@/lib/storage'
import { getMediaObjectByPublicId } from '@/lib/media/service'

export const runtime = 'nodejs'

function buildEtag(media: { sha256?: string | null; id: string; updatedAt?: string | null }) {
  if (media.sha256) return `"${media.sha256}"`
  return `W/"media-${media.id}-${media.updatedAt || '0'}"`
}

function parseRange(rangeHeader: string, totalSize: number): { start: number; end: number } | null {
  const match = rangeHeader.match(/bytes=(\d*)-(\d*)/)
  if (!match) return null
  const start = match[1] ? parseInt(match[1], 10) : 0
  const end = match[2] ? parseInt(match[2], 10) : totalSize - 1
  if (start >= totalSize || start > end) return null
  return { start, end: Math.min(end, totalSize - 1) }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ publicId: string }> },
) {
  const { publicId } = await context.params
  const media = await getMediaObjectByPublicId(publicId)

  if (!media) {
    return NextResponse.json({ error: 'Media not found' }, { status: 404 })
  }
  if (!media.storageKey) {
    return NextResponse.json({ error: 'Media storage key missing' }, { status: 500 })
  }

  const etag = buildEtag({
    id: media.id,
    sha256: media.sha256,
    updatedAt: media.updatedAt || null,
  })

  const ifNoneMatch = request.headers.get('if-none-match')
  if (ifNoneMatch && ifNoneMatch === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  }

  const contentType = media.mimeType || 'application/octet-stream'
  const range = request.headers.get('range')
  const storageType = getStorageType()

  if (range && storageType !== 'local') {
    return await serveViaPresignedUrl(media.storageKey, publicId, range, contentType, etag)
  }

  return await serveViaDirectRead(media.storageKey, publicId, range, contentType, etag)
}

async function serveViaDirectRead(
  storageKey: string,
  publicId: string,
  range: string | null,
  contentType: string,
  etag: string,
) {
  let buffer: Buffer
  try {
    buffer = await getObjectBuffer(storageKey)
  } catch (err) {
    console.error(`[media/${publicId}] getObjectBuffer failed for key=${storageKey}:`, err)
    return NextResponse.json({ error: 'Failed to read media from storage' }, { status: 502 })
  }

  const headers = new Headers()
  headers.set('Content-Type', contentType)
  headers.set('Cache-Control', 'public, max-age=31536000, immutable')
  headers.set('ETag', etag)

  if (contentType.startsWith('video/') || contentType.startsWith('audio/')) {
    headers.set('Accept-Ranges', 'bytes')
  }

  if (range) {
    const parsed = parseRange(range, buffer.length)
    if (!parsed) {
      headers.set('Content-Range', `bytes */${buffer.length}`)
      return new Response(null, { status: 416, headers })
    }
    const slice = buffer.subarray(parsed.start, parsed.end + 1)
    headers.set('Content-Range', `bytes ${parsed.start}-${parsed.end}/${buffer.length}`)
    headers.set('Content-Length', String(slice.length))
    return new Response(new Uint8Array(slice), { status: 206, headers })
  }

  headers.set('Content-Length', String(buffer.length))
  return new Response(new Uint8Array(buffer), { status: 200, headers })
}

async function serveViaPresignedUrl(
  storageKey: string,
  publicId: string,
  range: string,
  contentType: string,
  etag: string,
) {
  let fetchUrl: string
  try {
    const directUrl = await getSignedObjectUrl(storageKey)
    fetchUrl = toFetchableUrl(directUrl)
  } catch (err) {
    console.error(`[media/${publicId}] getSignedObjectUrl failed for key=${storageKey}:`, err)
    return await serveViaDirectRead(storageKey, publicId, range, contentType, etag)
  }

  let upstream: Response
  try {
    upstream = await fetch(fetchUrl, { headers: { Range: range } })
  } catch (err) {
    console.error(`[media/${publicId}] Upstream fetch failed for url=${fetchUrl}:`, err)
    return await serveViaDirectRead(storageKey, publicId, range, contentType, etag)
  }

  if (!upstream.ok && upstream.status !== 206) {
    console.error(`[media/${publicId}] Upstream returned ${upstream.status} for key=${storageKey}`)
    return await serveViaDirectRead(storageKey, publicId, range, contentType, etag)
  }

  const headers = new Headers()
  headers.set('Content-Type', contentType)
  headers.set('Cache-Control', 'public, max-age=31536000, immutable')
  headers.set('ETag', etag)
  const cl = upstream.headers.get('content-length')
  const cr = upstream.headers.get('content-range')
  const ar = upstream.headers.get('accept-ranges')
  if (cl) headers.set('Content-Length', cl)
  if (cr) headers.set('Content-Range', cr)
  if (ar) headers.set('Accept-Ranges', ar)

  return new Response(upstream.body, { status: upstream.status === 206 ? 206 : 200, headers })
}

export async function HEAD(
  request: NextRequest,
  context: { params: Promise<{ publicId: string }> },
) {
  const { publicId } = await context.params
  const media = await getMediaObjectByPublicId(publicId)
  if (!media) {
    return NextResponse.json({ error: 'Media not found' }, { status: 404 })
  }

  const etag = buildEtag({
    id: media.id,
    sha256: media.sha256,
    updatedAt: media.updatedAt || null,
  })

  const headers = new Headers()
  headers.set('Cache-Control', 'public, max-age=31536000, immutable')
  headers.set('ETag', etag)
  if (media.mimeType) headers.set('Content-Type', media.mimeType)
  if (media.sizeBytes != null) headers.set('Content-Length', String(media.sizeBytes))
  return new Response(null, { status: 200, headers })
}

import { logInfo as _ulogInfo } from '@/lib/logging/core'
import { NextRequest } from 'next/server'
import { getSignedObjectUrl, getObjectBuffer, getStorageType } from '@/lib/storage'
import { requireProjectAuthLight, isErrorResponse } from '@/lib/api-auth'
import { apiHandler, ApiError } from '@/lib/api-errors'

/**
 * 代理下载单个视频文件
 * 用于解决 COS 跨域下载问题
 *
 * 修复：原逻辑通过 getSignedUrl() → toFetchableUrl() 生成自引用 URL
 * （http://localhost/api/storage/sign?...），导致服务端 fetch 自己，
 * 批量下载时连接池耗尽引发 502/NETWORK_ERROR。
 * 现改为：
 *   - COS/Minio：直接从存储 SDK 获取真实签名 URL，绕过自引用
 *   - Local：直接从磁盘读取 buffer，不经过 HTTP
 *   - 外部 URL：直接 fetch
 */
export const GET = apiHandler(async (
    request: NextRequest,
    context: { params: Promise<{ projectId: string }> }
) => {
    const { projectId } = await context.params
    const { searchParams } = new URL(request.url)
    const videoKey = searchParams.get('key')

    if (!videoKey) {
        throw new ApiError('INVALID_PARAMS')
    }

    // 🔐 统一权限验证
    const authResult = await requireProjectAuthLight(projectId)
    if (isErrorResponse(authResult)) return authResult

    // 外部 URL：直接 fetch
    if (videoKey.startsWith('http://') || videoKey.startsWith('https://')) {
        _ulogInfo(`[视频代理] 直接下载外部URL: ${videoKey.substring(0, 100)}...`)
        const response = await fetch(videoKey)
        if (!response.ok) {
            throw new Error(`Failed to fetch video: ${response.status} ${response.statusText}`)
        }
        const contentType = response.headers.get('content-type') || 'video/mp4'
        const contentLength = response.headers.get('content-length')
        const headers: HeadersInit = {
            'Content-Type': contentType,
            'Cache-Control': 'no-cache',
        }
        if (contentLength) {
            headers['Content-Length'] = contentLength
        }
        return new Response(response.body, { headers })
    }

    // 存储对象：根据存储类型走不同路径
    const storageType = getStorageType()

    if (storageType === 'local') {
        // 本地存储：直接读取文件 buffer，避免 HTTP 自引用
        _ulogInfo(`[视频代理] 本地存储读取: ${videoKey}`)
        const buffer = await getObjectBuffer(videoKey)
        return new Response(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer, {
            headers: {
                'Content-Type': 'video/mp4',
                'Content-Length': String(buffer.byteLength),
                'Cache-Control': 'no-cache',
            },
        })
    }

    // COS/Minio：直接获取真实签名 URL（不经过 /api/storage/sign 自引用）
    const signedUrl = await getSignedObjectUrl(videoKey, 3600)
    _ulogInfo(`[视频代理] 签名URL下载: ${signedUrl.substring(0, 100)}...`)

    const response = await fetch(signedUrl)
    if (!response.ok) {
        throw new Error(`Failed to fetch video from storage: ${response.status} ${response.statusText}`)
    }

    const contentType = response.headers.get('content-type') || 'video/mp4'
    const contentLength = response.headers.get('content-length')
    const headers: HeadersInit = {
        'Content-Type': contentType,
        'Cache-Control': 'no-cache',
    }
    if (contentLength) {
        headers['Content-Length'] = contentLength
    }

    return new Response(response.body, { headers })
})

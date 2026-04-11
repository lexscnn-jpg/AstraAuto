import { prisma } from '@/lib/prisma'
import { ApiError } from '@/lib/api-errors'

export async function assertFolderOwnership(folderId: string | null | undefined, userId: string): Promise<void> {
  if (!folderId) return
  const folder = await prisma.globalAssetFolder.findUnique({
    where: { id: folderId }
  })
  if (!folder || folder.userId !== userId) {
    throw new ApiError('INVALID_PARAMS')
  }
}

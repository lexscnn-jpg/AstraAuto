export type StorageType = 'minio' | 'local'

/** 项目级资产在 `projects/{projectId}/` 下的子目录类型 */
export type StorageMediaType = 'image' | 'video' | 'audio'

export interface UploadObjectParams {
  key: string
  body: Buffer
  contentType?: string
}

export interface UploadObjectResult {
  key: string
}

export interface DeleteObjectsResult {
  success: number
  failed: number
}

export interface SignedUrlParams {
  key: string
  expiresInSeconds: number
}

export interface StorageProvider {
  readonly kind: StorageType
  uploadObject(params: UploadObjectParams): Promise<UploadObjectResult>
  deleteObject(key: string): Promise<void>
  deleteObjects(keys: string[]): Promise<DeleteObjectsResult>
  getSignedObjectUrl(params: SignedUrlParams): Promise<string>
  getObjectBuffer(key: string): Promise<Buffer>
  extractStorageKey(input: string | null | undefined): string | null
  toFetchableUrl(inputUrl: string): string
  generateUniqueKey(params: {
    prefix: string
    ext: string
    projectId?: string
    mediaType?: StorageMediaType
  }): string
}

export interface StorageFactoryOptions {
  storageType?: string
}

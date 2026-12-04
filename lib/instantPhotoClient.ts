'use client'
import { INSTANT_PHOTO_MAX_BYTES, INSTANT_PHOTO_MAX_WIDTH, INSTANT_PHOTO_QUALITY } from './instantPhoto'

// v4 개편 PART 4: 올리기 직전에 브라우저에서 다시 그려(Canvas) 폭 최대 1080px·WebP 0.8로 줄인다.
// 다시 그린 이미지에는 원본의 EXIF(촬영 위치 GPS 포함)가 남지 않는다. WebP 인코딩을 못 하는 브라우저는 JPEG 0.8.
export async function compressInstantPhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('NOT_IMAGE')
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions)
  try {
    let width = bitmap.width
    let height = bitmap.height
    if (width > INSTANT_PHOTO_MAX_WIDTH) { height = Math.round(height * INSTANT_PHOTO_MAX_WIDTH / width); width = INSTANT_PHOTO_MAX_WIDTH }
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('CANVAS_UNAVAILABLE')
    context.drawImage(bitmap, 0, 0, width, height)
    for (const [type, quality] of [['image/webp', INSTANT_PHOTO_QUALITY], ['image/jpeg', INSTANT_PHOTO_QUALITY], ['image/jpeg', 0.65]] as const) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
      if (blob && blob.type === type && blob.size <= INSTANT_PHOTO_MAX_BYTES) return blob
    }
    throw new Error('TOO_LARGE')
  } finally {
    bitmap.close()
  }
}

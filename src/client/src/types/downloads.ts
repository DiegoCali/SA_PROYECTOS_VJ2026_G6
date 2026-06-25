export interface DownloadMeta {
  id: string
  profileId: string
  contentId: string
  title: string
  posterUrl: string
  type: "movie" | "series"
  season?: number
  episode?: number
  episodeTitle?: string
  downloadedAt: number
  size: number
}

export interface DownloadEntry extends DownloadMeta {
  iv: Uint8Array
  encryptedData: ArrayBuffer
}

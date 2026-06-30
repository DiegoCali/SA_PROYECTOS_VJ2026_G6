import type { DownloadEntry, DownloadMeta } from "@/types/downloads"
import { encryptBlob, decryptBlob } from "./crypto"
import { API_ROUTES, buildApiUrl } from "@/api/config"

const DB_NAME = "quetxal-downloads"
const STORE_NAME = "downloads"
const DB_VERSION = 1

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function getMeta(entry: DownloadEntry): DownloadMeta {
  return {
    id: entry.id,
    profileId: entry.profileId,
    contentId: entry.contentId,
    title: entry.title,
    posterUrl: entry.posterUrl,
    type: entry.type,
    season: entry.season,
    episode: entry.episode,
    episodeTitle: entry.episodeTitle,
    downloadedAt: entry.downloadedAt,
    size: entry.size,
  }
}

export async function getAllDownloads(profileId?: string): Promise<DownloadEntry[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly")
    const store = tx.objectStore(STORE_NAME)
    const req = store.getAll()
    req.onsuccess = () => {
      const all: DownloadEntry[] = req.result ?? []
      resolve(profileId ? all.filter((e) => e.profileId === profileId) : all)
    }
    req.onerror = () => reject(req.error)
  })
}

export async function getDownload(id: string): Promise<DownloadEntry | undefined> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly")
    const store = tx.objectStore(STORE_NAME)
    const req = store.get(id)
    req.onsuccess = () => resolve(req.result ?? undefined)
    req.onerror = () => reject(req.error)
  })
}

export async function getDownloadsByContent(
  contentId: string,
  profileId?: string
): Promise<DownloadEntry[]> {
  const all = await getAllDownloads(profileId)
  return all.filter((e) => e.contentId === contentId)
}

export async function removeDownload(id: string): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite")
    tx.objectStore(STORE_NAME).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function saveDownload(entry: DownloadEntry): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite")
    tx.objectStore(STORE_NAME).put(entry)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function downloadVideo(
  url: string,
  meta: DownloadMeta,
  profileId: string
): Promise<void> {
  const proxyUrl = buildApiUrl(API_ROUTES.download.proxy(url))
  const response = await fetch(proxyUrl)
  if (!response.ok) throw new Error(`Error al descargar: ${response.statusText}`)
  const blob = await response.blob()
  const { iv, encrypted } = await encryptBlob(blob, profileId)
  meta.size = blob.size
  const entry: DownloadEntry = {
    ...meta,
    iv,
    encryptedData: encrypted,
  }
  await saveDownload(entry)
}

export async function decryptDownload(
  entry: DownloadEntry,
  profileId: string
): Promise<Blob> {
  return decryptBlob(entry.iv, entry.encryptedData, profileId)
}

export function buildDownloadId(
  profileId: string,
  contentId: string,
  season?: number,
  episode?: number
): string {
  const parts = [profileId, contentId]
  if (season !== undefined) parts.push(`S${season}`)
  if (episode !== undefined) parts.push(`E${episode}`)
  return parts.join("-")
}

export async function getDownloadMetaList(profileId?: string): Promise<DownloadMeta[]> {
  const entries = await getAllDownloads(profileId)
  return entries.map(getMeta)
}

import { useCallback, useEffect, useRef, useState } from "react"
import { io, type Socket } from "socket.io-client"
import { API_GATEWAY_URL } from "@/api/config"

export type WatchPartyRole = "host" | "guest" | null

export interface PlaybackState {
  isPlaying: boolean
  currentTimeSec: number
  serverTimeMs: number
}

interface CreateAck {
  ok: boolean
  code?: string
  message?: string
}
interface JoinAck {
  ok: boolean
  contentId?: string
  playback?: PlaybackState
  message?: string
}

export interface UseWatchPartyOptions {
  /** Se invoca cuando llega un estado de reproducción del anfitrión (solo invitados). */
  onSync?: (playback: PlaybackState) => void
  /** Se invoca cuando la sala se cierra (anfitrión terminó o se desconectó). */
  onClosed?: (reason: string) => void
}

export interface UseWatchPartyResult {
  role: WatchPartyRole
  code: string | null
  memberCount: number
  error: string | null
  /** Crea una sala (solo Premium). Devuelve el código o null si falló. */
  createParty: (contentId: string) => Promise<string | null>
  /** Se une a una sala existente. Devuelve el contentId/estado o null si falló. */
  joinParty: (code: string) => Promise<JoinAck | null>
  /** El anfitrión emite un cambio inmediato de reproducción. */
  sendPlayback: (isPlaying: boolean, currentTimeSec: number) => void
  /** El anfitrión emite el heartbeat periódico. */
  sendHeartbeat: (isPlaying: boolean, currentTimeSec: number) => void
  /** El anfitrión termina la Watch Party (cierra la sala para todos). */
  endParty: () => void
}

export function useWatchParty(options: UseWatchPartyOptions = {}): UseWatchPartyResult {
  const { onSync, onClosed } = options
  const socketRef = useRef<Socket | null>(null)
  const [role, setRole] = useState<WatchPartyRole>(null)
  const [code, setCode] = useState<string | null>(null)
  const [memberCount, setMemberCount] = useState(1)
  const [error, setError] = useState<string | null>(null)

  // Mantener callbacks frescos sin re-suscribir los listeners.
  const onSyncRef = useRef(onSync)
  const onClosedRef = useRef(onClosed)
  useEffect(() => {
    onSyncRef.current = onSync
    onClosedRef.current = onClosed
  }, [onSync, onClosed])

  // Crea el socket y registra los listeners solo la primera vez que se necesita
  // (al crear o unirse a una sala). Una vista de video sin Watch Party nunca abre
  // un WebSocket.
  const ensureSocket = useCallback((): Socket => {
    if (socketRef.current) return socketRef.current

    const socket = io(`${API_GATEWAY_URL}/watch-party`, {
      withCredentials: true,
      transports: ["websocket"],
      autoConnect: true,
    })

    socket.on("party:sync", (playback: PlaybackState) => onSyncRef.current?.(playback))
    socket.on("party:closed", (payload: { reason: string }) => {
      setRole(null)
      setCode(null)
      setMemberCount(1)
      onClosedRef.current?.(payload.reason)
    })
    socket.on("party:member-joined", () => setMemberCount((c) => c + 1))
    socket.on("party:member-left", () => setMemberCount((c) => Math.max(1, c - 1)))
    socket.on("party:error", (payload: { message: string }) => setError(payload.message))

    socketRef.current = socket
    return socket
  }, [])

  // Desconecta solo si llegó a crearse un socket (createParty/joinParty).
  useEffect(() => {
    return () => {
      socketRef.current?.disconnect()
      socketRef.current = null
    }
  }, [])

  const createParty = useCallback(async (contentId: string): Promise<string | null> => {
    setError(null)
    const socket = ensureSocket()
    return new Promise<string | null>((resolve) => {
      socket.emit("party:create", { contentId }, (ack: CreateAck) => {
        if (ack?.ok && ack.code) {
          setRole("host")
          setCode(ack.code)
          setMemberCount(1)
          resolve(ack.code)
        } else {
          setError(ack?.message || "No se pudo crear la Watch Party")
          resolve(null)
        }
      })
    })
  }, [ensureSocket])

  const joinParty = useCallback(async (joinCode: string): Promise<JoinAck | null> => {
    setError(null)
    const socket = ensureSocket()
    return new Promise<JoinAck | null>((resolve) => {
      socket.emit("party:join", { code: joinCode }, (ack: JoinAck) => {
        if (ack?.ok) {
          setRole("guest")
          setCode(joinCode.toUpperCase())
          resolve(ack)
        } else {
          setError(ack?.message || "No se pudo unir a la Watch Party")
          resolve(null)
        }
      })
    })
  }, [ensureSocket])

  const sendPlayback = useCallback((isPlaying: boolean, currentTimeSec: number) => {
    socketRef.current?.emit("host:playback", { isPlaying, currentTimeSec })
  }, [])

  const sendHeartbeat = useCallback((isPlaying: boolean, currentTimeSec: number) => {
    socketRef.current?.emit("host:heartbeat", { isPlaying, currentTimeSec })
  }, [])

  const endParty = useCallback(() => {
    socketRef.current?.emit("host:end")
    setRole(null)
    setCode(null)
    setMemberCount(1)
  }, [])

  return {
    role,
    code,
    memberCount,
    error,
    createParty,
    joinParty,
    sendPlayback,
    sendHeartbeat,
    endParty,
  }
}

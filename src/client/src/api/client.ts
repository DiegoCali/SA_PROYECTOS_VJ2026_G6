const API_BASE = import.meta.env.VITE_API_URL ?? ""

export async function apiGet<T>(path: string): Promise<T> {
  const token = (() => {
    try {
      return (
        JSON.parse(localStorage.getItem("quetxal-session") ?? "{}").token ?? ""
      )
    } catch {
      return ""
    }
  })()
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error(`API ${res.status}: ${path}`)
  return res.json() as Promise<T>
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const token = (() => {
    try {
      return (
        JSON.parse(localStorage.getItem("quetxal-session") ?? "{}").token ?? ""
      )
    } catch {
      return ""
    }
  })()
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`API ${res.status}: ${path}`)
  return res.json() as Promise<T>
}

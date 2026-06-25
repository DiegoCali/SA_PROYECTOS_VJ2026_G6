const rawApiGatewayUrl = import.meta.env.VITE_API_GATEWAY_URL?.trim() ?? ""

export const API_GATEWAY_URL = (rawApiGatewayUrl || "").replace(/\/$/, "")

function joinApiPath(path: string) {
  return `${API_GATEWAY_URL}${path.startsWith("/") ? path : `/${path}`}`
}

export const API_ROUTES = {
  health: "/api/health",
  auth: {
    register: "/api/auth/register",
    login: "/api/auth/login",
    logout: "/api/auth/logout",
    validateSession: "/api/auth/session/validate",
    updateCredentials: "/api/auth/credentials",
  },
  profiles: {
    list: "/api/profiles",
    create: "/api/profiles",
    update: (profileId: string) => `/api/profiles/${profileId}`,
    remove: (profileId: string) => `/api/profiles/${profileId}`,
    select: (profileId: string) => `/api/profiles/${profileId}/select`,
    parentalPin: (profileId: string) => `/api/profiles/${profileId}/parental-pin`,
  },
  subscriptions: {
    plans: "/api/plans",
    pay: "/api/subscriptions/pay",
    status: "/api/subscriptions/status",
    detail: "/api/subscriptions/detail",
    cancel: "/api/subscriptions/cancel",
    changePlan: "/api/subscriptions/change-plan",
  },
  ratings: {
    base: (contentId: number | string) => `/api/ratings/${contentId}`,
  },
  catalog: {
    search: "/api/search/content",
    genres: "/api/search/genres",
    filters: "/api/search/filters",
    detail: (id: string) => `/api/content/${id}`,
    parentalCheck: (id: string) => `/api/content/${id}/parental-check`,
  },
  history: {
    progress: (contentId: string) => `/api/history/progress/${contentId}`,
    recent: "/api/history/recent",
  },
  recommendations: "/api/recommendations",
  fx: {
    exchangeRate: (from: string, to: string) =>
      `/api/fx-service/exchange-rate/${from}/${to}`,
    multipleRates: "/api/fx-service/multiple-rates",
    convert: "/api/fx-service/convert",
  },
  download: {
    proxy: (url: string) => `/api/download/proxy?url=${encodeURIComponent(url)}`,
  },
} as const

export function buildApiUrl(path: string) {
  return joinApiPath(path)
}

// Keep the legacy VPS setting and the same-origin proxy as fallbacks.
export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '/api/v1'
).replace(/\/+$/, '')

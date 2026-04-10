'use client'

import { useAuthStore } from '@/stores/auth-store'

interface ApiOptions {
  headers?: Record<string, string>
  body?: unknown
  params?: Record<string, string>
}

class ApiError extends Error {
  status: number
  data: unknown

  constructor(status: number, message: string, data?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

function buildUrl(path: string, params?: Record<string, string>): string {
  const url = new URL(path, window.location.origin)
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      url.searchParams.set(key, value)
    })
  }
  return url.pathname + url.search
}

async function request<T>(
  method: string,
  path: string,
  options: ApiOptions = {}
): Promise<T> {
  const token = useAuthStore.getState().token

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...options.headers,
  }

  if (token && token !== 'cookie-auth') {
    headers['Authorization'] = `Bearer ${token}`
  }

  const config: RequestInit = {
    method,
    headers,
  }

  if (options.body && method !== 'GET') {
    config.body = JSON.stringify(options.body)
  }

  const url = buildUrl(path, options.params)

  const response = await fetch(url, config)
  const data = await response.json()

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data.error || data.message || 'Request failed',
      data
    )
  }

  return data as T
}

export async function apiGet<T>(
  path: string,
  params?: Record<string, string>
): Promise<T> {
  return request<T>('GET', path, { params })
}

export async function apiPost<T>(
  path: string,
  body?: unknown
): Promise<T> {
  return request<T>('POST', path, { body })
}

export async function apiPut<T>(
  path: string,
  body?: unknown
): Promise<T> {
  return request<T>('PUT', path, { body })
}

export async function apiDelete<T>(path: string): Promise<T> {
  return request<T>('DELETE', path)
}

export { ApiError }

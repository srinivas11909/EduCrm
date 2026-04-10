'use client'

import { useEffect } from 'react'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Global error:', error)
  }, [error])

  return (
    <html>
      <body>
        <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 px-4">
          <div className="max-w-md w-full space-y-6 text-center">
            <div className="space-y-2">
              <h1 className="text-4xl font-bold text-white">500</h1>
              <h2 className="text-xl font-semibold text-slate-200">Something went wrong!</h2>
              <p className="text-slate-400 text-sm">An unexpected error occurred. Our team has been notified.</p>
            </div>

            {error.message && (
              <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3">
                <p className="text-xs text-slate-400 font-mono break-words">{error.message}</p>
              </div>
            )}

            <div className="flex gap-3 justify-center">
              <button
                onClick={reset}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg transition-colors"
              >
                Try again
              </button>
              <a
                href="/"
                className="px-6 py-2.5 bg-slate-700 hover:bg-slate-600 text-white font-medium rounded-lg transition-colors"
              >
                Go home
              </a>
            </div>

            {process.env.NODE_ENV === 'development' && error.digest && (
              <p className="text-xs text-slate-500">Error digest: {error.digest}</p>
            )}
          </div>
        </div>
      </body>
    </html>
  )
}

export function LoadingSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col">
      {/* Header skeleton */}
      <header className="sticky top-0 z-40 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700">
        <div className="mx-auto max-w-7xl px-4 h-16">
          <div className="h-10 w-32 animate-pulse bg-gray-200 dark:bg-gray-700 rounded-lg" />
        </div>
      </header>

      <main className="flex-1 p-4">
        <div className="mx-auto max-w-3xl space-y-6">
          {/* Search skeleton */}
          <div className="card p-6 animate-pulse">
            <div className="h-10 w-3/4 bg-gray-200 dark:bg-gray-700 rounded mb-4" />
            <div className="space-y-3">
              <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded" />
              <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded" />
            </div>
          </div>

          {/* Favorites skeleton */}
          <div className="card p-6 animate-pulse">
            <div className="h-6 w-24 bg-gray-200 dark:bg-gray-700 rounded mb-4" />
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-20 bg-gray-200 dark:bg-gray-700 rounded flex items-center gap-4 p-3">
                  <div className="h-12 w-12 bg-gray-300 dark:bg-gray-600 rounded" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-3/4 bg-gray-300 dark:bg-gray-600 rounded" />
                    <div className="h-3 w-1/2 bg-gray-300 dark:bg-gray-600 rounded" />
                  </div>
                  <div className="h-10 w-20 bg-gray-300 dark:bg-gray-600 rounded" />
                </div>
              ))}
            </div>
          </div>

          {/* Schedule skeleton */}
          <div className="card animate-pulse">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <div className="h-6 w-40 bg-gray-200 dark:bg-gray-700 rounded" />
            </div>
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="px-4 py-3 flex items-center gap-4">
                  <div className="h-8 w-16 bg-gray-200 dark:bg-gray-700 rounded font-mono" />
                  <div className="flex-1 space-y-1">
                    <div className="h-3 w-40 bg-gray-200 dark:bg-gray-700 rounded" />
                    <div className="h-2 w-24 bg-gray-200 dark:bg-gray-700 rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
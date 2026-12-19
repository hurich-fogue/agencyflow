type SkeletonProps = { className?: string }

export function Skeleton({ className = '' }: SkeletonProps) {
  return <span className={`skeleton ${className}`} aria-hidden="true" />
}

export function DashboardSkeleton() {
  return (
    <div className="skeleton-dashboard" aria-label="Chargement du tableau de bord" role="status">
      <div className="humdash-stats grid gap-4 sm:grid-cols-2 lg:gap-6">
        {Array.from({ length: 4 }).map((_, index) => (
          <div className="card skeleton-stat" key={index}>
            <Skeleton className="skeleton-icon" />
            <Skeleton className="skeleton-line skeleton-line-sm" />
            <Skeleton className="skeleton-line skeleton-line-lg" />
            <Skeleton className="skeleton-line skeleton-line-md" />
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:mt-6 lg:gap-6 xl:grid-cols-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <div className="card skeleton-chart" key={index}>
            <Skeleton className="skeleton-line skeleton-line-md" />
            <Skeleton className="skeleton-line skeleton-line-sm" />
            <Skeleton className="skeleton-chart-area" />
          </div>
        ))}
      </div>
      <div className="card skeleton-table-card">
        <Skeleton className="skeleton-line skeleton-line-md" />
        <Skeleton className="skeleton-table-row" />
        <Skeleton className="skeleton-table-row" />
      </div>
      <span className="sr-only">Chargement des statistiques…</span>
    </div>
  )
}

export function TableSkeleton({ rows = 7 }: { rows?: number }) {
  return (
    <div className="table-card skeleton-table" role="status" aria-label="Chargement des données">
      <div className="table-toolbar">
        <Skeleton className="skeleton-line skeleton-line-md" />
        <Skeleton className="skeleton-search" />
      </div>
      {Array.from({ length: rows }).map((_, index) => (
        <div className="skeleton-table-row skeleton-resource-row" key={index}>
          {Array.from({ length: 5 }).map((__, column) => (
            <Skeleton className="skeleton-table-cell" key={column} />
          ))}
        </div>
      ))}
      <span className="sr-only">Chargement…</span>
    </div>
  )
}

export function NotificationsSkeleton() {
  return (
    <section className="notifications-card" role="status" aria-label="Chargement des notifications">
      {Array.from({ length: 5 }).map((_, index) => (
        <div className="notification-item" key={index}>
          <Skeleton className="skeleton-notification-icon" />
          <div className="notification-copy skeleton-notification-copy">
            <Skeleton className="skeleton-line skeleton-line-md" />
            <Skeleton className="skeleton-line skeleton-line-lg" />
            <Skeleton className="skeleton-line skeleton-line-sm" />
          </div>
        </div>
      ))}
    </section>
  )
}

export function MessagesSkeleton() {
  return (
    <section className="messaging-panel" role="status" aria-label="Chargement de la messagerie">
      <aside className="messaging-sidebar">
        {Array.from({ length: 6 }).map((_, index) => (
          <div className="skeleton-conversation" key={index}>
            <Skeleton className="skeleton-avatar" />
            <div className="skeleton-conversation-copy">
              <Skeleton className="skeleton-line skeleton-line-md" />
              <Skeleton className="skeleton-line skeleton-line-lg" />
            </div>
          </div>
        ))}
      </aside>
      <section className="messaging-chat skeleton-chat">
        <div className="messaging-chat-header"><Skeleton className="skeleton-avatar" /><Skeleton className="skeleton-line skeleton-line-md" /></div>
        <div className="messaging-message-list">
          <Skeleton className="skeleton-message skeleton-message-left" />
          <Skeleton className="skeleton-message skeleton-message-right" />
          <Skeleton className="skeleton-message skeleton-message-left" />
        </div>
      </section>
    </section>
  )
}

export function SuperAdminSkeleton() {
  return (
    <div role="status" aria-label="Chargement de l’administration">
      <div className="stats-grid platform-stats">
        {Array.from({ length: 6 }).map((_, index) => (
          <div className="stat-card" key={index}>
            <Skeleton className="skeleton-icon" />
            <Skeleton className="skeleton-line skeleton-line-sm" />
            <Skeleton className="skeleton-line skeleton-line-md" />
          </div>
        ))}
      </div>
      <TableSkeleton rows={5} />
    </div>
  )
}

export function BillingSkeleton() {
  return (
    <div className="plans-grid" role="status" aria-label="Chargement des offres">
      {Array.from({ length: 3 }).map((_, index) => (
        <div className="plan-card" key={index}>
          <Skeleton className="skeleton-line skeleton-line-md" />
          <Skeleton className="skeleton-line skeleton-line-lg" />
          <Skeleton className="skeleton-plan-lines" />
          <Skeleton className="skeleton-button" />
        </div>
      ))}
    </div>
  )
}

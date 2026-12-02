import { useEffect, useState, type JSX } from 'react'
import { fetchAdminStats } from '../api/client'
import { PageNav } from '../components/PageNav'
import { SiteFooter } from '../components/SiteFooter'
import type { AppRoute } from '../routing'
import type {
  ActionDayStat,
  AdminStatsResponse,
  HostDiskStatus,
  HostLoadStatus,
  HostStatusResponse,
  MeResponse,
} from '../types/invoice'

const LOW_FREE_RATIO: number = 0.1
const BYTES_IN_GIB: number = 1024 ** 3
const BYTES_IN_MIB: number = 1024 ** 2
const SECONDS_PER_DAY: number = 24 * 60 * 60
const SECONDS_PER_HOUR: number = 60 * 60
const SECONDS_PER_MINUTE: number = 60

type AdminStatsPageProps = {
  onNavigate: (route: AppRoute) => void
  session: MeResponse | null
  sessionReady: boolean
  onLogout: () => void
}

function packageTotal(days: ActionDayStat[]): number {
  return days.reduce((sum: number, day: ActionDayStat) => sum + day.accountant_package, 0)
}

function formatCount(value: number): string {
  return new Intl.NumberFormat('de-DE').format(value)
}

function formatVisitDate(value: string): string {
  const parsed: Date = new Date(`${value}T00:00:00`)
  return new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(parsed)
}

function formatBytes(value: number): string {
  const numberFormat: Intl.NumberFormat = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: value >= BYTES_IN_GIB ? 1 : 0,
    maximumFractionDigits: value >= BYTES_IN_GIB ? 1 : 0,
  })
  if (value >= BYTES_IN_GIB) {
    return `${numberFormat.format(value / BYTES_IN_GIB)} GB`
  }
  return `${numberFormat.format(value / BYTES_IN_MIB)} MB`
}

function formatLoad(load: HostLoadStatus): string {
  const numberFormat: Intl.NumberFormat = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${numberFormat.format(load.load_1m)} · ${numberFormat.format(load.load_5m)} · ${numberFormat.format(load.load_15m)}`
}

function dayLabel(days: number): string {
  return days === 1 ? 'Tag' : 'Tage'
}

function formatUptime(seconds: number): string {
  const total: number = Math.max(0, Math.floor(seconds))
  if (total < SECONDS_PER_MINUTE) {
    return `${total} Sek`
  }
  const days: number = Math.floor(total / SECONDS_PER_DAY)
  const hours: number = Math.floor((total % SECONDS_PER_DAY) / SECONDS_PER_HOUR)
  const minutes: number = Math.floor((total % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE)
  const parts: string[] = []
  if (days > 0) {
    parts.push(`${days} ${dayLabel(days)}`)
  }
  if (hours > 0) {
    parts.push(`${hours} Std`)
  }
  if (minutes > 0 && days === 0) {
    parts.push(`${minutes} Min`)
  }
  return parts.join(' ')
}

function formatCollectedAt(value: string): string {
  return new Intl.DateTimeFormat('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function diskTitle(disk: HostDiskStatus, diskCount: number): string {
  if (diskCount === 1) {
    return 'Speicher frei'
  }
  if (disk.label === 'history') {
    return 'Speicher Verlauf frei'
  }
  return 'Speicher Empfang frei'
}

function isLowDisk(disk: HostDiskStatus): boolean {
  if (disk.total_bytes <= 0) {
    return false
  }
  return disk.free_bytes / disk.total_bytes < LOW_FREE_RATIO
}

type HostStatusSectionProps = {
  host: HostStatusResponse | null
  ready: boolean
}

function HostStatusSection({ host, ready }: HostStatusSectionProps): JSX.Element {
  return (
    <section aria-labelledby="server-status-heading">
      <h2 id="server-status-heading">Server</h2>
      <p className="page__lead">Aktueller Stand, ohne Verlauf.</p>
      {!ready ? (
        <p className="status status--info" role="status">
          Serverdaten werden geladen…
        </p>
      ) : !host ? (
        <p className="status status--error" role="alert">
          Serverdaten sind nicht verfügbar.
        </p>
      ) : (
        <>
          <p className="stats-card__hint">Stand {formatCollectedAt(host.collected_at)} Uhr</p>
          <dl className="stats-summary">
            {host.disks.map((disk: HostDiskStatus) => (
              <div
                key={`${disk.label}-${disk.path}`}
                className={isLowDisk(disk) ? 'stats-card stats-card--warn' : 'stats-card'}
              >
                <dt>{diskTitle(disk, host.disks.length)}</dt>
                <dd>{formatBytes(disk.free_bytes)}</dd>
                <p className="stats-card__hint">
                  von {formatBytes(disk.total_bytes)}
                  {isLowDisk(disk) ? ' · Wenig frei' : ''}
                </p>
                <p className="stats-card__hint">{disk.path}</p>
              </div>
            ))}
            <div className="stats-card">
              <dt>Arbeitsspeicher frei</dt>
              <dd className={host.memory ? undefined : 'stats-card__value--compact'}>
                {host.memory ? formatBytes(host.memory.available_bytes) : 'nicht verfügbar'}
              </dd>
              <p className="stats-card__hint">
                {host.memory
                  ? `von ${formatBytes(host.memory.total_bytes)}`
                  : 'Auf diesem System nicht verfügbar.'}
              </p>
            </div>
            <div className="stats-card">
              <dt>Last</dt>
              <dd className="stats-card__value--compact">
                {host.load ? formatLoad(host.load) : 'nicht verfügbar'}
              </dd>
              <p className="stats-card__hint">
                {host.load
                  ? `1 / 5 / 15 Minuten, ${formatCount(host.cpu_count)} Kerne`
                  : 'Auf diesem System nicht verfügbar.'}
              </p>
            </div>
            <div className="stats-card">
              <dt>Laufzeit Server</dt>
              <dd className="stats-card__value--compact">
                {host.host_uptime_seconds === null
                  ? 'nicht verfügbar'
                  : formatUptime(host.host_uptime_seconds)}
              </dd>
            </div>
            <div className="stats-card">
              <dt>Laufzeit Prozess</dt>
              <dd className="stats-card__value--compact">
                {formatUptime(host.process_uptime_seconds)}
              </dd>
            </div>
          </dl>
        </>
      )}
    </section>
  )
}

export function AdminStatsPage({
  onNavigate,
  session,
  sessionReady,
  onLogout,
}: AdminStatsPageProps): JSX.Element {
  const [stats, setStats] = useState<AdminStatsResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!sessionReady || !session?.is_admin) {
      setStats(null)
      setError(null)
      return
    }
    let cancelled: boolean = false
    setError(null)
    void fetchAdminStats()
      .then((value: AdminStatsResponse) => {
        if (!cancelled) {
          setStats(value)
        }
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return
        }
        const text: string = err instanceof Error ? err.message : 'Statistik ist nicht verfügbar.'
        setError(text)
        setStats(null)
      })
    return () => {
      cancelled = true
    }
  }, [session, sessionReady])

  return (
    <main id="main-content" className="page page--legal" tabIndex={-1}>
      <header className="page__header">
        <div className="page__header-row">
          <button type="button" className="page__home" onClick={() => onNavigate('landing')}>
            Startseite
          </button>
          <PageNav onNavigate={onNavigate} session={session} onLogout={onLogout} />
        </div>
        <h1 tabIndex={-1}>Statistik</h1>
        <p className="page__lead">
          Besuche zählen jeden Browser einmal pro Tag, einschließlich Gäste ohne Konto. Gelesen und
          Steuerberater-Paket zählt der Server nur nach einer echten Prüfung oder einem echten ZIP.
          Seitenaufrufe kann derselbe Browser mehrfach auslösen. Ältere Tage bleiben bei 0, bis diese
          Zählung läuft.
        </p>
      </header>

      {!sessionReady ? (
        <p className="status status--info" role="status">
          Wird geladen…
        </p>
      ) : !session ? (
        <>
          <p className="status status--info" role="status">
            Bitte anmelden.
          </p>
          <button type="button" className="btn btn--primary" onClick={() => onNavigate('login')}>
            Anmelden
          </button>
        </>
      ) : !session.is_admin ? (
        <p className="status status--error" role="alert">
          Kein Zugriff.
        </p>
      ) : (
        <>
          <HostStatusSection host={stats?.host ?? null} ready={stats !== null} />
          {error ? (
            <p className="status status--error" role="alert">
              {error}
            </p>
          ) : !stats ? (
            <p className="status status--info" role="status">
              Wird geladen…
            </p>
          ) : (
            <>
              <dl className="stats-summary">
                <div className="stats-card">
                  <dt>Besuche heute</dt>
                  <dd>{formatCount(stats.visits_today)}</dd>
                </div>
                <div className="stats-card">
                  <dt>Rechnungen gelesen heute</dt>
                  <dd>{formatCount(stats.parses_today)}</dd>
                </div>
                <div className="stats-card">
                  <dt>Steuerberater-Pakete heute</dt>
                  <dd>{formatCount(stats.packages_today)}</dd>
                </div>
                <div className="stats-card">
                  <dt>Steuerberater-Pakete, 14 Tage</dt>
                  <dd>{formatCount(packageTotal(stats.actions_by_day))}</dd>
                </div>
                <div className="stats-card">
                  <dt>Personen mit Plus oder Team</dt>
                  <dd>{formatCount(stats.paid_plan_users)}</dd>
                </div>
              </dl>
              <h2>Aktionen pro Tag</h2>
              <div className="stats-table-wrap">
                <table className="stats-table">
                  <thead>
                    <tr>
                      <th scope="col">Datum</th>
                      <th className="num" scope="col">Besuche</th>
                      <th className="num" scope="col">Startseite</th>
                      <th className="num" scope="col">Empfang</th>
                      <th className="num" scope="col">Gelesen</th>
                      <th className="num" scope="col">Paket</th>
                      <th className="num" scope="col">Downloads</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.actions_by_day.map((day: ActionDayStat) => (
                      <tr key={day.event_date}>
                        <td>{formatVisitDate(day.event_date)}</td>
                        <td className="num">{formatCount(day.visitors)}</td>
                        <td className="num">{formatCount(day.landing)}</td>
                        <td className="num">{formatCount(day.upload)}</td>
                        <td className="num">{formatCount(day.parse_success)}</td>
                        <td className="num">{formatCount(day.accountant_package)}</td>
                        <td className="num">{formatCount(day.export)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
      <SiteFooter />
    </main>
  )
}

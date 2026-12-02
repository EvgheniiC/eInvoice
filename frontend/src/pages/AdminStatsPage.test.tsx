import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { fetchAdminStats } from '../api/client'
import type { AppRoute } from '../routing'
import { buildSession } from '../test/fixtures'
import type { AdminStatsResponse, HostStatusResponse } from '../types/invoice'
import { AdminStatsPage } from './AdminStatsPage'

vi.mock('../api/client', () => ({
  fetchAdminStats: vi.fn(),
}))

const host: HostStatusResponse = {
  disks: [
    {
      label: 'batch',
      path: '/var/lib/einvoice/batch-tmp',
      total_bytes: 40 * 1024 ** 3,
      free_bytes: 18 * 1024 ** 3,
      used_bytes: 22 * 1024 ** 3,
    },
    {
      label: 'history',
      path: '/mnt/history',
      total_bytes: 10 * 1024 ** 3,
      free_bytes: 512 * 1024 ** 2,
      used_bytes: 10 * 1024 ** 3 - 512 * 1024 ** 2,
    },
  ],
  memory: {
    total_bytes: 4 * 1024 ** 3,
    available_bytes: 1024 ** 3,
    used_bytes: 3 * 1024 ** 3,
  },
  load: { load_1m: 0.42, load_5m: 0.38, load_15m: 0.31 },
  cpu_count: 2,
  host_uptime_seconds: 90000,
  process_uptime_seconds: 120,
  collected_at: '2026-12-02T11:38:00.000Z',
}

const stats: AdminStatsResponse = {
  host,
  visits_today: 3,
  parses_today: 2,
  packages_today: 1,
  exports_today: 1,
  paid_plan_users: 2,
  visits_by_day: [{ visit_date: '2026-10-06', visitors: 3 }],
  actions_by_day: [
    {
      event_date: '2026-10-06',
      visitors: 3,
      landing: 4,
      upload: 3,
      parse_success: 2,
      accountant_package: 1,
      export: 1,
    },
  ],
}

describe('AdminStatsPage', (): void => {
  it('shows daily visits and paid-plan people to an administrator', async (): Promise<void> => {
    vi.mocked(fetchAdminStats).mockResolvedValue(stats)
    const user: UserEvent = userEvent.setup()
    const onNavigate: (route: AppRoute) => void = vi.fn()

    render(
      <AdminStatsPage
        onNavigate={onNavigate}
        session={buildSession({ email: 'admin@example.com', is_admin: true })}
        sessionReady={true}
        onLogout={vi.fn()}
      />,
    )

    expect(await screen.findByRole('heading', { name: 'Statistik' })).toBeInTheDocument()
    expect(screen.getByText('Besuche heute').parentElement).toHaveTextContent('3')
    expect(screen.getByText('Rechnungen gelesen heute').parentElement).toHaveTextContent('2')
    expect(screen.getByText('Steuerberater-Pakete heute').parentElement).toHaveTextContent('1')
    expect(screen.getByText('Personen mit Plus oder Team').parentElement).toHaveTextContent('2')
    expect(screen.getByRole('heading', { name: 'Server' })).toBeInTheDocument()
    expect(screen.getByText('Speicher Empfang frei').parentElement).toHaveTextContent('18,0 GB')
    expect(screen.getByText('Speicher Verlauf frei').parentElement).toHaveTextContent('Wenig frei')
    expect(screen.getByText('Arbeitsspeicher frei').parentElement).toHaveTextContent('1,0 GB')
    expect(screen.getByText('Last').parentElement).toHaveTextContent('0,42 · 0,38 · 0,31')
    expect(screen.getByText('Last').parentElement).toHaveTextContent('2 Kerne')
    expect(screen.getByText('Laufzeit Server').parentElement).toHaveTextContent('1 Tag 1 Std')
    expect(screen.getByText('Laufzeit Prozess').parentElement).toHaveTextContent('2 Min')
    expect(screen.getByRole('columnheader', { name: 'Paket' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: '06.10.2026' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Konto' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Statistik' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Startseite' }))
    expect(onNavigate).toHaveBeenCalledWith('landing')
  })

  it('hides the page from other accounts', (): void => {
    render(
      <AdminStatsPage
        onNavigate={vi.fn()}
        session={buildSession({ is_admin: false })}
        sessionReady={true}
        onLogout={vi.fn()}
      />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Kein Zugriff.')
    expect(screen.queryByRole('button', { name: 'Statistik' })).not.toBeInTheDocument()
    expect(fetchAdminStats).not.toHaveBeenCalled()
  })
})

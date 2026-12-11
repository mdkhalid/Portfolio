import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Clock, Mail, Download, Eye, PhoneCall, ShieldAlert, Lock, Briefcase, Trash2, RefreshCw } from 'lucide-react'

const PAGE_SIZE = 10

// 'important' is the default view: real visitor activity only, so the feed is
// not flooded by bot login-failure spam (still recorded server-side).
const FILTERS = [
  { key: 'important', label: 'Important', types: 'message,lead,resume_download' },
  { key: 'all', label: 'All', types: null },
  { key: 'failures', label: 'Failures', types: 'login_failed,account_locked' },
  { key: 'jobs', label: 'Jobs', types: 'jobs_fetched' },
]

export default function AnalyticsTab({ analytics, API, dark, now, showToast }) {
  const [filter, setFilter] = useState('important')
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [counts, setCounts] = useState(null)
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [loading, setLoading] = useState(false)
  const [confirmAction, setConfirmAction] = useState(null) // { kind: 'one'|'failures'|'all', item? }
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async (limitToUse) => {
    setLoading(true)
    try {
      const active = FILTERS.find((f) => f.key === filter)
      const params = { limit: limitToUse }
      if (active?.types) params.types = active.types
      const { data } = await API.get('/api/activity', { params })
      setItems(Array.isArray(data) ? data : data.items || [])
      setTotal(Array.isArray(data) ? data.length : data.total || 0)
      if (!Array.isArray(data)) setCounts(data.counts || null)
    } catch (err) {
      console.error(err)
      showToast?.('Failed to load activity', 'error')
    } finally {
      setLoading(false)
    }
  }, [API, filter, showToast])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(limit)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load])

  const handleShowMore = () => {
    const next = limit + PAGE_SIZE
    setLimit(next)
    load(next)
  }

  // Delete actions open a styled confirmation popup (no native alerts).
  const handleDelete = (item) => setConfirmAction({ kind: 'one', item })
  const handleClearFailures = () => { if (counts?.failures) setConfirmAction({ kind: 'failures' }) }
  const handleClearAll = () => { if (counts?.total) setConfirmAction({ kind: 'all' }) }

  const executeConfirm = async () => {
    if (!confirmAction) return
    setDeleting(true)
    try {
      if (confirmAction.kind === 'one') {
        await API.delete(`/api/activity/${confirmAction.item._id}`)
        showToast?.('Entry deleted')
      } else if (confirmAction.kind === 'failures') {
        const { data } = await API.delete('/api/activity', { params: { types: 'login_failed,account_locked' } })
        showToast?.(`Deleted ${data.deletedCount} failure entries`)
      } else {
        const { data } = await API.delete('/api/activity')
        showToast?.(`Deleted ${data.deletedCount} entries`)
      }
      setConfirmAction(null)
      load(limit)
    } catch (err) {
      console.error(err)
      showToast?.('Failed to delete. Please try again.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  const confirmContent = () => {
    if (!confirmAction) return null
    if (confirmAction.kind === 'one') return {
      icon: <Trash2 size={22} />,
      title: 'Delete this entry?',
      message: confirmAction.item.description,
      detail: 'This activity entry will be permanently removed.',
      confirmLabel: 'Delete',
    }
    if (confirmAction.kind === 'failures') return {
      icon: <ShieldAlert size={22} />,
      title: 'Clear failure entries?',
      message: `Delete all ${counts?.failures || 0} failed-login and lockout entries?`,
      detail: 'Important activity (messages, downloads, jobs) will not be affected.',
      confirmLabel: 'Clear failures',
    }
    return {
      icon: <Trash2 size={22} />,
      title: 'Clear all activity?',
      message: `Delete ALL ${counts?.total || 0} activity entries?`,
      detail: 'Your page-view stats (totals and 7-day chart) are not affected. This cannot be undone.',
      confirmLabel: 'Clear all',
    }
  }

  const formatTimeAgo = (date) => {
    const diff = now - new Date(date).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return 'Just now'
    if (mins < 60) return mins + 'm ago'
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return hrs + 'h ago'
    const days = Math.floor(hrs / 24)
    if (days < 7) return days + 'd ago'
    return new Date(date).toLocaleDateString()
  }

  const activityIcon = (type) => {
    switch (type) {
      case 'message': return <Mail size={16} className="text-blue-500" />
      case 'resume_download': return <Download size={16} className="text-emerald-500" />
      case 'page_view': return <Eye size={16} className="text-purple-500" />
      case 'lead': return <PhoneCall size={16} className="text-emerald-500" />
      case 'login_failed': return <ShieldAlert size={16} className="text-red-500" />
      case 'account_locked': return <Lock size={16} className="text-red-500" />
      case 'jobs_fetched': return <Briefcase size={16} className="text-amber-500" />
      default: return <Clock size={16} className="text-gray-400" />
    }
  }

  const countFor = (key) => counts?.[key] ?? (key === 'all' ? counts?.total : 0)
  const ghostBtn = 'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ' + (dark ? 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-700')
  const dangerBtn = 'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ' + (dark ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20' : 'bg-red-50 text-red-600 hover:bg-red-100')

  return (
    <div className="space-y-8">
      {/* Stats section */}
      {analytics && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div className={'p-6 rounded-xl border text-center ' + (dark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200')}>
              <div className="text-3xl font-bold bg-gradient-to-r from-blue-500 to-cyan-400 bg-clip-text text-transparent">{analytics.total}</div>
              <p className={'text-sm mt-1 ' + (dark ? 'text-gray-400' : 'text-gray-500')}>Total Page Views</p>
            </div>
            <div className={'p-6 rounded-xl border text-center ' + (dark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200')}>
              <div className="text-3xl font-bold bg-gradient-to-r from-emerald-500 to-teal-400 bg-clip-text text-transparent">{analytics.unique}</div>
              <p className={'text-sm mt-1 ' + (dark ? 'text-gray-400' : 'text-gray-500')}>Unique Visitors</p>
            </div>
          </div>
          <div>
            <h3 className="text-sm font-semibold mb-3 uppercase tracking-wider text-gray-400">Last 7 Days</h3>
            {(() => {
              const records = analytics.records || []
              const last7 = records.slice(0, 7).reverse() || []
              const maxViews = Math.max(...last7.map(r => r.pageViews), 1)
              return (
                <div className="flex items-end gap-2 h-32">
                  {last7.map(r => (
                    <div key={r.date} className="flex-1 flex flex-col items-center gap-1">
                      <div className={'w-full rounded-lg transition-all hover:opacity-80'} style={{ height: Math.max(4, (r.pageViews / maxViews) * 100) + '%', background: 'linear-gradient(to top, #3b82f6, #06b6d4)' }} />
                      <span className={'text-xs ' + (dark ? 'text-gray-500' : 'text-gray-400')}>{r.date.slice(5)}</span>
                      <span className={'text-xs font-medium ' + (dark ? 'text-gray-300' : 'text-gray-600')}>{r.pageViews}</span>
                    </div>
                  ))}
                </div>
              )
            })()}
          </div>
        </>
      )}

      {/* Activity Feed */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-gray-400" />
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Recent Activity</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!!counts?.failures && (
              <button onClick={handleClearFailures} disabled={loading} className={dangerBtn + ' disabled:opacity-50'}>
                <ShieldAlert size={13} /> Clear failures ({counts.failures})
              </button>
            )}
            {!!counts?.total && (
              <button onClick={handleClearAll} disabled={loading} className={dangerBtn + ' disabled:opacity-50'}>
                <Trash2 size={13} /> Clear all
              </button>
            )}
            <button onClick={() => load(limit)} disabled={loading} className={ghostBtn + ' disabled:opacity-50'}>
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
          </div>
        </div>

        {/* Filter chips with counts */}
        <div className="flex flex-wrap gap-2 mb-4">
          {FILTERS.map((f) => {
            const active = filter === f.key
            return (
              <button key={f.key} onClick={() => { setFilter(f.key); setLimit(PAGE_SIZE) }}
                className={'px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ' + (
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-lg shadow-blue-500/25'
                    : (dark ? 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white border border-gray-700' : 'bg-gray-100 text-gray-500 hover:bg-gray-200 border border-gray-200')
                )}>
                {f.label} <span className={active ? 'text-white/80' : 'opacity-70'}>({f.key === 'all' ? (counts?.total ?? 0) : countFor(f.key)})</span>
              </button>
            )
          })}
        </div>

        {loading && items.length === 0 ? (
          <p className={'text-sm ' + (dark ? 'text-gray-500' : 'text-gray-400')}>Loading activity…</p>
        ) : items.length === 0 ? (
          <p className={'text-sm ' + (dark ? 'text-gray-500' : 'text-gray-400')}>
            {filter === 'failures'
              ? 'No failed login attempts or lockouts recorded.'
              : filter === 'jobs'
                ? 'No job-fetch activity yet.'
                : 'No activity yet. Activities appear when visitors send messages or download resumes.'}
          </p>
        ) : (
          <>
            <div className="space-y-1">
              {items.map((a, i) => (
                <div key={a._id || i}
                  className={'flex items-start gap-3 px-4 py-3 rounded-xl transition-all ' + (dark ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50')}>
                  <div className={'p-2 rounded-lg flex-shrink-0 ' + (dark ? 'bg-gray-800' : 'bg-gray-100')}>
                    {activityIcon(a.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={'text-sm font-medium truncate ' + (dark ? 'text-gray-200' : 'text-gray-700')}>{a.description}</p>
                    <p className={'text-xs mt-0.5 ' + (dark ? 'text-gray-500' : 'text-gray-400')}>{formatTimeAgo(a.createdAt)}</p>
                  </div>
                  {(a.type === 'message' && a.metadata?.name) && (
                    <span className={'text-xs px-2 py-0.5 rounded-full flex-shrink-0 ' + (dark ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600')}>
                      {a.metadata.name}
                    </span>
                  )}
                  {(a.type === 'lead' && a.metadata?.phone) && (
                    <span className={'text-xs px-2 py-0.5 rounded-full flex-shrink-0 ' + (dark ? 'bg-emerald-500/10 text-emerald-400' : 'bg-emerald-50 text-emerald-600')}>
                      {a.metadata.phone}
                    </span>
                  )}
                  <button onClick={() => handleDelete(a)} title="Delete entry" aria-label="Delete entry"
                    className={'p-1.5 rounded-lg flex-shrink-0 transition-all cursor-pointer ' + (dark ? 'text-gray-500 hover:text-red-400 hover:bg-gray-700' : 'text-gray-400 hover:text-red-600 hover:bg-gray-100')}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            {items.length < total && (
              <button onClick={handleShowMore} disabled={loading}
                className={'w-full mt-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer disabled:opacity-50 ' + (dark ? 'bg-gray-800 text-gray-300 hover:bg-gray-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200')}>
                Show more — showing {items.length} of {total}
              </button>
            )}
          </>
        )}
      </div>

      {/* Delete confirmation popup */}
      <AnimatePresence>
        {confirmAction && (() => {
          const content = confirmContent()
          return (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
              onClick={() => !deleting && setConfirmAction(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 8 }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                onClick={(e) => e.stopPropagation()}
                className={'w-full max-w-sm rounded-2xl p-6 shadow-2xl border ' + (dark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200')}
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-red-500">
                  {content.icon}
                </div>
                <h3 className={'mt-4 text-center text-lg font-bold ' + (dark ? 'text-white' : 'text-gray-900')}>{content.title}</h3>
                <p className={'mt-2 text-center text-sm font-medium break-words ' + (dark ? 'text-gray-200' : 'text-gray-700')}>{content.message}</p>
                <p className={'mt-1.5 text-center text-xs ' + (dark ? 'text-gray-500' : 'text-gray-400')}>{content.detail}</p>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <button onClick={() => setConfirmAction(null)} disabled={deleting}
                    className={'px-4 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer disabled:opacity-50 border ' + (dark ? 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100')}>
                    Cancel
                  </button>
                  <button onClick={executeConfirm} disabled={deleting}
                    className="px-4 py-2.5 rounded-xl text-sm font-medium text-white bg-gradient-to-r from-red-600 to-rose-500 hover:from-red-700 hover:to-rose-600 transition-all shadow-lg shadow-red-500/25 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2">
                    <Trash2 size={15} /> {deleting ? 'Deleting…' : content.confirmLabel}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )
        })()}
      </AnimatePresence>
    </div>
  )
}

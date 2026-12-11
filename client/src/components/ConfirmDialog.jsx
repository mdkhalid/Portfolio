import { motion, AnimatePresence } from 'framer-motion'
import { Trash2 } from 'lucide-react'

/**
 * Shared styled confirmation popup (replaces native window.confirm alerts).
 * Render once per page/tab, toggle with `open`, execute on confirm.
 */
export default function ConfirmDialog({
  open,
  dark,
  icon,
  title,
  message,
  detail,
  confirmLabel = 'Delete',
  confirmIcon,
  cancelLabel = 'Cancel',
  busy = false,
  busyLabel = 'Working…',
  onCancel,
  onConfirm,
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => !busy && onCancel?.()}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className={'w-full max-w-sm rounded-2xl p-6 shadow-2xl border ' + (dark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200')}
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-red-500">
              {icon || <Trash2 size={22} />}
            </div>
            <h3 className={'mt-4 text-center text-lg font-bold ' + (dark ? 'text-white' : 'text-gray-900')}>{title}</h3>
            {message && (
              <p className={'mt-2 text-center text-sm font-medium break-words ' + (dark ? 'text-gray-200' : 'text-gray-700')}>{message}</p>
            )}
            {detail && (
              <p className={'mt-1.5 text-center text-xs ' + (dark ? 'text-gray-500' : 'text-gray-400')}>{detail}</p>
            )}
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button onClick={onCancel} disabled={busy}
                className={'px-4 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer disabled:opacity-50 border ' + (dark ? 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100')}>
                {cancelLabel}
              </button>
              <button onClick={onConfirm} disabled={busy}
                className="px-4 py-2.5 rounded-xl text-sm font-medium text-white bg-gradient-to-r from-red-600 to-rose-500 hover:from-red-700 hover:to-rose-600 transition-all shadow-lg shadow-red-500/25 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2">
                {confirmIcon} {busy ? busyLabel : confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

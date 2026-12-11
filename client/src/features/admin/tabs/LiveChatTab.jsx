import { useState } from 'react'
import ConfirmDialog from '../../../components/ConfirmDialog'
import { Users, MessageCircle, MessagesSquare, Send, PhoneOff } from 'lucide-react'

const AVATAR_GRADIENTS = [
  'from-emerald-500 to-teal-500',
  'from-violet-500 to-purple-600',
  'from-amber-500 to-orange-500',
  'from-sky-500 to-blue-600',
  'from-rose-500 to-pink-500',
  'from-teal-400 to-cyan-500',
]

const displayNameOf = (s) => s.displayName || s.visitorName || 'Guest'

function colorFor(session) {
  const seed = String(session.visitorId || session._id || '')
  let hash = 0
  for (let i = 0; i < seed.length; i++) hash += seed.charCodeAt(i)
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length]
}

function formatClock(date) {
  if (!date) return ''
  return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function Avatar({ session, selected, size = 'md' }) {
  const name = displayNameOf(session)
  const initial = (name.replace(/^Guest/i, 'G')[0] || '?').toUpperCase()
  return (
    <div
      className={`${size === 'md' ? 'w-9 h-9 text-sm' : 'w-7 h-7 text-xs'} rounded-full flex items-center justify-center font-bold text-white flex-shrink-0 shadow-md ${
        selected ? 'bg-white/25' : `bg-gradient-to-br ${colorFor(session)}`
      }`}
    >
      {initial}
    </div>
  )
}

export default function LiveChatTab({ dark, active = [], waiting = [], selected, messages = [], input, endRef, onSelect, onInputChange, onSend, onEnd, unread = {}, typing = {} }) {
  const glassCard = dark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200 shadow-sm'
  const [confirmEndFor, setConfirmEndFor] = useState(null) // session snapshot for the End Chat popup

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-[600px]">
      {/* Sidebar */}
      <div className="lg:w-80 flex-shrink-0 flex flex-col gap-3 overflow-y-auto">
        {/* Queue */}
        {waiting.length > 0 && (
          <div className={'p-3 rounded-xl border ' + glassCard}>
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1.5 mb-2">
              <Users size={14} /> Queue ({waiting.length})
            </h4>
            <div className="space-y-1.5">
              {waiting.map((s) => (
                <div key={s._id} className={'flex items-center gap-2.5 p-2 rounded-lg text-xs ' + (dark ? 'bg-gray-900' : 'bg-gray-50')}>
                  <Avatar session={s} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{displayNameOf(s)} <span className="opacity-60 font-mono">#{s.code || '—'}</span></p>
                    <p className="opacity-60 truncate">{[s.pagePath, formatClock(s.createdAt)].filter(Boolean).join(' · ')}</p>
                  </div>
                  <span className="text-amber-500 font-bold">#{s.queuePosition}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Active */}
        <div className={'flex-1 p-3 rounded-xl border overflow-y-auto ' + glassCard}>
          <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-500 flex items-center gap-1.5 mb-2">
            <MessageCircle size={14} /> Active ({active.length}/3)
          </h4>
          {active.length === 0 ? (
            <p className={'text-xs ' + (dark ? 'text-gray-500' : 'text-gray-400')}>No active chats</p>
          ) : (
            <div className="space-y-1.5">
              {active.map((s) => {
                const isSelected = selected?._id === s._id
                const unreadCount = !isSelected ? (unread[s._id] || 0) : 0
                return (
                  <button key={s._id} onClick={() => onSelect(s)}
                    className={'w-full text-left p-2.5 rounded-xl text-xs transition-all cursor-pointer ' + (
                      isSelected
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md'
                        : dark ? 'bg-gray-900 hover:bg-gray-700 text-gray-200' : 'bg-gray-50 hover:bg-gray-100 text-gray-700'
                    )}>
                    <div className="flex items-start gap-2.5">
                      <Avatar session={s} selected={isSelected} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold truncate">{displayNameOf(s)}</span>
                          <span className="flex items-center gap-1.5 flex-shrink-0">
                            {unreadCount > 0 && (
                              <span className="min-w-5 h-5 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center animate-pulse">
                                {unreadCount}
                              </span>
                            )}
                            <span className="opacity-70">{s.messageCount || 0} msgs</span>
                          </span>
                        </div>
                        {typing[s._id] ? (
                          <p className="truncate mt-0.5 font-medium text-emerald-500 animate-pulse">typing…</p>
                        ) : s.lastMessage ? (
                          <p className="truncate mt-0.5 opacity-70">{s.lastMessage.content}</p>
                        ) : null}
                        <p className="truncate mt-0.5 opacity-60 font-mono text-[10px]">
                          #{s.code || '—'}{s.pagePath ? ` · ${s.pagePath}` : ''} · {formatClock(s.startedAt || s.createdAt)}
                        </p>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className={'flex-1 flex flex-col rounded-xl border overflow-hidden ' + glassCard}>
        {!selected ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <MessagesSquare size={48} className="mx-auto mb-3 text-gray-400" />
              <p className={'text-sm ' + (dark ? 'text-gray-500' : 'text-gray-400')}>Select a chat to start responding</p>
            </div>
          </div>
        ) : (
          <>
            <div className={'flex items-center justify-between px-4 py-3 border-b ' + (dark ? 'border-gray-700' : 'border-gray-200')}>
              <div className="flex items-center gap-3 min-w-0">
                <Avatar session={selected} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-sm truncate">{displayNameOf(selected)}</h3>
                    {typing[selected._id] && (
                      <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-500">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> typing…
                      </span>
                    )}
                  </div>
                  <p className={'text-xs truncate ' + (dark ? 'text-gray-500' : 'text-gray-400')}>
                    {['#' + (selected.code || '—'), selected.pagePath ? `from ${selected.pagePath}` : '', formatClock(selected.startedAt || selected.createdAt)].filter(Boolean).join(' · ')}
                  </p>
                </div>
              </div>
              <button onClick={() => setConfirmEndFor(selected)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-red-400 hover:bg-red-500/10 transition-all cursor-pointer flex-shrink-0">
                End Chat
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 && (
                <p className={'text-center text-sm ' + (dark ? 'text-gray-500' : 'text-gray-400')}>No messages yet</p>
              )}
              {messages.map((msg, i) => (
                <div key={i} className={`flex items-start gap-2 ${msg.role === 'visitor' ? '' : 'flex-row-reverse'}`}>
                  <div className={'px-3 py-2 rounded-xl text-sm max-w-[80%] ' + (
                    msg.role === 'visitor'
                      ? dark ? 'bg-gray-900 text-gray-200' : 'bg-gray-100 text-gray-800'
                      : msg.role === 'admin'
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white'
                        : dark ? 'bg-gray-900 text-gray-400 italic' : 'bg-gray-100 text-gray-500 italic'
                  )}>
                    {msg.role === 'visitor' && <p className="text-[10px] font-semibold text-emerald-500 mb-0.5">{msg.name || displayNameOf(selected)}</p>}
                    {msg.content}
                  </div>
                </div>
              ))}
              <div ref={endRef} />
            </div>
            <div className={'p-3 border-t ' + (dark ? 'border-gray-700' : 'border-gray-200')}>
              <div className="flex items-end gap-2">
                <textarea value={input} onChange={(e) => onInputChange(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSend() } }}
                  placeholder={`Reply to ${displayNameOf(selected)}…`}
                  rows={1}
                  className={'flex-1 resize-none outline-none text-sm leading-relaxed py-2 px-3 rounded-xl border max-h-20 ' + (
                    dark ? 'bg-gray-900 border-gray-700 text-white placeholder-gray-500' : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400'
                  )} />
                <button onClick={onSend} disabled={!input.trim()}
                  className="p-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white hover:from-emerald-600 hover:to-teal-600 transition-all disabled:opacity-50 shadow-md cursor-pointer">
                  <Send size={18} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={!!confirmEndFor}
        dark={dark}
        icon={<PhoneOff size={22} />}
        title="End this chat?"
        message={confirmEndFor ? <>End the conversation with {displayNameOf(confirmEndFor)} <span className="font-mono opacity-70">#{confirmEndFor.code || '—'}</span>?</> : ''}
        detail="The visitor will be notified that the chat has ended, and the next queued visitor (if any) will be connected."
        confirmLabel="End Chat"
        confirmIcon={<PhoneOff size={15} />}
        onCancel={() => setConfirmEndFor(null)}
        onConfirm={() => { if (confirmEndFor) { onEnd(confirmEndFor._id); setConfirmEndFor(null) } }}
      />
    </div>
  )
}

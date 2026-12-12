import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'

const SECTIONS = [
  {
    title: 'What stays in your browser',
    body: [
      'This site uses browser storage (localStorage) only for functional preferences: your light/dark theme choice, your cookie-consent choice, and — if you start a live chat — the name you enter and a visitor identifier so the conversation can be resumed on your next visit.',
      'The admin area additionally uses a login session (a token in browser storage plus an httpOnly refresh cookie) to keep the signed-in owner logged in. No third-party tracking cookies are set by this site.',
    ],
  },
  {
    title: 'Analytics (hashed IPs, no raw IPs in analytics records)',
    body: [
      'Page views are counted per day. Your IP address is salted and SHA-256 hashed before it is stored, and only that hash is kept — together with the daily view count — to estimate unique visitors per day. Raw IP addresses are not stored in analytics records.',
      'Separately, a short activity log (only the most recent 500 entries are kept) records events such as resume downloads and contact-form submissions, and may include an IP address alongside the event.',
    ],
  },
  {
    title: 'Contact form and live chat',
    body: [
      'If you use the contact form, the name, email address, subject and message you submit are stored so the site owner can read and reply to them. Messages are kept in the dashboard inbox until the owner deletes them.',
      'Live-chat messages, and the name you enter in the chat widget, are stored as part of your chat session so the owner can reply. Clearing your browser storage removes the visitor identifier used to resume the conversation.',
    ],
  },
  {
    title: 'Resume checker uploads',
    body: [
      'Files you upload in the ATS resume checker are held in server memory only to compute your score. They are not written to disk by that endpoint.',
    ],
  },
  {
    title: 'Third-party services',
    body: [
      'Fonts are loaded from Google Fonts, so fetching them sends a standard request (including your IP address) to Google. Beyond that, this site does not sell data or share it with advertisers.',
    ],
  },
  {
    title: 'Your choices',
    body: [
      'You can decline or accept storage via the consent banner, and clear theme, chat and consent preferences at any time by clearing this site\'s data in your browser. To ask for a contact message or chat record to be deleted, use the contact form and mention the email address you used.',
    ],
  },
]

export default function PrivacyPage() {
  const { dark } = useTheme()

  return (
    <div className={`min-h-screen ${dark ? 'bg-gray-900 text-gray-100' : 'bg-gray-50 text-gray-900'} transition-colors duration-300`}>
      <Helmet>
        <title>Privacy Notes - Mohammad Khalid</title>
        <meta name="description" content="How this portfolio site handles analytics (hashed IPs), contact messages, live chat and browser storage." />
      </Helmet>

      <div className={`sticky top-0 z-10 backdrop-blur-sm border-b ${dark ? 'bg-gray-900/95 border-gray-700' : 'bg-white/95 border-gray-200'}`}>
        <div className="max-w-3xl mx-auto px-4 py-3">
          <Link
            to="/"
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer ${dark ? 'text-gray-300 hover:bg-gray-800' : 'text-gray-600 hover:bg-gray-100'}`}
          >
            <ArrowLeft size={18} /> Back
          </Link>
        </div>
      </div>

      <main className="max-w-3xl mx-auto px-4 py-10">
        <h1 className="text-3xl font-bold mb-2">Privacy Notes</h1>
        <p className={`text-sm mb-10 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>Last updated: 13 December 2026</p>

        <div className="space-y-8">
          {SECTIONS.map((section) => (
            <section key={section.title}>
              <h2 className="text-xl font-semibold mb-3">{section.title}</h2>
              {section.body.map((paragraph) => (
                <p key={paragraph.slice(0, 32)} className={`leading-relaxed mb-3 ${dark ? 'text-gray-300' : 'text-gray-700'}`}>
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>
      </main>
    </div>
  )
}

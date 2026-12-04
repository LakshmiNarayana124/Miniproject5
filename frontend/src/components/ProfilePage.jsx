import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import useLang from '../useLang'
import { t } from '../i18n'
import './ProfileSettings.css'

const PROFILE_SECTIONS = [
  { id: 'overview', icon: 'OV', label: 'Overview' },
  { id: 'personal', icon: 'ID', label: 'Personal information' },
  { id: 'account', icon: 'RL', label: 'Account & role' },
  { id: 'sessions', icon: 'SE', label: 'Session information' },
  { id: 'security', icon: 'SC', label: 'Security' },
  { id: 'activity', icon: 'AC', label: 'Activity' },
]

function Detail({ label, value, highlight = false, onCopy }) {
  return (
    <article className="ps-dash-detail">
      <div className="ps-dash-detail-copy">
        <span className="ps-label">{label}</span>
        <strong className={highlight ? 'ps-role' : ''}>{value || 'Not provided'}</strong>
      </div>
      {onCopy && value && (
        <button type="button" className="ps-copy-button" onClick={() => onCopy(value)}
          aria-label={`Copy ${label}`} title={`Copy ${label}`}>
          Copy
        </button>
      )}
    </article>
  )
}

export default function ProfilePage({ user, isDemoSession, onUserUpdated }) {
  const lang = useLang()
  const [active, setActive] = useState('overview')
  const displayName = user?.full_name || user?.username || (isDemoSession ? 'Demo User' : 'User')
  const role = user?.role || 'UNKNOWN'
  const email = user?.email || ''
  const username = user?.username || ''
  const [copyMessage, setCopyMessage] = useState('')
  const [editingName, setEditingName] = useState(false)
  const [editName, setEditName] = useState(user?.full_name || '')
  const [savingName, setSavingName] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileMessage, setProfileMessage] = useState('')

  const saveProfileName = async () => {
    const fullName = editName.trim()

    if (fullName.length < 2 || fullName.length > 100) {
      setProfileError('Full name must contain between 2 and 100 characters.')
      return
    }

    const token = sessionStorage.getItem('iw_token')
    if (!token || isDemoSession) {
      setProfileError('Profile editing requires an authenticated account.')
      return
    }

    setSavingName(true)
    setProfileError('')
    setProfileMessage('')

    try {
      const api = (import.meta.env.VITE_API_URL || 'http://localhost:8000')
        .replace(/\/+$/, '')

      const response = await fetch(`${api}/auth/me/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ full_name: fullName }),
      })

      const result = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(result.detail || 'Unable to save profile.')
      }

      if (!result.full_name) {
        throw new Error('The server returned an invalid profile response.')
      }

      onUserUpdated?.(result.full_name)
      setEditName(result.full_name)
      setEditingName(false)
      setProfileMessage('Full name updated successfully.')
    } catch (error) {
      setProfileError(error.message || 'Unable to save profile.')
    } finally {
      setSavingName(false)
    }
  }

  const copyValue = async (value) => {
    try {
      await navigator.clipboard.writeText(String(value))
      setCopyMessage('Copied to clipboard')
    } catch {
      setCopyMessage('Clipboard access is unavailable in this browser')
    }
  }

  const sectionTitle = useMemo(
    () => PROFILE_SECTIONS.find(item => item.id === active)?.label || 'Overview',
    [active]
  )

  const sessionValue = isDemoSession
    ? t('profile_offline_demo', lang)
    : t('profile_authenticated', lang)

  return (
    <main className="profile-settings-main ps-dashboard-page ps-profile-layout">
      <section className="ps-card ps-dashboard-card">
        <div className="ps-profile-cover" aria-hidden="true">
          <span className="ps-cover-mark">INTELLIWATCH / ACCOUNT CENTER</span>
        </div>

        <header className="ps-profile-hero ps-profile-hero-fixed">
          <div className="ps-avatar ps-profile-avatar" aria-hidden="true">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="ps-profile-identity">
            <span className="ps-eyebrow">INTELLIWATCH / ACCOUNT</span>
            <h1>{t('profile_title', lang)}</h1>
            <p>{displayName}</p>
          </div>
          <span className={`ps-profile-status ${isDemoSession ? 'is-demo' : 'is-active'}`}>
            <span className="ps-status-dot" />
            {isDemoSession ? 'Demo session' : 'Active session'}
          </span>
        </header>

        <div className="ps-dashboard-layout">
          <nav className="ps-dashboard-sidebar" aria-label="Profile sections">
            <span className="ps-sidebar-caption">YOUR ACCOUNT</span>
            {PROFILE_SECTIONS.map(item => (
              <button key={item.id} type="button"
                className={`ps-sidebar-link${active === item.id ? ' is-active' : ''}`}
                onClick={() => { setActive(item.id); setCopyMessage('') }}
                aria-current={active === item.id ? 'page' : undefined}>
                <span className="ps-sidebar-icon" aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
                <span className="ps-sidebar-chevron" aria-hidden="true">&#8250;</span>
              </button>
            ))}
            <Link className="ps-sidebar-utility" to="/settings">Open settings <span aria-hidden="true">&#8599;</span></Link>
          </nav>

          <section className="ps-dashboard-content" aria-live="polite">
            <div className="ps-dashboard-content-heading">
              <div>
                <span className="ps-eyebrow">ACCOUNT WORKSPACE</span>
                <h2>{sectionTitle}</h2>
              </div>
              <span className="ps-dashboard-chip">{role}</span>
            </div>

            {active === 'overview' && (
              <>
                <p className="ps-dashboard-intro">Your IntelliWatch account at a glance. Use the sections on the left to inspect account details and session information.</p>
                <div className="ps-dashboard-stat-grid">
                  <article className="ps-dashboard-stat"><span>ACCOUNT ROLE</span><strong>{role}</strong><small>Assigned application role</small></article>
                  <article className="ps-dashboard-stat"><span>SESSION TYPE</span><strong>{isDemoSession ? 'Offline demo' : 'Authenticated'}</strong><small>Current session context</small></article>
                  <article className="ps-dashboard-stat"><span>PROFILE FIELDS</span><strong>{[displayName, username, email].filter(Boolean).length}</strong><small>Available account fields</small></article>
                </div>
                <div className="ps-dashboard-callout"><strong>Account preferences</strong><p>Manage language, notification and accessibility preferences from the Settings section in your profile navigation.</p></div>
              </>
            )}

            {active === 'personal' && (
              <div className="ps-dashboard-detail-list">
                <article className="ps-dash-detail ps-profile-edit-card">
                  <div className="ps-dash-detail-copy">
                    <span className="ps-label">Full name</span>
                    {editingName ? (
                      <input
                        className="ps-profile-name-input"
                        value={editName}
                        onChange={event => setEditName(event.target.value)}
                        maxLength={100}
                        minLength={2}
                        required
                        aria-label="Full name"
                        autoComplete="name"
                      />
                    ) : (
                      <strong>{displayName}</strong>
                    )}
                  </div>

                  {!isDemoSession && !editingName && (
                    <button
                      type="button"
                      className="ps-control-button"
                      onClick={() => {
                        setEditName(user?.full_name || '')
                        setProfileError('')
                        setProfileMessage('')
                        setEditingName(true)
                      }}
                    >
                      <span aria-hidden="true">{'\u270E'}</span>
                      <span>Edit Information</span>
                    </button>
                  )}

                  {editingName && (
                    <div className="ps-profile-edit-actions">
                      <button
                        type="button"
                        className="ps-control-button"
                        disabled={savingName}
                        onClick={saveProfileName}
                      >
                        {savingName ? 'Saving...' : 'Save'}
                      </button>

                      <button
                        type="button"
                        className="ps-control-button ps-profile-cancel"
                        disabled={savingName}
                        onClick={() => {
                          setEditingName(false)
                          setEditName(user?.full_name || '')
                          setProfileError('')
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </article>

                <Detail label="Username" value={username} onCopy={copyValue} />
                <Detail label="Email address" value={email} onCopy={copyValue} />

                {profileError && (
                  <p className="ps-inline-feedback ps-profile-error" role="alert">
                    {profileError}
                  </p>
                )}

                {profileMessage && (
                  <p className="ps-inline-feedback" role="status">
                    {profileMessage}
                  </p>
                )}

                <p className="ps-dashboard-hint">
                  Only your full name is editable here. Username, email and assigned role are not changed by this form.
                </p>
              </div>
            )}

            {active === 'account' && (
              <div className="ps-dashboard-detail-list">
                <Detail label="Application" value="IntelliWatch" />
                <Detail label="Assigned role" value={role} highlight />
                <Detail label="Access model" value="Role-based application access" />
                <div className="ps-dashboard-callout"><strong>Role protection</strong><p>Account roles and permissions are controlled by the application's authenticated access system. This page does not grant or modify privileges.</p></div>
              </div>
            )}

            {active === 'sessions' && (
              <div className="ps-dashboard-detail-list">
                <Detail label="Current session" value={sessionValue} />
                <Detail label="Session status" value={isDemoSession ? 'Offline demo' : 'Signed in'} />
                <Detail label="Session management" value="Managed by IntelliWatch authentication" />
                <p className="ps-dashboard-hint">A full session history or device list is not exposed to this page, so no additional sessions are displayed.</p>
              </div>
            )}

            {active === 'security' && (
              <div className="ps-dashboard-detail-list">
                <div className="ps-dashboard-callout"><strong>Authentication is protected</strong><p>Sign-in, identity verification, role checks and session handling remain managed by IntelliWatch authentication. Profile controls do not bypass or change these protections.</p></div>
                <Detail label="Authentication context" value={isDemoSession ? 'Offline demo session' : 'Authenticated application session'} />
                <Detail label="Permission changes" value="Not available from the profile page" />

              </div>
            )}

            {active === 'activity' && (
              <div className="ps-dashboard-empty">
                <span className="ps-empty-icon" aria-hidden="true">{'\u21BB'}</span>
                <strong>Activity history is not connected</strong>
                <p>This account page does not currently receive an account activity feed. No activity records are fabricated or shown as real events.</p>
              </div>
            )}

            {copyMessage && <p className="ps-inline-feedback" role="status">{copyMessage}</p>}
          </section>
        </div>
      </section>
    </main>
  )
}
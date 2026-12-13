import { useEffect, useState } from 'react'
import useLang from '../useLang'
import { t, setLang, SUPPORTED_LANGUAGES } from '../i18n'
import './ProfileSettings.css'

const SETTINGS_SECTIONS = [
  { id: 'language', icon: '\u6587', label: 'Language & region' },
  { id: 'notifications', icon: '\u2667', label: 'Notifications' },
  { id: 'accessibility', icon: '\u25CE', label: 'Accessibility' },
  { id: 'workspace', icon: '\u25A6', label: 'Workspace' },
  { id: 'iot', icon: 'IW', label: 'Web–IoT resource profile' },
  { id: 'privacy', icon: '\u25C6', label: 'Privacy & security' },
  { id: 'about', icon: 'IW', label: 'About IntelliWatch' },
]

const readPreference = (key, fallback) => {
  try {
    const value = localStorage.getItem(key)
    return value === null ? fallback : JSON.parse(value)
  } catch {
    return fallback
  }
}

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '')

export default function SettingsPage({ token, user }) {
  const lang = useLang()
  const canManageResourceProfile = ['ADMIN', 'OPERATOR'].includes(user?.role)
  const [active, setActive] = useState('language')
  const [emailAlerts, setEmailAlerts] = useState(() => readPreference('iw_pref_email_alerts', false))
  const [inAppAlerts, setInAppAlerts] = useState(() => readPreference('iw_pref_in_app_alerts', true))
  const [fontScale, setFontScale] = useState(() => readPreference('iw_pref_font_scale', 'normal'))
  const [reducedMotion, setReducedMotion] = useState(() => readPreference('iw_pref_reduced_motion', false))
  const [savedMessage, setSavedMessage] = useState('')
  const [resourceProfile, setResourceProfile] = useState('light')
  const [resourceLoading, setResourceLoading] = useState(false)
  const [resourceError, setResourceError] = useState('')

  useEffect(() => {
    if (!token) return
    let cancelled = false
    fetch(`${API_BASE}/system/resource-profile`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
      .then(async response => {
        if (!response.ok) throw new Error('Resource profile could not be loaded.')
        return response.json()
      })
      .then(data => {
        if (!cancelled && ['light', 'medium'].includes(data.profile)) {
          setResourceProfile(data.profile)
        }
      })
      .catch(error => {
        if (!cancelled) setResourceError(error.message)
      })
    return () => { cancelled = true }
  }, [token])


  useEffect(() => {
    const root = document.documentElement
    root.dataset.iwFontScale = fontScale
    root.classList.toggle('iw-reduced-motion', reducedMotion)
    return () => {
      delete root.dataset.iwFontScale
      root.classList.remove('iw-reduced-motion')
    }
  }, [fontScale, reducedMotion])

  const saveResourceProfile = async (profile) => {
    if (!token || resourceLoading) return
    setResourceLoading(true)
    setResourceError('')
    try {
      const response = await fetch(`${API_BASE}/system/resource-profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ profile }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.detail || 'Could not save resource profile.')
      setResourceProfile(data.profile)
      window.dispatchEvent(new CustomEvent('intelliwatch-resource-profile-updated'))
      setSavedMessage('Web–IoT delivery profile saved.')
    } catch (error) {
      setResourceError(error.message || 'Could not save resource profile.')
    } finally {
      setResourceLoading(false)
    }
  }

  const update = (key, setter, value) => {
    setter(value)
    try {
      localStorage.setItem(key, JSON.stringify(value))
      setSavedMessage('Preference updated on this device.')
    } catch {
      setSavedMessage('Browser storage is unavailable; this preference may not persist.')
    }
  }

  return (
    <main className="profile-settings-main ps-dashboard-page ps-settings-layout">
      <section className="ps-card ps-dashboard-card ps-settings-dashboard">
        <header className="ps-settings-heading">
          <span className="ps-eyebrow">INTELLIWATCH / PREFERENCES</span>
          <h1>{t('settings_title', lang)}</h1>
          <p>{t('settings_preferences', lang)} Manage your language, alerts, accessibility and account privacy preferences.</p>
        </header>

        <div className="ps-dashboard-layout">
          <nav className="ps-dashboard-sidebar" aria-label="Settings sections">
            <span className="ps-sidebar-caption">PREFERENCES</span>
            {SETTINGS_SECTIONS.map(item => (
              <button key={item.id} type="button"
                className={`ps-sidebar-link${active === item.id ? ' is-active' : ''}`}
                onClick={() => { setActive(item.id); setSavedMessage('') }}
                aria-current={active === item.id ? 'page' : undefined}>
                <span className="ps-sidebar-icon" aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
                <span className="ps-sidebar-chevron" aria-hidden="true">{'\u203A'}</span>
              </button>
            ))}
          </nav>

          <section className="ps-dashboard-content" aria-live="polite">

            {active === 'language' && (
              <>
                <div className="ps-dashboard-content-heading"><div><span className="ps-eyebrow">LOCALIZATION</span><h2>Language</h2></div></div>
                <p className="ps-dashboard-intro">Choose the language used by IntelliWatch. The selection is saved by the existing language system.</p>
                <div className="ps-language-grid">
                  {SUPPORTED_LANGUAGES.map(item => (
                    <button key={item.code} type="button"
                      className={`ps-language-option${lang === item.code ? ' is-selected' : ''}`}
                      onClick={() => { setLang(item.code); setSavedMessage(`Language changed to ${item.name}.`) }}
                      aria-pressed={lang === item.code}>
                      <span className="ps-language-code">{item.label}</span>
                      <strong>{item.name}</strong>
                      <span className="ps-language-check" aria-hidden="true">{lang === item.code ? '\u2713' : '+'}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {active === 'notifications' && (
              <>
                <div className="ps-dashboard-content-heading"><div><span className="ps-eyebrow">ALERT PREFERENCES</span><h2>Notifications</h2></div></div>
                <p className="ps-dashboard-intro">These are local preference switches only. They do not enable email delivery or browser push services unless those services are separately connected.</p>
                <label className="ps-toggle-row"><span><strong>Email alert preference</strong><small>Remember whether you prefer email alerts.</small></span><input type="checkbox" checked={emailAlerts} onChange={event => update('iw_pref_email_alerts', setEmailAlerts, event.target.checked)} /></label>
                <label className="ps-toggle-row"><span><strong>In-app alert preference</strong><small>Remember whether you prefer in-app alert indicators.</small></span><input type="checkbox" checked={inAppAlerts} onChange={event => update('iw_pref_in_app_alerts', setInAppAlerts, event.target.checked)} /></label>
              </>
            )}

            {active === 'accessibility' && (
              <>
                <div className="ps-dashboard-content-heading"><div><span className="ps-eyebrow">READABILITY & MOTION</span><h2>Accessibility</h2></div></div>
                <div className="ps-preference-card ps-accessibility-card">
                  <div className="ps-preference-copy"><strong>Interface text size</strong><p>Adjust the overall interface text scale on this device.</p></div>
                  <select value={fontScale} onChange={event => update('iw_pref_font_scale', setFontScale, event.target.value)} aria-label="Interface text size">
                    <option value="normal">Default</option><option value="large">Large</option><option value="larger">Extra large</option>
                  </select>
                </div>
                <label className="ps-toggle-row"><span><strong>Reduce motion</strong><small>Reduce non-essential interface transitions and animations.</small></span><input type="checkbox" checked={reducedMotion} onChange={event => update('iw_pref_reduced_motion', setReducedMotion, event.target.checked)} /></label>
                <p className="ps-dashboard-hint">Accessibility preferences are applied locally in this browser.</p>
              </>
            )}

            {active === 'workspace' && (
              <>
                <div className="ps-dashboard-content-heading"><div><span className="ps-eyebrow">APPLICATION</span><h2>Workspace</h2></div></div>
                <div className="ps-dashboard-stat-grid">
                  <article className="ps-dashboard-stat"><span>APPLICATION</span><strong>IntelliWatch</strong><small>Workspace name</small></article>
                  <article className="ps-dashboard-stat"><span>PLATFORM</span><strong>Monitoring</strong><small>Real-Time Monitoring & Decision Support</small></article>
                </div>
                <div className="ps-dashboard-callout"><strong>Environment information</strong><p>Runtime and deployment details are not exposed as editable preferences on this page.</p></div>
              </>
            )}

            {active === 'privacy' && (
              <>
                <div className="ps-dashboard-content-heading"><div><span className="ps-eyebrow">ACCOUNT PROTECTION</span><h2>Privacy & security</h2></div></div>
                <div className="ps-dashboard-callout"><strong>Authentication and access control</strong><p>IntelliWatch continues to manage identity verification, session handling and role-based permissions through its existing secure authentication flow.</p></div>
                <div className="ps-dashboard-detail-list">
                  <Detail label="Role management" value="Managed by authorized application controls" />
                  <Detail label="Credential management" value="Handled by the configured authentication provider" />
                  <Detail label="Local preferences" value="Stored in this browser when storage is available" />
                </div>
                <p className="ps-dashboard-hint">This page does not expose password changes, token revocation or account deletion because those operations are not connected to this settings component.</p>
              </>
            )}

            {active === 'iot' && (
              <>
                <div className="ps-dashboard-content-heading"><div><span className="ps-eyebrow">WEB / IOT DELIVERY</span><h2>Resource profile</h2></div></div>
                <p className="ps-dashboard-intro">Choose how frequently IntelliWatch refreshes non-critical status updates and uses HTTP fallback polling. Light reduces web-delivery traffic; Medium retains the current delivery cadence.</p>
                <div className="iw-resource-profile-grid">
                  <button type="button" className={`iw-resource-profile${resourceProfile === 'light' ? ' is-selected' : ''}`} onClick={() => saveResourceProfile('light')} disabled={resourceLoading || !token || !canManageResourceProfile} aria-pressed={resourceProfile === 'light'}>
                    <strong>Light</strong><span>Lower non-critical delivery overhead</span><small>Status refresh: 10 seconds · Fallback: 5 seconds</small>
                  </button>
                  <button type="button" className={`iw-resource-profile${resourceProfile === 'medium' ? ' is-selected' : ''}`} onClick={() => saveResourceProfile('medium')} disabled={resourceLoading || !token || !canManageResourceProfile} aria-pressed={resourceProfile === 'medium'}>
                    <strong>Medium</strong><span>More responsive status updates</span><small>Status refresh: 5 seconds · Fallback: 3 seconds</small>
                  </button>
                </div>
                <p className="ps-dashboard-intro">Safety boundary: this setting does not change physical sensor sampling, edge inference, device polling, safety thresholds, control signals or critical-event handling. It is a Web–IoT delivery profile, not a certified Raspberry Pi performance governor.</p>
                {resourceError && <p className="iw-resource-error" role="alert">{resourceError}</p>}
                {!canManageResourceProfile && <p className="ps-dashboard-intro">Your role has read-only access to this setting. Contact an administrator or operator to change it.</p>}
                {resourceLoading && <p role="status">Saving resource profile…</p>}
              </>
            )}

            {active === 'about' && (
              <>
                <div className="ps-dashboard-content-heading">
                  <div><span className="ps-eyebrow">SYSTEM INFORMATION</span><h2>About IntelliWatch</h2></div>
                </div>
                <div className="ps-dashboard-stat-grid">
                  <article className="ps-dashboard-stat">
                    <span>APPLICATION</span>
                    <strong>IntelliWatch</strong>
                    <small>Real-Time Monitoring & Decision Support</small>
                  </article>
                  <article className="ps-dashboard-stat">
                    <span>PLATFORM</span>
                    <strong>Equipment intelligence</strong>
                    <small>Monitoring, anomaly detection and decision support</small>
                  </article>
                </div>
                <div className="ps-dashboard-callout">
                  <strong>About this workspace</strong>
                  <p>IntelliWatch provides monitoring and decision-support capabilities. Actual features depend on the connected services, configured equipment and current session mode.</p>
                </div>
              </>
            )}

            {savedMessage && <p className="ps-inline-feedback" role="status">{savedMessage}</p>}
          </section>
        </div>
      </section>
    </main>
  )
}

function Detail({ label, value }) {
  return <article className="ps-dash-detail"><div className="ps-dash-detail-copy"><span className="ps-label">{label}</span><strong>{value}</strong></div></article>
}

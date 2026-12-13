
import { useState, useEffect, useRef } from 'react'
import './LoginPage.css'
import IntelliWatchLogo from './IntelliWatchLogo'
import { getFirebaseAuth, FIREBASE_ENABLED } from '../firebaseConfig'

const API = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).trim().replace(/\/+$/, '')

const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true'

const DEMO_TOKEN = 'demo-offline'
const INTERNET_CHECK_URL =
  import.meta.env.VITE_INTERNET_CHECK_URL ||
  'https://www.gstatic.com/generate_204'

const AVAILABILITY_TIMEOUT_MS = 3500

// ─────────────────────────────────────────────────────────────────────────────
// 1. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function isBrowserOnline() {
  return typeof navigator === 'undefined' || navigator.onLine
}


const LOGIN_ICON_MAP = {
  user: "user.png",
  success: "mark.png",
  name: "user.png",
  lock: "reset-password.png",
  key: "password.png",
  ticket: "report.png",
  warning: "warning.png",
  operator: "bar-graph.png",
  engineer: "wrench.png",
  admin: "security-shield.png",
  phone: "users.png",
  otp: "notification.png",
  dashboard: "brain.png",
  analytics: "search.png",
  label: "report.png",
  reports: "history.png",
  control: "settings.png",
  maintenance: "plug.png",
  calibration: "lab.png",
  monitoring: "iot.png",
  roleTab: "optimization.png",
  phone: "phone.png",
};

function LoginPngIcon({ name, size = 18, className = "" }) {
  const file = LOGIN_ICON_MAP[name];
  if (!file) return null;

  return (
    <img
      src={`/icons/ui/${file}`}
      alt=""
      aria-hidden="true"
      className={className}
      style={{
        width: size,
        height: size,
        objectFit: "contain",
        display: "inline-block",
        verticalAlign: "middle",
      }}
    />
  );
}
function getLoginErrorMessage(data, fallback) {
  if (typeof data?.detail === 'string' && data.detail.trim()) {
    return data.detail
  }

  if (Array.isArray(data?.detail)) {
    const messages = data.detail
      .map(item => item?.msg)
      .filter(message => typeof message === 'string')

    if (messages.length > 0) {
      return messages.join('; ')
    }
  }

  if (
    data?.detail &&
    typeof data.detail === 'object' &&
    typeof data.detail.message === 'string'
  ) {
    return data.detail.message
  }

  if (typeof data?.message === 'string' && data.message.trim()) {
    return data.message
  }

  return fallback
}

function saveSession(token, user) {
  if (
    typeof token !== 'string' ||
    !token.trim() ||
    !user ||
    typeof user !== 'object'
  ) {
    throw new Error('Invalid authentication session.')
  }

  const serializedUser = JSON.stringify(user)

  try {
    sessionStorage.setItem('iw_token', token)
    sessionStorage.setItem('iw_user', serializedUser)
  } catch (error) {
    // Do not leave an incomplete session behind.
    try {
      sessionStorage.removeItem('iw_token')
      sessionStorage.removeItem('iw_user')
    } catch (cleanupError) {
      console.warn(
        '[IntelliWatch] Session cleanup failed:',
        cleanupError
      )
    }

    throw error
  }
}

function clearSavedSession() {
  try {
    sessionStorage.removeItem('iw_token')
    sessionStorage.removeItem('iw_user')
  } catch (error) {
    console.warn(
      '[IntelliWatch] Unable to clear stored session:',
      error
    )
  }
}


// ─────────────────────────────────────────────────────────────────────────────
// 2. CONNECTION DETECTION
//
// Online mode requires BOTH:
//   1. Internet connectivity.
//   2. IntelliWatch backend availability.
//
// If either is unavailable, the application enters demo fallback mode.
// ─────────────────────────────────────────────────────────────────────────────

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController()

  const timeout = setTimeout(
    () => controller.abort(),
    AVAILABILITY_TIMEOUT_MS
  )

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timeout)
  }
}

async function checkInternetAvailability() {
  if (!isBrowserOnline()) return false

  try {
    await fetchWithTimeout(INTERNET_CHECK_URL, {
      method: 'GET',
      mode: 'no-cors',
      cache: 'no-store',
    })

    return true
  } catch {
    return false
  }
}

async function checkBackendAvailability() {
  try {
    const response = await fetchWithTimeout(
      `${API}/auth/registration-status`,
      {
        method: 'GET',
        cache: 'no-store',
      }
    )

    if (!response.ok) {
      return {
        available: false,
        registrationEnabled: false,
      }
    }

    const data = await response.json()

    return {
      available: true,
      registrationEnabled: !!data.registration_enabled,
    }
  } catch {
    return {
      available: false,
      registrationEnabled: false,
    }
  }
}

async function detectAvailability() {
  const [internetAvailable, backend] = await Promise.all([
    checkInternetAvailability(),
    checkBackendAvailability(),
  ])

  return {
    checked: true,
    internetAvailable,
    backendAvailable: backend.available,
    onlineMode: backend.available,
    registrationEnabled: backend.registrationEnabled,
  }
}


// ─────────────────────────────────────────────────────────────────────────────
// 3. PASSWORD VISIBILITY ICON
// ─────────────────────────────────────────────────────────────────────────────

function PasswordVisibilityIcon({ visible, size = 18 }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {visible ? (
        <>
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2 2 0 002.8 2.8" />
          <path d="M9.9 5.2A10.8 10.8 0 0112 5c6.4 0 10 7 10 7a15.5 15.5 0 01-3.1 3.8" />
          <path d="M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10.5 10.5 0 004-.8" />
        </>
      ) : (
        <>
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  )
}


// ─────────────────────────────────────────────────────────────────────────────
// 4. PASSWORD STRENGTH
// ─────────────────────────────────────────────────────────────────────────────

function PasswordStrength({ password }) {
  if (!password) return null

  const score = [
    password.length >= 12,
    /[A-Z]/.test(password),
    /[a-z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length

  const labels = ['', 'Very Weak', 'Weak', 'Fair', 'Strong', 'Very Strong']
  const colors = ['', '#ef4444', '#f59e0b', '#eab308', '#22c55e', '#10b981']

  return (
    <div className="pw-strength">
      <div className="pw-bars">
        {[1, 2, 3, 4, 5].map(i => (
          <div
            key={i}
            className="pw-bar"
            style={{
              background: i <= score ? colors[score] : '#252837',
            }}
          />
        ))}
      </div>

      <span className="pw-label" style={{ color: colors[score] }}>
        {labels[score]}
      </span>
    </div>
  )
}


// ─────────────────────────────────────────────────────────────────────────────
// 5. ADMIN REGISTER MODAL
// ─────────────────────────────────────────────────────────────────────────────

function AdminApplicationModal({ onClose }) {
  const [username, setUsername] = useState('')
  const [fullName, setFullName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!username.trim() || !fullName.trim()) {
      setError('Please enter your username and full name.')
      return
    }

    if (!FIREBASE_ENABLED) {
      setError('Firebase authentication is not configured.')
      return
    }

    setLoading(true)
    try {
      const fb = await getFirebaseAuth()
      if (!fb) {
        setError('Firebase could not initialise.')
        return
      }

      const { auth, GoogleAuthProvider, signInWithPopup } = fb
      await auth.authStateReady()

      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })
      const result = await signInWithPopup(auth, provider)
      const idToken = await result.user.getIdToken()

      const response = await fetch(`${API}/auth/admin-application`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_token: idToken,
          username: username.trim(),
          full_name: fullName.trim(),
        }),
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(getLoginErrorMessage(data, 'Admin application submission failed.'))
        return
      }

      setSuccess(true)
    } catch (err) {
      console.error('[IntelliWatch] Admin application failed:', err)
      setError(
        err?.code === 'auth/popup-closed-by-user'
          ? 'Google sign-in was cancelled.'
          : 'Unable to submit your application. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">Apply for Admin Approval</span>
          <button className="modal-close" onClick={onClose} aria-label="Close" type="button">
            &times;
          </button>
        </div>

        {success ? (
          <div className="modal-success">
            <span className="modal-success-icon"><LoginPngIcon name="success" size={28} /></span>
            <p>Your administrator application has been submitted.</p>
            <p className="modal-success-sub">
              Your application is awaiting approval from an existing administrator.
            </p>
            <button type="button" className="login-btn" onClick={onClose}>
              Close
            </button>
          </div>
        ) : (
          <form className="login-form" onSubmit={handleSubmit}>
            <div className="modal-notice">
              Admin access requires approval. Verify your identity using Google.
            </div>

            <div className="login-field">
              <label className="login-label">Username</label>
              <input
                className="login-input"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Choose a username"
                autoComplete="username"
                required
              />
            </div>

            <div className="login-field">
              <label className="login-label">Full Name</label>
              <input
                className="login-input"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="Enter your full name"
                autoComplete="name"
                required
              />
            </div>

            {error && <div className="modal-notice modal-notice--error">{error}</div>}

            <button type="submit" className="login-btn" disabled={loading}>
              {loading ? 'Submitting...' : 'Continue with Google & Apply'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
function AdminRegisterModal({ onClose, onDone }) {
  const [form, setForm] = useState({
    username: '',
    full_name: '',
    password: '',
    confirmPw: '',
    invite_token: '',
  })

  const [showPw, setShowPw] = useState(false)
  const [showConfirmPw, setShowConfirmPw] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (
      !form.username.trim() ||
      !form.full_name.trim() ||
      !form.password ||
      !form.invite_token.trim()
    ) {
      setError('Please fill in all required fields.')
      return
    }

    if (form.password.length < 12) {
      setError('Password must be at least 12 characters long.')
      return
    }

    if (form.password !== form.confirmPw) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)

    try {
      const r = await fetch(`${API}/auth/register-admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: form.username.trim(),
          full_name: form.full_name.trim(),
          password: form.password,
          invite_token: form.invite_token.trim(),
        }),
      })

      const d = await r.json().catch(() => ({}))

      if (!r.ok) {
        setError(
          getLoginErrorMessage(d, 'Admin registration failed.')
        )
        return
      }

      setSuccess(d.invited_by || '—')
    } catch (error) {
      console.error(
        '[IntelliWatch] Admin registration failed:',
        error
      )

      setError('Unable to connect to the server. Please try again.')
    } finally {
      setLoading(false)
    }
  }




  return (
    <div className="modal-overlay">
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">Admin Registration</span>

          <button
            className="modal-close"
            onClick={onClose}
            aria-label="Close"
            type="button"
          >
            &times;
          </button>
        </div>

        {success ? (
          <div className="modal-success">
            <span className="modal-success-icon"><LoginPngIcon name="success" size={28} /></span>

            <p>
              Administrator account created by <strong>{success}</strong>.
            </p>

            <p className="modal-success-sub">
              You can now sign in using your administrator credentials.
            </p>

            <button className="login-btn" onClick={onDone} type="button">
              Done
            </button>
          </div>
        ) : (
          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <div className="modal-notice">
              Administrator registration requires a valid invitation token.
            </div>

            <div className="login-form-row">
              <div className="login-field">
                <label className="login-label" htmlFor="ar-user">
                  Username
                </label>

                <div className="login-input-wrap">
                  <span className="login-input-icon"><LoginPngIcon name="user" size={18} /></span>

                  <input
                    id="ar-user"
                    className="login-input"
                    type="text"
                    placeholder="Choose a username"
                    value={form.username}
                    onChange={e =>
                      setForm(f => ({ ...f, username: e.target.value }))
                    }
                    autoComplete="off"
                    disabled={loading}
                    spellCheck={false}
                  />
                </div>
              </div>

              <div className="login-field">
                <label className="login-label" htmlFor="ar-name">
                  Full Name
                </label>

                <div className="login-input-wrap">
                  <span className="login-input-icon"><LoginPngIcon name="name" size={18} /></span>

                  <input
                    id="ar-name"
                    className="login-input"
                    type="text"
                    placeholder="Enter your full name"
                    value={form.full_name}
                    onChange={e =>
                      setForm(f => ({ ...f, full_name: e.target.value }))
                    }
                    autoComplete="off"
                    disabled={loading}
                  />
                </div>
              </div>
            </div>

            <div className="login-field">
              <label className="login-label" htmlFor="ar-pw">
                Password{' '}
                <span className="login-label-hint">
                  (Minimum 12 characters)
                </span>
              </label>

              <div className="login-input-wrap">
                <span className="login-input-icon"><LoginPngIcon name="lock" size={18} /></span>

                <input
                  id="ar-pw"
                  className="login-input"
                  type={showPw ? 'text' : 'password'}
                  placeholder="Create a strong password"
                  value={form.password}
                  onChange={e =>
                    setForm(f => ({ ...f, password: e.target.value }))
                  }
                  autoComplete="new-password"
                  disabled={loading}
                />

                <button
                  type="button"
                  className="login-eye-btn"
                  onClick={() => setShowPw(v => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  <PasswordVisibilityIcon visible={showPw} />
                </button>
              </div>

              <PasswordStrength password={form.password} />
            </div>

            <div className="login-field">
              <label className="login-label" htmlFor="ar-pw2">
                Confirm Password
              </label>

              <div className="login-input-wrap">
                <span className="login-input-icon"><LoginPngIcon name="lock" size={18} /></span>

                <input
                  id="ar-pw2"
                  className="login-input"
                  type={showConfirmPw ? 'text' : 'password'}
                  placeholder="Re-enter your password"
                  value={form.confirmPw}
                  onChange={e =>
                    setForm(f => ({ ...f, confirmPw: e.target.value }))
                  }
                  autoComplete="new-password"
                  disabled={loading}
                />
                <button
                  type="button"
                  className="login-eye-btn"
                  onClick={() => setShowConfirmPw(v => !v)}
                  aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                >
                  <PasswordVisibilityIcon visible={showConfirmPw} />
                </button>
              </div>

              {form.confirmPw && form.password !== form.confirmPw && (
                <span className="login-field-err">
                  Passwords do not match.
                </span>
              )}
            </div>

            <div className="login-field">
              <label className="login-label" htmlFor="ar-tok">
                Invitation Token
              </label>

              <div className="login-input-wrap">
                <span className="login-input-icon"><LoginPngIcon name="key" size={18} /></span>

                <input
                  id="ar-tok"
                  className="login-input"
                  type="text"
                  placeholder="Enter invitation token"
                  value={form.invite_token}
                  onChange={e =>
                    setForm(f => ({ ...f, invite_token: e.target.value }))
                  }
                  autoComplete="off"
                  disabled={loading}
                  spellCheck={false}
                />
              </div>
            </div>

            {error && <div className="login-error"><LoginPngIcon name="warning" size={17} /> {error}</div>}

            <button
              className="login-btn login-btn--admin-purple"
              type="submit"
              disabled={loading || form.password !== form.confirmPw}
            >
              {loading ? (
                <span className="login-spinner" />
              ) : (
                'Create Administrator Account'
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}


// ─────────────────────────────────────────────────────────────────────────────
// 6. FORGOT PASSWORD MODAL
// ─────────────────────────────────────────────────────────────────────────────

function ForgotModal({ onClose }) {
  const [step, setStep] = useState('request')
  const [username, setUsername] = useState('')
  const [token, setToken] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  async function handleRequest(e) {
    e.preventDefault()
    setError('')

    if (!username.trim()) {
      setError('Please enter your username.')
      return
    }

    setLoading(true)

    try {
      const r = await fetch(`${API}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim() }),
      })

      const d = await r.json().catch(() => ({}))

      if (!r.ok) {
        setError(
          getLoginErrorMessage(d, 'Unable to process your request.')
        )
        return
      }

      if (d.reset_token) {
        setInfo(
          `Reset Token: ${d.reset_token}\n\nKeep this token secure and use it to reset your password.`
        )
      } else {
        setInfo(d.note || d.message || '')
      }

      setStep('reset')
    } catch (error) {
      console.error(
        '[IntelliWatch] Password-reset request failed:',
        error
      )

      setError('Unable to connect to the server. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleReset(e) {
    e.preventDefault()
    setError('')

    if (!token.trim()) {
      setError('Please enter the reset token.')
      return
    }

    if (newPw.length < 12) {
      setError('Password must be at least 12 characters long.')
      return
    }

    if (newPw !== confirmPw) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)

    try {
      const r = await fetch(`${API}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: token.trim(),
          new_password: newPw,
        }),
      })

      const d = await r.json().catch(() => ({}))

      if (!r.ok) {
        setError(
          getLoginErrorMessage(d, 'Password reset failed.')
        )
        return
      }

      setDone(true)
    } catch (error) {
      console.error(
        '[IntelliWatch] Password reset failed:',
        error
      )

      setError('Unable to connect to the server. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">Reset Password</span>

          <button
            className="modal-close"
            onClick={onClose}
            aria-label="Close"
            type="button"
          >
            &times;
          </button>
        </div>

        {done ? (
          <div className="modal-success">
            <span className="modal-success-icon"><LoginPngIcon name="success" size={28} /></span>
            <p>Your password has been updated successfully.</p>

            <button
              className="login-btn"
              onClick={onClose}
              style={{ marginTop: 12 }}
              type="button"
            >
              Done
            </button>
          </div>
        ) : step === 'request' ? (
          <form className="login-form" onSubmit={handleRequest} noValidate>
            <p className="login-fp-desc">
              Enter your username to request a password reset.
            </p>

            <div className="login-field">
              <label className="login-label" htmlFor="fp-u">
                Username
              </label>

              <div className="login-input-wrap">
                <span className="login-input-icon"><LoginPngIcon name="user" size={18} /></span>

                <input
                  id="fp-u"
                  className="login-input"
                  type="text"
                  placeholder="Enter your username"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  disabled={loading}
                  spellCheck={false}
                />
              </div>
            </div>

            {error && <div className="login-error"><LoginPngIcon name="warning" size={17} /> {error}</div>}
            {info && <div className="login-info">{info}</div>}

            <button className="login-btn" type="submit" disabled={loading}>
              {loading ? (
                <span className="login-spinner" />
              ) : (
                'Get Reset Token'
              )}
            </button>
          </form>
        ) : (
          <form className="login-form" onSubmit={handleReset} noValidate>
            {info && (
              <div className="login-info login-info--token">
                <pre>{info}</pre>
              </div>
            )}

            <div className="login-field">
              <label className="login-label" htmlFor="fp-tok">
                Reset Token
              </label>

              <div className="login-input-wrap">
                <span className="login-input-icon"><LoginPngIcon name="ticket" size={18} /></span>

                <input
                  id="fp-tok"
                  className="login-input"
                  type="text"
                  placeholder="Paste your reset token"
                  value={token}
                  onChange={e => setToken(e.target.value)}
                  disabled={loading}
                  spellCheck={false}
                />
              </div>
            </div>

            <div className="login-field">
              <label className="login-label" htmlFor="fp-pw">
                New Password
              </label>

              <div className="login-input-wrap">
                <span className="login-input-icon"><LoginPngIcon name="lock" size={18} /></span>

                <input
                  id="fp-pw"
                  className="login-input"
                  type={showPw ? 'text' : 'password'}
                  placeholder="Enter your new password"
                  value={newPw}
                  onChange={e => setNewPw(e.target.value)}
                  autoComplete="new-password"
                  disabled={loading}
                />

                <button
                  type="button"
                  className="login-eye-btn"
                  onClick={() => setShowPw(v => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  <PasswordVisibilityIcon visible={showPw} />
                </button>
              </div>

              <PasswordStrength password={newPw} />
            </div>

            <div className="login-field">
              <label className="login-label" htmlFor="fp-pw2">
                Confirm Password
              </label>

              <div className="login-input-wrap">
                <span className="login-input-icon"><LoginPngIcon name="lock" size={18} /></span>

                <input
                  id="fp-pw2"
                  className="login-input"
                  type={showPw ? 'text' : 'password'}
                  placeholder="Re-enter your password"
                  value={confirmPw}
                  onChange={e => setConfirmPw(e.target.value)}
                  autoComplete="new-password"
                  disabled={loading}
                />
              </div>

              {confirmPw && newPw !== confirmPw && (
                <span className="login-field-err">
                  Passwords do not match.
                </span>
              )}
            </div>

            {error && <div className="login-error"><LoginPngIcon name="warning" size={17} /> {error}</div>}

            <button
              className="login-btn"
              type="submit"
              disabled={loading || newPw !== confirmPw}
            >
              {loading ? (
                <span className="login-spinner" />
              ) : (
                'Set New Password'
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}


// ─────────────────────────────────────────────────────────────────────────────
// 7. ROLE-SPECIFIC REGISTER MODAL
// ─────────────────────────────────────────────────────────────────────────────

function RoleRegisterModal({ role, onClose }) {
  const isOp = role === 'OPERATOR'

  const title = isOp
    ? 'Operator Registration'
    : 'Maintenance Engineer Registration'

  const success = isOp
    ? 'Operator account created successfully.'
    : 'Maintenance Engineer account created successfully.'

  const button = isOp
    ? 'Create Operator Account'
    : 'Create Engineer Account'

  const accent = isOp ? '#38bdf8' : '#34d399'
  const accentBg = isOp ? '#0369a114' : '#06522214'
  const accentBdr = isOp ? '#0369a155' : '#06522255'

  const [form, setForm] = useState({
    username: '',
    full_name: '',
    password: '',
    confirmPw: '',
  })

  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [firebaseMethod, setFirebaseMethod] = useState('google')
  const [regPhone, setRegPhone] = useState('')
  const [regOtp, setRegOtp] = useState('')
  const [regConfirm, setRegConfirm] = useState(null)
  const [regOtpSent, setRegOtpSent] = useState(false)
  const regRecaptchaRef = useRef(null)
  const [regRecaptcha, setRegRecaptcha] = useState(null)



  async function firebaseRegister(firebaseUser) {
    if (!form.username.trim() || !form.full_name.trim()) {
      throw new Error('Enter username and full name before registering.')
    }

    const token = await firebaseUser.getIdToken()
    const response = await fetch(`${API}/auth/firebase-register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id_token: token,
        username: form.username.trim(),
        full_name: form.full_name.trim(),
        role,
      }),
    })

    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw new Error(getLoginErrorMessage(data, 'Firebase registration failed.'))
    }
    setDone(true)
  }

  async function handleGoogleRegister() {
    setError('')
    if (!FIREBASE_ENABLED) {
      setError('Firebase is not configured.')
      return
    }
    if (!form.username.trim() || !form.full_name.trim()) {
      setError('Enter username and full name before registering.')
      return
    }

    setLoading(true)
    try {
      const fb = await getFirebaseAuth()
      if (!fb) throw new Error('Firebase could not initialise.')
      const { auth, GoogleAuthProvider, signInWithPopup } = fb
      await auth.authStateReady()
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })
      const result = await signInWithPopup(auth, provider)
      await firebaseRegister(result.user)
    } catch (err) {
      if (err.code !== 'auth/popup-closed-by-user' &&
          err.code !== 'auth/cancelled-popup-request') {
        setError(err.message || 'Google registration failed.')
      }
    } finally {
      setLoading(false)
    }
  }

  async function handleRegistrationOtp() {
    setError('')
    if (!form.username.trim() || !form.full_name.trim()) {
      setError('Enter username and full name before registering.')
      return
    }
    if (!regPhone.trim()) {
      setError('Enter a phone number including country code.')
      return
    }
    if (!FIREBASE_ENABLED) {
      setError('Firebase is not configured.')
      return
    }

    setLoading(true)
    try {
      const fb = await getFirebaseAuth()
      if (!fb) throw new Error('Firebase could not initialise.')
      const { auth, RecaptchaVerifier, signInWithPhoneNumber } = fb

      if (!regRecaptcha) {
        const verifier = new RecaptchaVerifier(
          auth,
          regRecaptchaRef.current,
          { size: 'invisible' }
        )
        setRegRecaptcha(verifier)
        const result = await signInWithPhoneNumber(auth, regPhone.trim(), verifier)
        setRegConfirm(result)
      } else {
        const result = await signInWithPhoneNumber(auth, regPhone.trim(), regRecaptcha)
        setRegConfirm(result)
      }
      setRegOtpSent(true)
    } catch (err) {
      setError(err.message || 'Could not send OTP.')
      if (regRecaptcha) {
        try { regRecaptcha.clear() } catch {}
      }
      setRegRecaptcha(null)
    } finally {
      setLoading(false)
    }
  }

  async function handleRegistrationVerify() {
    setError('')
    if (!regConfirm || !regOtp.trim()) {
      setError('Enter the OTP.')
      return
    }

    setLoading(true)
    try {
      const credential = await regConfirm.confirm(regOtp.trim())
      await firebaseRegister(credential.user)
    } catch (err) {
      setError(err.message || 'OTP verification or registration failed.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (
      !form.username.trim() ||
      !form.full_name.trim() ||
      !form.password
    ) {
      setError('Please fill in all required fields.')
      return
    }

    if (form.password.length < 12) {
      setError('Password must be at least 12 characters long.')
      return
    }

    if (form.password !== form.confirmPw) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)

    try {
      const r = await fetch(`${API}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: form.username.trim(),
          full_name: form.full_name.trim(),
          password: form.password,
          role,
        }),
      })

      const d = await r.json().catch(() => ({}))

      if (!r.ok) {
        setError(
          getLoginErrorMessage(d, 'Registration failed.')
        )
        return
      }

      setDone(true)
    } catch (error) {
      console.error(
        '[IntelliWatch] User registration failed:',
        error
      )

      setError('Unable to connect to the server. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title" style={{ color: accent }}>
            {title}
          </span>

          <button
            className="modal-close"
            onClick={onClose}
            aria-label="Close"
            type="button"
          >
            &times;
          </button>
        </div>

        {done ? (
          <div className="modal-success">
            <span className="modal-success-icon">
              {isOp ? <LoginPngIcon name="operator" size={28} /> : <LoginPngIcon name="engineer" size={28} />}
            </span>

            <p style={{ color: accent }}>
              {success}
            </p>

            <button
              className="login-btn"
              style={{
                background: `linear-gradient(135deg,${accent},${isOp ? '#0369a1' : '#065f46'})`,
              }}
              onClick={onClose}
              type="button"
            >
              Sign In
            </button>
          </div>
        ) : (
          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <div
              className="modal-notice"
              style={{
                background: accentBg,
                borderColor: accentBdr,
                color: accent,
              }}
            >
              Account registration requires a reachable IntelliWatch server.
            </div>

            <div className="login-field">
              <label className="login-label">Register with Firebase</label>
              <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                <button type="button" className="login-extra-btn"
                  disabled={loading}
                  onClick={() => setFirebaseMethod('google')}>
                  Google
                </button>
                <button type="button" className="login-extra-btn"
                  disabled={loading}
                  onClick={() => setFirebaseMethod('phone')}>
                  Phone OTP
                </button>
              </div>
            </div>

            {firebaseMethod === 'google' && (
              <button type="button" className="login-btn"
                disabled={loading}
                onClick={handleGoogleRegister}>
                {loading ? <span className="login-spinner" /> : 'Register with Google'}
              </button>
            )}

            {firebaseMethod === 'phone' && (
              <div className="login-field">
                <label className="login-label" htmlFor="firebase-reg-phone">
                  Phone Number (include country code)
                </label>
                <input id="firebase-reg-phone" className="login-input"
                  type="tel" placeholder="+91XXXXXXXXXX"
                  value={regPhone} disabled={loading || regOtpSent}
                  onChange={e => setRegPhone(e.target.value)} />

                {!regOtpSent ? (
                  <button type="button" className="login-btn"
                    disabled={loading} onClick={handleRegistrationOtp}>
                    {loading ? <span className="login-spinner" /> : 'Send OTP'}
                  </button>
                ) : (
                  <>
                    <label className="login-label" htmlFor="firebase-reg-otp">
                      Verification OTP
                    </label>
                    <input id="firebase-reg-otp" className="login-input"
                      inputMode="numeric" autoComplete="one-time-code"
                      placeholder="Enter OTP" value={regOtp}
                      disabled={loading}
                      onChange={e => setRegOtp(e.target.value)} />
                    <button type="button" className="login-btn"
                      disabled={loading} onClick={handleRegistrationVerify}>
                      {loading ? <span className="login-spinner" /> : 'Verify & Register'}
                    </button>
                  </>
                )}
                <div ref={regRecaptchaRef} />
              </div>
            )}

            <div className="login-form-row">
              <div className="login-field">
                <label className="login-label" htmlFor="rg-u">
                  Username
                </label>

                <div className="login-input-wrap">
                  <span className="login-input-icon"><LoginPngIcon name="user" size={18} /></span>

                  <input
                    id="rg-u"
                    className="login-input"
                    type="text"
                    placeholder="Choose a username"
                    value={form.username}
                    onChange={e =>
                      setForm(f => ({ ...f, username: e.target.value }))
                    }
                    autoComplete="off"
                    disabled={loading}
                    spellCheck={false}
                  />
                </div>
              </div>

              <div className="login-field">
                <label className="login-label" htmlFor="rg-n">
                  Full Name
                </label>

                <div className="login-input-wrap">
                  <span className="login-input-icon"><LoginPngIcon name="name" size={18} /></span>

                  <input
                    id="rg-n"
                    className="login-input"
                    type="text"
                    placeholder="Enter your full name"
                    value={form.full_name}
                    onChange={e =>
                      setForm(f => ({ ...f, full_name: e.target.value }))
                    }
                    autoComplete="off"
                    disabled={loading}
                  />
                </div>
              </div>
            </div>

            <div className="login-field">
              <label className="login-label" htmlFor="rg-pw">
                Password{' '}
                <span className="login-label-hint">
                  (Minimum 12 characters)
                </span>
              </label>

              <div className="login-input-wrap">
                <span className="login-input-icon"><LoginPngIcon name="lock" size={18} /></span>

                <input
                  id="rg-pw"
                  className="login-input"
                  type={showPw ? 'text' : 'password'}
                  placeholder="Create a strong password"
                  value={form.password}
                  onChange={e =>
                    setForm(f => ({ ...f, password: e.target.value }))
                  }
                  autoComplete="new-password"
                  disabled={loading}
                />

                <button
                  type="button"
                  className="login-eye-btn"
                  onClick={() => setShowPw(v => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  <PasswordVisibilityIcon visible={showPw} />
                </button>
              </div>

              <PasswordStrength password={form.password} />
            </div>

            <div className="login-field">
              <label className="login-label" htmlFor="rg-pw2">
                Confirm Password
              </label>

              <div className="login-input-wrap">
                <span className="login-input-icon"><LoginPngIcon name="lock" size={18} /></span>

                <input
                  id="rg-pw2"
                  className="login-input"
                  type={showPw ? 'text' : 'password'}
                  placeholder="Re-enter your password"
                  value={form.confirmPw}
                  onChange={e =>
                    setForm(f => ({ ...f, confirmPw: e.target.value }))
                  }
                  autoComplete="new-password"
                  disabled={loading}
                />
              </div>

              {form.confirmPw && form.password !== form.confirmPw && (
                <span className="login-field-err">
                  Passwords do not match.
                </span>
              )}
            </div>

            {error && <div className="login-error"><LoginPngIcon name="warning" size={17} /> {error}</div>}

            <button
              className="login-btn"
              type="submit"
              style={{
                background: `linear-gradient(135deg,${accent},${isOp ? '#0369a1' : '#065f46'})`,
                boxShadow: `0 4px 20px ${accent}30`,
              }}
              disabled={loading || form.password !== form.confirmPw}
            >
              {loading ? (
                <span className="login-spinner" />
              ) : (
                button
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}


// ─────────────────────────────────────────────────────────────────────────────
// 8. CREATE ACCOUNT VIEW
// ─────────────────────────────────────────────────────────────────────────────

function CreateAccountView({ onBackToLogin }) {
  const [modal, setModal] = useState(null)

  const roles = [
    {
      role: 'OPERATOR',
      title: 'Operator Account',
      desc: 'For personnel responsible for monitoring equipment and reviewing alerts.',
      btn: 'Create Operator Account',
      icon: 'operator',
      accent: '#38bdf8',
      accentBg: '#0369a114',
      accentBdr: '#0369a155',
      accentGlow: '#0369a130',
      features: [
        { icon: 'monitoring', text: 'Real-time sensor monitoring' },
        { icon: 'analytics', text: 'Anomaly analysis dashboards' },
        { icon: 'label', text: 'Label submission for ML training' },
        { icon: 'reports', text: 'Alert log and trend reports' },
      ],
    },
    {
      role: 'MAINTENANCE_ENGINEER',
      title: 'Maintenance Engineer Account',
      desc: 'For personnel responsible for equipment maintenance and calibration.',
      btn: 'Create Engineer Account',
      icon: 'engineer',
      accent: '#34d399',
      accentBg: '#06522214',
      accentBdr: '#06522255',
      accentGlow: '#06522230',
      features: [
        { icon: 'control', text: 'Equipment control commands' },
        { icon: 'maintenance', text: 'Maintenance dispatch and ACK' },
        { icon: 'calibration', text: 'Sensor calibration access' },
        { icon: 'operator', text: 'Full anomaly and alert access' },
      ],
    },
  ]

  return (
    <div className="login-root">
      <div className="login-bg login-industrial-bg" aria-hidden="true">
        <div className="industrial-grid" />
        <div className="industrial-labels">
          <span>VIBRATION</span>
          <span>LIVE TELEMETRY</span>
          <span>CURRENT · A</span>
          <span>TEMP · °C</span>
          <span>IoT SENSOR</span>
          <span>AI ANALYTICS</span>
        </div>
      </div>

      <div className="create-account-wrap">
        <div className="create-account-header">
          <span className="login-eye" aria-hidden="true">
              <IntelliWatchLogo size={28} />
            </span>

          <div>
            <h1 className="login-title">
              Create Your Account
            </h1>

            <p className="login-sub">
              Choose the account type that matches your role.
            </p>
          </div>
        </div>

        <div className="role-cards-grid">
          {roles.map(r => (
            <div
              key={r.role}
              className="role-card"
              style={{
                '--role-accent': r.accent,
                '--role-bg': r.accentBg,
                '--role-border': r.accentBdr,
                '--role-glow': r.accentGlow,
              }}
            >
              <div className="role-card-top">
                <span className="role-card-icon">
                  <LoginPngIcon name={r.icon} size={24} />
                </span>

                <h2 className="role-card-title">
                  {r.title}
                </h2>

                <p className="role-card-desc">
                  {r.desc}
                </p>
              </div>

              <ul
                className="role-card-features"
                aria-label="Included features"
              >
                {r.features.map(f => (
                  <li key={f.text} className="role-card-feature">
                    <span className="role-card-feature-icon">
                      <LoginPngIcon name={f.icon} size={18} />
                    </span>

                    <span className="role-card-feature-text">
                      {f.text}
                    </span>
                  </li>
                ))}
              </ul>

              <button
                className="role-card-btn"
                style={{
                  background: `linear-gradient(135deg, ${r.accent}, ${r.role === 'OPERATOR' ? '#0369a1' : '#065f46'})`,
                  boxShadow: `0 4px 22px ${r.accentGlow}`,
                }}
                onClick={() => setModal(r.role)}
                aria-label={r.btn}
                type="button"
              >
                {r.btn}
              </button>
            </div>
          ))}
        </div>

        <div className="create-account-footer">
          <span className="login-hint">
            Already have an account?
          </span>

          <button
            type="button"
            className="login-extra-btn create-account-back"
            onClick={onBackToLogin}
          >
            ← Back to Sign In
          </button>
        </div>
      </div>

      {modal && (
        <RoleRegisterModal
          role={modal}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  )
}


// ─────────────────────────────────────────────────────────────────────────────
// 9. MAIN LOGIN PAGE
// ─────────────────────────────────────────────────────────────────────────────

export default function LoginPage({ onLogin }) {
  useEffect(() => {
    try {
      localStorage.removeItem('iw_saved_accounts')
    } catch (error) {
      console.warn('[IntelliWatch] Legacy saved-account history could not be cleared:', error)
    }
  }, [])

  const [mode, setMode] = useState('operator')
  const [view, setView] = useState('login')
  const [activeRole, setActiveRole] = useState('OPERATOR')

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)

  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [modal, setModal] = useState(null)

  // Sign-in method: 'password' | 'google' | 'phone'
  const [signMethod, setSignMethod] = useState('password')
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [confirmResult, setConfirmResult] = useState(null)
  const recaptchaContainerRef = useRef(null)

  const [availability, setAvailability] = useState({
    checked: false,
    internetAvailable: false,
    backendAvailable: false,
    onlineMode: false,
    registrationEnabled: false,
  })

  const onlineMode = availability.onlineMode
  const regEnabled =
    onlineMode && availability.registrationEnabled


  // ==================================================
  // AUTOMATIC AVAILABILITY DETECTION
  // ==================================================

  useEffect(() => {
    let cancelled = false

    async function updateAvailability() {
      const result = await detectAvailability()

      if (!cancelled) {
        setAvailability(result)

        if (result.backendAvailable && result.registrationEnabled === false) {
          setView('login')
        }
      }
    }

    function handleOffline() {
      updateAvailability()
    }

    function handleOnline() {
      updateAvailability()
    }

    updateAvailability()

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      cancelled = true

      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])


  // ==================================================
  // DEMO LOGIN
  //
  // All three roles are available in fallback mode.
  // The selected tab determines the simulated role.
  // ==================================================

  function completeDemoLogin(requestedRole) {
    const demoUser = {
      access_token: DEMO_TOKEN,
      username: 'demo',
      full_name: 'Demo User',
      role: requestedRole,
      account_role: 'DEMO',
      is_restricted_session: true,
      is_demo_session: true,
      user_id: 0,
      session_mode: 'DEMO',
    }

    const sessionUser = {
      username: demoUser.username,
      full_name: demoUser.full_name,
      role: demoUser.role,
      account_role: demoUser.account_role,
      is_restricted_session: true,
      is_demo_session: true,
      user_id: demoUser.user_id,
      session_mode: 'DEMO',
    }

    try {
      saveSession(DEMO_TOKEN, sessionUser)
      onLogin(demoUser)
    } catch (error) {
      clearSavedSession()

      console.error(
        '[IntelliWatch] Demo session initialization failed:',
        error
      )

      setError(
        'The demo session could not be initialized. Please allow session storage and refresh the application.'
      )
    }
  }


  // ==================================================
  // ROLE SWITCHING
  // ==================================================

  function switchMode(nextMode) {
    setMode(nextMode)
    setUsername('')
    setPassword('')
    setError('')
  }

  function switchActiveRole(nextRole) {
    setActiveRole(nextRole)
    setError('')
  }


  // ==================================================
  // GOOGLE SIGN-IN
  // ==================================================

  async function handleGoogleSignIn() {
    if (!FIREBASE_ENABLED) {
      setError('Google sign-in is not configured. Firebase environment variables are missing.')
      return
    }
    setError('')
    setLoading(true)
    try {
      const fb = await getFirebaseAuth()
      if (!fb) {
        setError('Firebase could not initialise. Check your VITE_FIREBASE_* environment variables.')
        return
      }
      const { auth, GoogleAuthProvider, signInWithPopup } = fb
      await auth.authStateReady()

      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })
      const result = await signInWithPopup(auth, provider)
      const firebaseUser = result.user

      const idToken = await firebaseUser.getIdToken()
      const requestedRole = mode === 'admin' ? 'ADMIN' : activeRole
      const roleEmoji = requestedRole === 'ADMIN' ? '🛡️' : '📊'
      const response = await fetch(`${API}/auth/firebase-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_token: idToken }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(getLoginErrorMessage(data, 'Google sign-in was rejected by the server.'))
        return
      }
      const sessionUser = {
        username: data.username, full_name: data.full_name,
        role: data.role, account_role: data.account_role || data.role,
        is_restricted_session: !!data.is_restricted_session,
        is_demo_session: false, user_id: data.user_id, session_mode: 'ONLINE',
        roleEmoji,
      }
      saveSession(data.access_token, sessionUser)
      onLogin({ ...data, is_demo_session: false, session_mode: 'ONLINE', roleEmoji })
    } catch (err) {
      if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') {
        setError('')
      } else if (err.code === 'auth/unauthorized-domain') {
        setError('This domain is not authorised in Firebase. Add it in Firebase Console → Authentication → Settings → Authorised domains.')
      } else if (err.code === 'auth/operation-not-allowed') {
        setError('Google sign-in is not enabled. Enable it in Firebase Console → Authentication → Sign-in method.')
      } else {
        setError('Google sign-in failed: ' + (err.message || err.code || 'Unknown error'))
      }
    } finally {
      setLoading(false)
    }
  }


  // ==================================================
  // PHONE + OTP SIGN-IN
  // ==================================================

  async function handleSendOtp(e) {
    e.preventDefault()
    setError('')
    if (!phone.trim()) { setError('Enter a phone number.'); return }
    if (!FIREBASE_ENABLED) {
      setError('Firebase is not configured. Add the VITE_FIREBASE_* environment variables.')
      return
    }
    setLoading(true)
    try {
      const fb = await getFirebaseAuth()
      if (!fb) { setError('Firebase could not be initialised.'); return }
      const { auth, RecaptchaVerifier, signInWithPhoneNumber } = fb
      if (!window._iwRecaptcha) {
        window._iwRecaptcha = new RecaptchaVerifier(
          auth,
          recaptchaContainerRef.current,
          { size: 'invisible' }
        )
      }
      const result = await signInWithPhoneNumber(auth, phone.trim(), window._iwRecaptcha)
      setConfirmResult(result)
      setOtpSent(true)
    } catch (err) {
      const msg = err.message || ''
      if (msg.includes('billing') || msg.includes('BILLING') || err.code === 'auth/operation-not-allowed') {
        setError('Phone sign-in requires Firebase Blaze (pay-as-you-go) plan. Upgrade at console.firebase.google.com.')
      } else {
        setError('Could not send OTP. ' + msg)
      }
      window._iwRecaptcha = null
    } finally {
      setLoading(false)
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault()
    setError('')
    if (!otp.trim()) { setError('Enter the OTP.'); return }
    setLoading(true)
    try {
      const credential = await confirmResult.confirm(otp.trim())
      const idToken = await credential.user.getIdToken()
      const requestedRole = mode === 'admin' ? 'ADMIN' : activeRole
      const response = await fetch(`${API}/auth/firebase-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_token: idToken }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(getLoginErrorMessage(data, 'Phone sign-in was rejected by the server.'))
        return
      }
      const sessionUser = {
        username: data.username, full_name: data.full_name,
        role: data.role, account_role: data.account_role || data.role,
        is_restricted_session: !!data.is_restricted_session,
        is_demo_session: false, user_id: data.user_id, session_mode: 'ONLINE',
      }
      saveSession(data.access_token, sessionUser)
      onLogin({ ...data, is_demo_session: false, session_mode: 'ONLINE' })
    } catch (err) {
      setError('Invalid OTP. ' + (err.message || ''))
    } finally {
      setLoading(false)
    }
  }


  // ==================================================
  // LOGIN
  // ==================================================

  async function handleSubmit(e) {
    e.preventDefault()

    if (loading) return

    setError('')

    const enteredUsername = username.trim()

    if (!enteredUsername || !password) {
      setError('Please enter both username and password.')
      return
    }

    const requestedRole =
      mode === 'admin'
        ? 'ADMIN'
        : activeRole

    const exactDemoCredentials =
      DEMO_MODE &&
      enteredUsername.toLowerCase() === 'demo' &&
      password === 'demo'

    setLoading(true)

    try {
      // ------------------------------------------------
      // 1. DEMO LOGIN
      // ------------------------------------------------
      // Demo credentials create a local, restricted session.
      // They never authenticate against the real backend.



      // ------------------------------------------------
      // 2. CHECK SERVICE AVAILABILITY
      // ------------------------------------------------

      const currentAvailability = await detectAvailability()

      setAvailability(currentAvailability)

      // ------------------------------------------------
      // 3. REGISTERED ACCOUNT AUTHENTICATION
      // ------------------------------------------------

      if (!currentAvailability.backendAvailable) {
        if (exactDemoCredentials) {
          completeDemoLogin(requestedRole)
          return
        }
        setError(
          DEMO_MODE
            ? 'Online services are unavailable. Use demo / demo for the local demonstration.'
            : 'The IntelliWatch backend is unavailable. Start the backend and try again.'
        )
        return
      }
      // ------------------------------------------------

      let response

      try {
        response = await fetch(`${API}/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            username: enteredUsername,
            password,
            requested_role: requestedRole,
          }),
        })
      } catch (networkError) {
        console.error(
          '[IntelliWatch Login] Authentication request failed:',
          networkError
        )

        const refreshedAvailability = await detectAvailability()

        setAvailability(refreshedAvailability)

        if (exactDemoCredentials && !refreshedAvailability.backendAvailable) {
          completeDemoLogin(requestedRole)
          return
        }

        setError(
          refreshedAvailability.backendAvailable
            ? 'Unable to reach the authentication endpoint. Check the HTTPS certificate, API URL and CORS configuration.'
            : 'The IntelliWatch backend is unavailable. Please start the backend and try again.'
        )

        return
      }

      // ------------------------------------------------
      // 4. PARSE THE SERVER RESPONSE
      // ------------------------------------------------

      if (!response.ok && [502, 503, 504].includes(response.status) && exactDemoCredentials) {
        completeDemoLogin(requestedRole)
        return
      }

      const responseText = await response.text()

      let data = {}

      if (responseText.trim()) {
        try {
          data = JSON.parse(responseText)
        } catch (parseError) {
          console.error(
            '[IntelliWatch Login] Invalid JSON response:',
            parseError
          )

          setError(
            `The authentication server returned an invalid response (HTTP ${response.status}).`
          )

          return
        }
      }

      if (
        !data ||
        typeof data !== 'object' ||
        Array.isArray(data)
      ) {
        console.error(
          '[IntelliWatch Login] Server returned an invalid response object.'
        )

        setError(
          'The authentication server returned an invalid response.'
        )

        return
      }

      // ------------------------------------------------
      // 5. HANDLE BACKEND AUTHENTICATION ERRORS
      // ------------------------------------------------

      if (!response.ok) {
        const serverMessage = getLoginErrorMessage(
          data,
          `Authentication failed (HTTP ${response.status}).`
        )

        console.warn(
          '[IntelliWatch Login] Backend rejected authentication:',
          {
            status: response.status,
            message: serverMessage,
          }
        )

        setError(serverMessage)
        return
      }

      // ------------------------------------------------
      // 6. VALIDATE SUCCESSFUL AUTHENTICATION RESPONSE
      // ------------------------------------------------

      if (
        typeof data.access_token !== 'string' ||
        !data.access_token.trim()
      ) {
        console.error(
          '[IntelliWatch Login] Access token missing from successful response.'
        )

        setError(
          'The authentication server did not return a valid access token.'
        )

        return
      }

      if (
        typeof data.username !== 'string' ||
        typeof data.role !== 'string' ||
        !['ADMIN', 'OPERATOR', 'MAINTENANCE_ENGINEER'].includes(data.role) ||
        data.role !== requestedRole ||
        !Number.isInteger(data.user_id) ||
        typeof data.full_name !== 'string'
      ) {
        console.error(
          '[IntelliWatch Login] Incomplete or invalid account information returned by the backend.'
        )

        setError(
          'The authentication server returned incomplete account information.'
        )

        return
      }

      const onlineUser = {
        ...data,
        account_role: data.account_role || data.role,
        is_restricted_session: !!data.is_restricted_session,
        is_demo_session: false,
        session_mode: 'ONLINE',
      }

      const sessionUser = {
        username: data.username,
        full_name: data.full_name,
        role: data.role,
        account_role: data.account_role || data.role,
        is_restricted_session: !!data.is_restricted_session,
        is_demo_session: false,
        user_id: data.user_id,
        session_mode: 'ONLINE',
      }

      // ------------------------------------------------
      // 7. STORE THE AUTHENTICATED SESSION
      // ------------------------------------------------

      try {
        saveSession(data.access_token, sessionUser)
      } catch (storageError) {
        console.error(
          '[IntelliWatch Login] Session storage failed:',
          storageError
        )

        clearSavedSession()

        setError(
          'Your browser could not store the login session. Please enable session storage and try again.'
        )

        return
      }

      // ------------------------------------------------
      // 9. INITIALIZE THE AUTHENTICATED APPLICATION
      // ------------------------------------------------

      try {
        onLogin(onlineUser)
      } catch (applicationError) {
        console.error(
          '[IntelliWatch Login] Application initialization failed after authentication:',
          applicationError
        )

        clearSavedSession()

        setError(
          'Authentication succeeded, but the application could not initialize. Refresh the page and inspect the application console.'
        )
      }

    } catch (unexpectedError) {
      console.error(
        '[IntelliWatch Login] Unexpected sign-in failure:',
        unexpectedError
      )

      setError(
        'An unexpected sign-in error occurred. Check the browser console for details.'
      )
    } finally {
      setLoading(false)
    }
  }


  // ==================================================
  // CREATE ACCOUNT VIEW
  // ==================================================

  if (view === 'create') {
    if (!regEnabled) {
      return (
        <div className="login-root">
          <div className="login-card">
            <div className="login-error" role="alert">
              Account registration requires both internet and an available
              IntelliWatch backend.
            </div>

            <button
              type="button"
              className="login-btn"
              onClick={() => setView('login')}
            >
              ← Back to Sign In
            </button>
          </div>
        </div>
      )
    }

    return (
      <CreateAccountView
        onBackToLogin={() => setView('login')}
      />
    )
  }


  // ==================================================
  // LOGIN PAGE UI
  // ==================================================

  return (
    <div className="login-root">
      <div className="login-bg login-industrial-bg" aria-hidden="true">
        <div className="industrial-grid" />
        <div className="industrial-labels">
          <span>VIBRATION</span>
          <span>LIVE TELEMETRY</span>
          <span>CURRENT · A</span>
          <span>TEMP · °C</span>
          <span>IoT SENSOR</span>
          <span>AI ANALYTICS</span>
        </div>
      </div>

      <div className="login-stack">
        <div className="login-card">
          <div className="login-brand">
            <span className="login-eye" aria-hidden="true">
              <IntelliWatchLogo size={36} />
            </span>

            <div>
              <h1 className="login-title">
                IntelliWatch
              </h1>

              <p className="login-sub">
                Real-Time Monitoring & Decision Support
              </p>
            </div>
          </div>


          {/* ROLE MODE SELECTOR */}

          <div className="mode-selector">
            <button
              type="button"
              className={`mode-tab${mode === 'operator' ? ' mode-tab--active' : ''}`}
              onClick={() => switchMode('operator')}
            >
              <span className="mode-tab-icon"><LoginPngIcon name="roleTab" size={22} /></span>

              <span className="mode-tab-text">
                <span className="mode-tab-title">
                  Operator / Engineer
                </span>

                <span className="mode-tab-sub">
                  Equipment monitoring and maintenance
                </span>
              </span>
            </button>

            <button
              type="button"
              className={`mode-tab mode-tab--admin${mode === 'admin' ? ' mode-tab--active-admin' : ''}`}
              onClick={() => switchMode('admin')}
            >
              <span className="mode-tab-icon"><LoginPngIcon name="admin" size={22} /></span>

              <span className="mode-tab-text">
                <span className="mode-tab-title">
                  Administrator
                </span>

                <span className="mode-tab-sub">
                  System administration access
                </span>
              </span>
            </button>
          </div>


          {/* OPERATOR / ENGINEER SUBROLE */}

          {mode === 'operator' && (
            <div className="subrole-bar">
              <button
                type="button"
                className={`subrole-btn${activeRole === 'OPERATOR' ? ' subrole-btn--active subrole-btn--op' : ''}`}
                onClick={() => switchActiveRole('OPERATOR')}
              >
                <LoginPngIcon name="operator" size={18} /> Operator
              </button>

              <button
                type="button"
                className={`subrole-btn${activeRole === 'MAINTENANCE_ENGINEER' ? ' subrole-btn--active subrole-btn--eng' : ''}`}
                onClick={() => switchActiveRole('MAINTENANCE_ENGINEER')}
              >
                <LoginPngIcon name="engineer" size={18} /> Engineer
              </button>
            </div>
          )}


          {/* ── SIGN-IN METHOD SELECTOR ── */}
          <div className="signin-method-selector">
            <button
              type="button"
              className={`signin-method-btn${signMethod === 'password' ? ' signin-method-btn--active' : ''}`}
              onClick={() => setSignMethod('password')}
            >
              <LoginPngIcon name="key" size={18} /> Password
            </button>
            <button
              type="button"
              className={`signin-method-btn${signMethod === 'google' ? ' signin-method-btn--active' : ''}`}
              onClick={() => setSignMethod('google')}
            >
              <svg width="13" height="13" viewBox="0 0 48 48" aria-hidden="true" style={{verticalAlign:'middle',marginRight:3}}>
                <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.2l6.7-6.7C35.8 2.5 30.2 0 24 0 14.7 0 6.7 5.4 2.9 13.3l7.8 6.1C12.5 13 17.8 9.5 24 9.5z"/>
                <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h12.4c-.5 2.8-2.1 5.1-4.4 6.7l6.8 5.3c4-3.7 6.3-9.2 6.3-16z"/>
                <path fill="#FBBC05" d="M10.7 28.6A14.5 14.5 0 019.5 24c0-1.6.3-3.1.8-4.6L2.9 13.3A23.9 23.9 0 000 24c0 3.8.9 7.4 2.5 10.6l8.2-6z"/>
                <path fill="#34A853" d="M24 48c6.2 0 11.4-2 15.2-5.5l-6.8-5.3c-2 1.4-4.6 2.3-8.4 2.3-6.2 0-11.5-4.2-13.3-9.9l-8.2 6C6.5 42.5 14.6 48 24 48z"/>
              </svg>
              Google
            </button>
            <button
              type="button"
              className={`signin-method-btn${signMethod === 'phone' ? ' signin-method-btn--active' : ''}`}
              onClick={() => { setSignMethod('phone'); setOtpSent(false); setOtp(''); setPhone('') }}
            >
              <LoginPngIcon name="phone" size={18} /> Phone + OTP
            </button>
          </div>

          {/* ── ACTIVE METHOD FORM ── */}

          {error && <div className="login-error" role="alert" style={{marginBottom:10}}><LoginPngIcon name="warning" size={17} /> {error}</div>}

          {/* PASSWORD */}
          {signMethod === 'password' && (
            <form className="login-form" onSubmit={handleSubmit} autoComplete="off" noValidate>
              <div className="login-field">
                <div className="login-input-wrap">
                  <span className="login-input-icon"><LoginPngIcon name="user" size={18} /></span>
                  <input
                    id="iw-username"
                    className="login-input"
                    type="text"
                    placeholder="Username"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    autoComplete="off"
                    disabled={loading}
                    spellCheck={false}
                  />
                </div>
              </div>
              <div className="login-field">
                <div className="login-input-wrap">
                  <span className="login-input-icon"><LoginPngIcon name="lock" size={18} /></span>
                  <input
                    id="iw-password"
                    className="login-input"
                    type={showPass ? 'text' : 'password'}
                    placeholder="Password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    autoComplete="current-password"
                    disabled={loading}
                  />
                  <button
                    type="button"
                    className="login-eye-btn"
                    onClick={() => setShowPass(p => !p)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    <PasswordVisibilityIcon visible={showPass} />
                  </button>
                </div>
              </div>
              <button
                className={`login-btn${mode === 'admin' ? ' login-btn--admin-purple' : ''}`}
                type="submit"
                disabled={loading}
              >
                {loading ? <span className="login-spinner" /> : 'Sign In'}
              </button>
            </form>
          )}

          {/* GOOGLE */}
          {signMethod === 'google' && (
            <div className="login-form signin-single-panel">
              <p className="signin-panel-hint">
                Sign in instantly with your Google account.
              </p>
              <button
                className="login-btn signin-google-btn"
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
              >
                {loading ? <span className="login-spinner" /> : (
                  <>
                    <svg width="17" height="17" viewBox="0 0 48 48" aria-hidden="true" style={{verticalAlign:'middle',marginRight:8}}>
                      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.2l6.7-6.7C35.8 2.5 30.2 0 24 0 14.7 0 6.7 5.4 2.9 13.3l7.8 6.1C12.5 13 17.8 9.5 24 9.5z"/>
                      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h12.4c-.5 2.8-2.1 5.1-4.4 6.7l6.8 5.3c4-3.7 6.3-9.2 6.3-16z"/>
                      <path fill="#FBBC05" d="M10.7 28.6A14.5 14.5 0 019.5 24c0-1.6.3-3.1.8-4.6L2.9 13.3A23.9 23.9 0 000 24c0 3.8.9 7.4 2.5 10.6l8.2-6z"/>
                      <path fill="#34A853" d="M24 48c6.2 0 11.4-2 15.2-5.5l-6.8-5.3c-2 1.4-4.6 2.3-8.4 2.3-6.2 0-11.5-4.2-13.3-9.9l-8.2 6C6.5 42.5 14.6 48 24 48z"/>
                    </svg>
                    {mode === 'admin'
                      ? 'Sign in as Admin'
                      : activeRole === 'MAINTENANCE_ENGINEER'
                        ? 'Sign in as Engineer'
                        : 'Sign in as Operator'}
                  </>
                )}
              </button>
            </div>
          )}

          {/* PHONE + OTP */}
          {signMethod === 'phone' && (
            <div className="login-form signin-single-panel">
              <div className="signin-blaze-badge">
                <LoginPngIcon name="warning" size={17} /> Notice: Phone OTP incurs SMS charges and requires an active Firebase Blaze billing plan.
              </div>
              {!otpSent ? (
                <form onSubmit={handleSendOtp} noValidate>
                  <div className="login-field">
                    <div className="login-input-wrap">
                      <span className="login-input-icon"><LoginPngIcon name="phone" size={18} /></span>
                      <input
                        id="iw-phone"
                        className="login-input"
                        type="tel"
                        placeholder="+91 9876543210"
                        value={phone}
                        onChange={e => setPhone(e.target.value)}
                        disabled={loading}
                        spellCheck={false}
                      />
                    </div>
                  </div>
                  <div ref={recaptchaContainerRef} />
                  <button className="login-btn" type="submit" disabled={loading}>
                    {loading ? <span className="login-spinner" /> : 'Send OTP'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} noValidate>
                  <p className="signin-panel-hint">OTP sent to <strong>{phone}</strong></p>
                  <div className="login-field">
                    <div className="login-input-wrap">
                      <span className="login-input-icon"><LoginPngIcon name="otp" size={18} /></span>
                      <input
                        id="iw-otp"
                        className="login-input"
                        type="text"
                        placeholder="Enter 6-digit OTP"
                        value={otp}
                        onChange={e => setOtp(e.target.value)}
                        disabled={loading}
                        spellCheck={false}
                        maxLength={6}
                      />
                    </div>
                  </div>
                  <button className="login-btn" type="submit" disabled={loading || otp.length < 4}>
                    {loading ? <span className="login-spinner" /> : 'Verify OTP'}
                  </button>
                  <button
                    type="button"
                    className="login-extra-btn"
                    style={{display:'block',marginTop:8,width:'100%',textAlign:'center'}}
                    onClick={() => { setOtpSent(false); setOtp(''); setError(''); window._iwRecaptcha = null }}
                  >
                    ← Change number
                  </button>
                </form>
              )}
            </div>
          )}



          {/* MANUAL OFFLINE DEMO ACCESS */}
          <div style={{ marginTop: '14px' }}>
            <button
              type="button"
              className="login-btn"
              aria-label="Enter Offline Demo"
              onClick={() => completeDemoLogin('OPERATOR')}
              disabled={loading}
            >
              Enter Offline Demo
            </button>
          </div>
          {/* DEMO HINT — SHOWN ONLY IN FALLBACK MODE */}

          {!availability.onlineMode && DEMO_MODE && (
            <p className="login-demo-hint">
              Demo fallback — username: <strong>demo</strong> · password:{' '}
              <strong>demo</strong>
              <span style={{ display: 'block', marginTop: 4 }}>
                Available for Operator, Engineer and Admin demonstration.
              </span>
            </p>
          )}


          {/* ONLINE-ONLY ACCOUNT ACTIONS */}

          <div className="login-bottom-links">
            <button
              type="button"
              className="login-extra-btn"
              onClick={() => setModal('forgot')}
            >
              Forgot Password?
            </button>

            {mode === 'admin' && (
              <>
                <span className="login-extra-sep">•</span>

                <button
                  type="button"
                  className="login-extra-btn login-extra-btn--admin"
                  onClick={() => setModal('admin-application')}
                >
                  Apply for Admin Approval
                </button>
                <button
                  type="button"
                  className="login-extra-btn login-extra-btn--admin"
                  onClick={() => setModal('admin-register')}
                >
                  Register as Admin
                </button>
              </>
            )}
          </div>
        </div>


        {/* SELF REGISTRATION — always visible, attempt will fail gracefully if offline */}

        <div className="new-here-strip">
          <span className="new-here-label">
            New here?
          </span>

          <button
            type="button"
            className="new-here-btn new-here-btn--op"
            onClick={() => setView('create')}
          >
            <LoginPngIcon name="operator" size={18} /> Operator
          </button>

          <button
            type="button"
            className="new-here-btn new-here-btn--eng"
            onClick={() => setView('create')}
          >
            <LoginPngIcon name="engineer" size={18} /> Engineer
          </button>
        </div>
      </div>


      {/* ONLINE-ONLY MODALS */}

      {modal === 'admin-application' && (
        <AdminApplicationModal onClose={() => setModal(null)} />
      )}

      {modal === 'admin-register' && (
        <AdminRegisterModal
          onClose={() => setModal(null)}
          onDone={() => setModal(null)}
        />
      )}

      {modal === 'forgot' && (
        <ForgotModal
          onClose={() => setModal(null)}
        />
      )}
    </div>
  )
}

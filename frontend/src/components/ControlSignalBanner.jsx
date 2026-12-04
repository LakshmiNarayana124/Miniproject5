import { useEffect, useRef, useState } from 'react'
import './ControlSignalBanner.css'
import { t } from '../i18n'
import useLang from '../useLang'

const API_BASE = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/+$/, '')

const WS_BASE = API_BASE.replace(/^http/, 'ws')
const WS_URL = `${WS_BASE}/stream/status`
const DEMO_TOKEN = 'demo-offline'

const INTENT_COLOR = {
  SHUTDOWN: '#ef4444',
  DE_RATE: '#f59e0b',
  RUN: '#22c55e',
}

const INTENT_KEY = {
  SHUTDOWN: 'intent_shutdown',
  DE_RATE: 'intent_de_rate',
  RUN: 'intent_run',
}

export default function ControlSignalBanner({
  token,
  role,
  systemStatus = 'normal',
  operatingMode = 'iot',
}) {
  const lang = useLang()

  const [state, setState] = useState({
    status: 'NORMAL',
    intent: 'RUN',
    alert: null,
  })
  const [resetting, setResetting] = useState(false)
  const [resetError, setResetError] = useState('')

  const wsRef = useRef(null)
  const reconnectRef = useRef(null)
  const simulatedCriticalLatchRef = useRef(false)

  useEffect(() => {
    let disposed = false

    function closeConnection() {
      clearTimeout(reconnectRef.current)
      reconnectRef.current = null

      if (wsRef.current) {
        const ws = wsRef.current

        wsRef.current = null
        ws.onopen = null
        ws.onmessage = null
        ws.onerror = null
        ws.onclose = null

        ws.close()
      }
    }

    // No authenticated session.
    if (!token) {
      closeConnection()

      setState({
        status: 'NORMAL',
        intent: 'RUN',
        alert: null,
      })

      return () => {
        disposed = true
        closeConnection()
      }
    }

    // Offline demo and simulation modes never connect to the physical IoT path.
    if (token === DEMO_TOKEN || operatingMode === 'simulation') {
      closeConnection()
      return () => {
        disposed = true
        closeConnection()
      }
    }

    simulatedCriticalLatchRef.current = false

    // Registered account in IoT mode.
    setState({
      status: 'NORMAL',
      intent: 'RUN',
      alert: null,
    })

    function scheduleReconnect() {
      if (disposed) return

      clearTimeout(reconnectRef.current)

      reconnectRef.current = setTimeout(connect, 3000)
    }

    function connect() {
      if (disposed) return

      try {
        const ws = new WebSocket(
          `${WS_URL}?token=${encodeURIComponent(token)}`
        )

        wsRef.current = ws

        ws.onmessage = (event) => {
          if (disposed) return

          try {
            const data = JSON.parse(event.data)

            // System status payload.
            if (data.system_status) {
              setState(previous => ({
                ...previous,
                status: data.system_status,
                intent: data.control_intent || 'RUN',
                alert: null,
              }))
            }

            // Fail-safe and actuation failure payload.
            if (
              data.type === 'fail_safe' ||
              data.type === 'actuation_failure'
            ) {
              setState(previous => ({
                ...previous,
                alert: data,
              }))
            }
          } catch {
            // Ignore malformed WebSocket messages.
          }
        }

        ws.onclose = () => {
          if (wsRef.current === ws) {
            wsRef.current = null
          }

          scheduleReconnect()
        }

        ws.onerror = () => {
          ws.close()
        }
      } catch {
        scheduleReconnect()
      }
    }

    connect()

    return () => {
      disposed = true
      closeConnection()
    }
  }, [token, operatingMode])

  // Keep demo/simulation safety indicators synchronized without reconnecting
  // the authenticated IoT WebSocket on every sensor-status update.
  useEffect(() => {
    if (token !== DEMO_TOKEN && operatingMode !== 'simulation') return
    const simulatedStatus =
      systemStatus === 'critical' ? 'CRITICAL' :
      ['warning', 'uncertain'].includes(systemStatus) ? 'WARNING' :
      'NORMAL'
    if (simulatedStatus === 'CRITICAL') simulatedCriticalLatchRef.current = true
    const simulatedIntent = simulatedCriticalLatchRef.current
      ? 'SHUTDOWN'
      : simulatedStatus === 'WARNING' ? 'DE_RATE' : 'RUN'
    setState({ status: simulatedStatus, intent: simulatedIntent, alert: null })
  }, [token, operatingMode, systemStatus])

  async function resetCriticalLatch() {
    if (resetting || !token) return
    setResetting(true)
    setResetError('')
    if (operatingMode === 'simulation' || token === DEMO_TOKEN) {
      if (systemStatus !== 'normal') {
        setResetError(t('banner_reset_failed', lang))
        setResetting(false)
        return
      }
      simulatedCriticalLatchRef.current = false
      setState({ status: 'NORMAL', intent: 'RUN', alert: null })
      setResetting(false)
      return
    }
    try {
      const response = await fetch(`${API_BASE}/control/reset-critical`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || data.reset !== true) {
        throw new Error(typeof data.detail === 'string' ? data.detail : t('banner_reset_failed', lang))
      }
      setState({ status: 'NORMAL', intent: 'RUN', alert: null })
    } catch (error) {
      setResetError(error?.message || t('banner_reset_failed', lang))
    } finally {
      setResetting(false)
    }
  }

  const { status, intent, alert } = state
  const canResetCritical =
    status === 'NORMAL' &&
    intent === 'SHUTDOWN' &&
    ['ADMIN', 'MAINTENANCE_ENGINEER'].includes(role) &&
    (operatingMode === 'iot' || operatingMode === 'simulation' || token === DEMO_TOKEN) &&
    !!token

  const isAlert =
    !!alert || intent === 'SHUTDOWN'

  const color =
    INTENT_COLOR[intent] || '#94a3b8'

  return (
    <div
      className={`control-banner${isAlert ? ' control-banner--alert' : ''}`}
      style={{ borderColor: color }}
    >
      <span className="control-banner__status">
        {t('banner_system_label', lang)}{' '}
        <strong>{status}</strong>
      </span>

      <span
        className="control-banner__intent"
        style={{ color }}
      >
        {t(INTENT_KEY[intent] || 'intent_run', lang)}
      </span>

      {alert && (
        <span className="control-banner__alert">
          ⚠{' '}
          {alert.type === 'fail_safe'
            ? t('banner_fail_safe', lang)
            : t('banner_actuation', lang)}

          {alert.detail?.reason
            ? ` — ${alert.detail.reason}`
            : ''}
        </span>
      )}

      {canResetCritical && (
        <button
          type="button"
          className="control-banner__reset"
          onClick={resetCriticalLatch}
          disabled={resetting}
        >
          {resetting ? t('banner_resetting', lang) : t('banner_reset', lang)}
        </button>
      )}
      {resetError && <span className="control-banner__reset-error" role="alert">{resetError}</span>}
    </div>
  )
}
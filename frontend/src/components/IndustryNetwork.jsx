import { useCallback, useEffect, useState } from 'react'
import './IndustryNetwork.css'

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '')
const CATEGORIES = [
  'Reliability & maintenance', 'Predictive maintenance', 'Industrial IoT',
  'Condition monitoring', 'Safety & operations', 'Technical resources',
  'Case studies', 'Others',
]

export default function IndustryNetwork({ token, user }) {
  const [topics, setTopics] = useState([])
  const [moderationReports, setModerationReports] = useState([])
  const [pending, setPending] = useState({ topics: [], replies: [] })
  const [sanctions, setSanctions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [body, setBody] = useState('')
  const [organizationClaim, setOrganizationClaim] = useState('')
  const [replyDrafts, setReplyDrafts] = useState({})
  const [busy, setBusy] = useState(false)
  const isAdmin = user?.role === 'ADMIN'

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.detail || 'The request could not be completed.')
    return data
  }, [token])

  const loadTopics = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const data = await request('/industry-network/topics')
      setTopics(Array.isArray(data.topics) ? data.topics : [])
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }, [request])

  const loadAdmin = useCallback(async () => {
    if (!isAdmin) return
    try {
      const [reports, content, sanctionsData] = await Promise.all([
        request('/industry-network/moderation/reports'),
        request('/industry-network/moderation/content'),
        request('/industry-network/moderation/sanctions'),
      ])
      setModerationReports(reports.reports || [])
      setPending({ topics: content.topics || [], replies: content.replies || [] })
      setSanctions(sanctionsData.sanctions || [])
    } catch (err) { setError(err.message) }
  }, [request, isAdmin])

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadTopics(); void loadAdmin() }, 0)
    return () => window.clearTimeout(timer)
  }, [loadTopics, loadAdmin])

  const createTopic = async (event) => {
    event.preventDefault()
    if (busy) return
    setBusy(true); setNotice(''); setError('')
    try {
      await request('/industry-network/topics', { method: 'POST', body: JSON.stringify({
        title, category, body, organization_claim: organizationClaim || null,
      }) })
      setTitle(''); setBody(''); setOrganizationClaim('')
      setNotice('Discussion submitted. It will appear after moderator approval.')
      await loadAdmin()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const submitReply = async (topicId) => {
    const text = (replyDrafts[topicId] || '').trim()
    if (!text || busy) return
    setBusy(true); setError('')
    try {
      await request(`/industry-network/topics/${topicId}/replies`, {
        method: 'POST', body: JSON.stringify({ body: text }),
      })
      setReplyDrafts(current => ({ ...current, [topicId]: '' }))
      setNotice('Reply submitted for moderator approval.')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const reportContent = async (path) => {
    const reason = window.prompt('Briefly describe why this content should be reviewed:')
    if (!reason?.trim()) return
    try {
      await request(path, { method: 'POST', body: JSON.stringify({ reason }) })
      setNotice('Report submitted for moderator review.')
    } catch (err) { setError(err.message) }
  }

  const moderate = async (path, status) => {
    try {
      await request(path, { method: 'PATCH', body: JSON.stringify({ status }) })
      setNotice(`Content status updated: ${status.toLowerCase()}.`)
      await Promise.all([loadTopics(), loadAdmin()])
    } catch (err) { setError(err.message) }
  }

  const updateReport = async (reportId, status) => {
    try {
      await request(`/industry-network/moderation/reports/${reportId}`, {
        method: 'PATCH', body: JSON.stringify({ status }),
      })
      await loadAdmin()
    } catch (err) { setError(err.message) }
  }

  const verifyOrganization = async (topicId, status) => {
    let evidenceUrl = null
    if (status === 'VERIFIED') {
      evidenceUrl = window.prompt('Enter a public HTTPS source supporting this organization claim:')
      if (!evidenceUrl) return
    }
    try {
      await request(`/industry-network/moderation/topics/${topicId}/organization`, {
        method: 'PATCH', body: JSON.stringify({ status, evidence_url: evidenceUrl }),
      })
      await loadTopics()
    } catch (err) { setError(err.message) }
  }

  const sanctionUser = async (userId, action) => {
    const reason = window.prompt(`Reason for ${action.toLowerCase()}:`)
    if (!reason?.trim()) return
    const duration_hours = action === 'SUSPEND' ? 24 : null
    try {
      await request(`/industry-network/moderation/users/${userId}/sanctions`, {
        method: 'POST', body: JSON.stringify({ action, reason, ...(duration_hours ? { duration_hours } : {}) }),
      })
      setNotice(`${action} recorded for Community access only.`)
      await loadAdmin()
    } catch (err) { setError(err.message) }
  }

  const revokeSanction = async (id) => {
    try {
      await request(`/industry-network/moderation/sanctions/${id}/revoke`, { method: 'PATCH' })
      await loadAdmin()
    } catch (err) { setError(err.message) }
  }

  return (
    <main className="industry-network-page">
      <header className="industry-network-hero">
        <div>
          <span className="industry-network-eyebrow">INTELLIWATCH / KNOWLEDGE EXCHANGE</span>
          <h1>Industry Network</h1>
          <p>A focused space for industrial reliability, maintenance engineering, condition monitoring and practical Industrial IoT knowledge.</p>
        </div>
        <div className="industry-network-trust">
          <strong>Evidence-led community</strong>
          <span>Technical discussion · Community moderation · Transparent verification</span>
        </div>
      </header>
      <div className="industry-network-notice">
        This is an IntelliWatch-hosted discussion area. It does not imply endorsement, certification or partnership with any external organization. Organization claims are unverified until independently reviewed.
      </div>
      <div className="industry-network-layout">
        <section className="industry-network-compose">
          <div className="industry-network-section-heading">
            <span className="industry-network-eyebrow">CONTRIBUTE</span>
            <h2>Start a technical discussion</h2>
          </div>
          <form onSubmit={createTopic}>
            <label>Discussion title
              <input value={title} onChange={e => setTitle(e.target.value)} minLength={8} maxLength={160} required placeholder="e.g. Interpreting vibration trends on variable-speed equipment" />
            </label>
            <label>Topic area
              <select value={category} onChange={e => setCategory(e.target.value)}>{CATEGORIES.map(item => <option key={item}>{item}</option>)}</select>
            </label>
            <label>Technical details
              <textarea value={body} onChange={e => setBody(e.target.value)} minLength={20} maxLength={10000} required rows={5} placeholder="Describe the equipment context, observations, method, and what you want to learn. Do not include credentials or confidential plant data." />
            </label>
            <label>Organization (optional, not verified)
              <input value={organizationClaim} onChange={e => setOrganizationClaim(e.target.value)} maxLength={160} placeholder="Organization name — displayed as unverified" />
            </label>
            <div className="industry-community-standards" role="note">
              <strong>Community standards</strong>
              <p>Constructive, professional, industry-related discussions only. Vulgar, abusive, obscene, discriminatory, harassing, defamatory, misleading, unethical, spam, or otherwise inappropriate content is prohibited. Violations may result in content removal, a warning, temporary Community suspension, or permanent Community ban. These actions do not disable IntelliWatch login or IoT access.</p>
            </div>
            <button type="submit" disabled={busy || !token}>{busy ? 'Submitting…' : 'Submit for review'}</button>
          </form>
        </section>

        <section className="industry-network-feed">
          <div className="industry-network-section-heading">
            <span className="industry-network-eyebrow">COMMUNITY KNOWLEDGE</span>
            <h2>Recent discussions</h2>
          </div>
          {notice && <p className="industry-network-success" role="status">{notice}</p>}
          {error && <p className="industry-network-error" role="alert">{error}</p>}

          {isAdmin && (
            <section className="industry-moderation-panel">
              <h3>Pending approval ({pending.topics.length + pending.replies.length})</h3>
              {pending.topics.map(item => (
                <div className="industry-moderation-report" key={`topic-${item.id}`}>
                  <div><strong>Discussion: {item.title}</strong><p>{item.body}</p><small>By {item.author_name}</small></div>
                  <div className="industry-moderation-buttons">
                    <button onClick={() => moderate(`/industry-network/moderation/topics/${item.id}`, 'PUBLISHED')}>Approve</button>
                    <button onClick={() => moderate(`/industry-network/moderation/topics/${item.id}`, 'REMOVED')}>Reject</button>
                  </div>
                </div>
              ))}
              {pending.replies.map(item => (
                <div className="industry-moderation-report" key={`reply-${item.id}`}>
                  <div><strong>Reply to: {item.topic_title}</strong><p>{item.body}</p><small>By {item.author_name}</small></div>
                  <div className="industry-moderation-buttons">
                    <button onClick={() => moderate(`/industry-network/moderation/replies/${item.id}`, 'PUBLISHED')}>Approve</button>
                    <button onClick={() => moderate(`/industry-network/moderation/replies/${item.id}`, 'REMOVED')}>Reject</button>
                  </div>
                </div>
              ))}
              {pending.topics.length + pending.replies.length === 0 && <p>No content awaiting approval.</p>}
            </section>
          )}

          {isAdmin && (
            <section className="industry-moderation-panel">
              <h3>Reports ({moderationReports.filter(r => r.status === 'OPEN').length} open)</h3>
              {moderationReports.map(report => (
                <div className="industry-moderation-report" key={report.id}>
                  <div>
                    <strong>{report.target_type === 'REPLY' ? 'Reported reply' : report.topic_title}</strong>
                    {report.target_type === 'REPLY' && <p>{report.reply_body}</p>}
                    <p>{report.reason}</p><small>Status: {report.status}</small>
                  </div>
                  {report.status === 'OPEN' && <div className="industry-moderation-buttons">
                    <button onClick={() => updateReport(report.id, 'REVIEWED')}>Mark reviewed</button>
                    <button onClick={() => updateReport(report.id, 'DISMISSED')}>Dismiss</button>
                  </div>}
                </div>
              ))}
            </section>
          )}

          {loading ? <p>Loading discussions…</p> : topics.length === 0 ? (
            <div className="industry-network-empty"><strong>No published discussions yet</strong><p>Approved discussions will appear here.</p></div>
          ) : topics.map(topic => (
            <article className="industry-topic-card" key={topic.id}>
              <div className="industry-topic-meta"><span>{topic.category}</span><time>{new Date(topic.created_at).toLocaleString()}</time></div>
              <h3>{topic.title}</h3><p className="industry-topic-body">{topic.body}</p>
              <div className="industry-topic-author">
                <span>Posted by {topic.author_name}</span>
                {topic.organization_claim && <span>Organization: {topic.organization_claim} · {topic.organization_status === 'VERIFIED_BY_ADMIN' ? 'Verified by IntelliWatch moderator' : 'Unverified'}
                  {topic.organization_status === 'VERIFIED_BY_ADMIN' && topic.organization_evidence_url && <> · <a href={topic.organization_evidence_url} target="_blank" rel="noopener noreferrer">Evidence</a></>}
                </span>}
              </div>
              <div className="industry-topic-replies">
                <strong>Replies ({topic.replies?.length || 0})</strong>
                {(topic.replies || []).map(reply => (
                  <div className="industry-topic-reply" key={reply.id}>
                    <div className="industry-topic-reply-heading"><strong>{reply.author_name}</strong>
                      <button type="button" className="industry-inline-report" onClick={() => reportContent(`/industry-network/topics/${topic.id}/replies/${reply.id}/reports`)}>Report reply</button>
                    </div>
                    <p>{reply.body}</p>
                    {isAdmin && <div className="industry-topic-actions">
                      <button onClick={() => sanctionUser(reply.author_id, 'WARNING')}>Warn author</button>
                      <button onClick={() => sanctionUser(reply.author_id, 'SUSPEND')}>Suspend 24h</button>
                      <button onClick={() => sanctionUser(reply.author_id, 'BAN')}>Ban from Community</button>
                    </div>}
                  </div>
                ))}
                <div className="industry-topic-reply-form">
                  <input value={replyDrafts[topic.id] || ''} onChange={e => setReplyDrafts(v => ({ ...v, [topic.id]: e.target.value }))} maxLength={4000} placeholder="Add a technical reply…" aria-label={`Reply to ${topic.title}`} />
                  <button type="button" onClick={() => submitReply(topic.id)} disabled={busy || !(replyDrafts[topic.id] || '').trim()}>Submit reply</button>
                </div>
              </div>
              <div className="industry-topic-actions">
                <button type="button" className="industry-topic-report" onClick={() => reportContent(`/industry-network/topics/${topic.id}/reports`)}>Report discussion</button>
                {isAdmin && <>
                  {topic.organization_claim && topic.organization_status !== 'VERIFIED_BY_ADMIN' && <button onClick={() => verifyOrganization(topic.id, 'VERIFIED')}>Verify organization</button>}
                  {topic.organization_status === 'VERIFIED_BY_ADMIN' && <button onClick={() => verifyOrganization(topic.id, 'UNVERIFIED')}>Withdraw verification</button>}
                  <button onClick={() => moderate(`/industry-network/moderation/topics/${topic.id}`, 'HIDDEN')}>Hide</button>
                  <button onClick={() => moderate(`/industry-network/moderation/topics/${topic.id}`, 'REMOVED')}>Remove</button>
                  <button onClick={() => sanctionUser(topic.author_id, 'WARNING')}>Warn author</button>
                  <button onClick={() => sanctionUser(topic.author_id, 'SUSPEND')}>Suspend 24h</button>
                  <button onClick={() => sanctionUser(topic.author_id, 'BAN')}>Ban from Community</button>
                </>}
              </div>
            </article>
          ))}
          {isAdmin && sanctions.length > 0 && <section className="industry-moderation-panel">
            <h3>Community sanctions</h3>
            {sanctions.map(s => <div className="industry-moderation-report" key={s.id}>
              <div><strong>User #{s.user_id} — {s.action}</strong><p>{s.reason}</p><small>{s.ends_at ? `Until ${s.ends_at}` : 'No expiry'} · {s.revoked_at ? 'Revoked' : 'Active/recorded'}</small></div>
              {!s.revoked_at && <button onClick={() => revokeSanction(s.id)}>Revoke</button>}
            </div>)}
          </section>}
          <button type="button" className="industry-network-refresh" onClick={() => { void loadTopics(); void loadAdmin() }} disabled={loading}>Refresh discussions</button>
        </section>
      </div>
    </main>
  )
}

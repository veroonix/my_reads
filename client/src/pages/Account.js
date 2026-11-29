import { useEffect, useState } from 'react'
import { fetchWithAuth } from '../utils/authFetch'
import { apiUrl } from '../utils/api'
import '../styles/Account.css'

const STATUS_LABELS = {
    planned: 'Запланировано',
    reading: 'Читаю',
    finished: 'Прочитано',
    favourites: 'Избранное',
}

function formatDate(value) {
    if (!value) return '—'
    return new Date(value).toLocaleString('ru-RU')
}

function Account({ onLogout }) {
    const [profile, setProfile] = useState(null)
    const [stats, setStats] = useState(null)
    const [sessions, setSessions] = useState([])
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)

    const loadData = async () => {
        try {
            const me = await fetchWithAuth(apiUrl('/me'))
            setProfile(me)

            // Книги и сессии загружаем независимо: ошибка в одном блоке
            // не должна блокировать отображение профиля.
            try {
                const books = await fetchWithAuth(apiUrl('/books/get'))
                const list = books || []
                const byStatus = { planned: 0, reading: 0, finished: 0, favourites: 0 }
                list.forEach(b => {
                    if (b.status in byStatus) byStatus[b.status] += 1
                })
                setStats({ total: list.length, byStatus })
            } catch (err) {
                console.error('Не удалось загрузить статистику книг:', err)
                setStats({ total: 0, byStatus: { planned: 0, reading: 0, finished: 0, favourites: 0 } })
            }

            try {
                const sessionsData = await fetchWithAuth(apiUrl('/sessions'))
                setSessions(sessionsData || [])
            } catch (err) {
                console.error('Не удалось загрузить сессии:', err)
                setSessions([])
            }
        } catch (err) {
            setError(err.message || 'Не удалось загрузить данные')
        }
    }

    useEffect(() => {
        loadData()
    }, [])

    const revokeSession = async (id) => {
        setBusy(true)
        try {
            await fetchWithAuth(apiUrl(`/sessions/${id}`), { method: 'DELETE' })
            await loadData()
        } catch (err) {
            setError(err.message || 'Не удалось завершить сессию')
        } finally {
            setBusy(false)
        }
    }

    const logoutAll = async () => {
        setBusy(true)
        try {
            await fetchWithAuth(apiUrl('/logout-all'), { method: 'POST' })
            if (onLogout) onLogout()
        } catch (err) {
            setError(err.message || 'Не удалось завершить сессии')
            setBusy(false)
        }
    }

    const logoutCurrent = () => {
        if (onLogout) onLogout()
    }

    if (error) return <div className="page-container"><div className="error-message">{error}</div></div>
    if (!profile) return <div className="page-container"><div>Загрузка...</div></div>

    return (
        <div className="page-container account-page">
            <h2>Личный кабинет</h2>

            <section className="account-card">
                <h3>Профиль</h3>
                <div className="account-profile">
                    <div className="avatar">{profile.name?.[0]?.toUpperCase() || '?'}</div>
                    <div>
                        <div className="profile-name">{profile.name}</div>
                        <div className="profile-email">{profile.email}</div>
                        <div className="profile-date">
                            На аккаунте с {formatDate(profile.createdAt)}
                        </div>
                    </div>
                </div>
            </section>

            <section className="account-card">
                <h3>Статистика библиотеки</h3>
                <div className="stats-grid">
                    <div className="stat-item">
                        <span className="stat-value">{stats?.total ?? 0}</span>
                        <span className="stat-label">Всего книг</span>
                    </div>
                    {Object.entries(STATUS_LABELS).map(([key, label]) => (
                        <div className="stat-item" key={key}>
                            <span className="stat-value">{stats?.byStatus?.[key] ?? 0}</span>
                            <span className="stat-label">{label}</span>
                        </div>
                    ))}
                </div>
            </section>

            <section className="account-card">
                <div className="sessions-header">
                    <h3>Активные сессии</h3>
                    <button className="danger-button" onClick={logoutAll} disabled={busy}>
                        Завершить все
                    </button>
                </div>

                {sessions.length === 0 ? (
                    <p>Нет активных сессий.</p>
                ) : (
                    <div className="session-list">
                        {sessions.map(session => (
                            <div className="session-item" key={session.id}>
                                <div>
                                    <div className="session-device">
                                        {session.current ? 'Это устройство' : 'Другое устройство'}
                                    </div>
                                    <div className="session-meta">{session.userAgent || 'Неизвестное устройство'}</div>
                                    <div className="session-meta">IP: {session.ip || '—'}</div>
                                    <div className="session-meta">
                                        Последнее использование: {formatDate(session.lastUsedAt)}
                                    </div>
                                </div>
                                {!session.current && (
                                    <button
                                        className="danger-button"
                                        onClick={() => revokeSession(session.id)}
                                        disabled={busy}
                                    >
                                        Завершить
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </section>

            <button className="auth-button logout" onClick={logoutCurrent}>Выйти из аккаунта</button>
        </div>
    )
}

export default Account

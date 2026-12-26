import { StudyAdmin, type StudyProps } from '../v2/screens/StudyAdmin';
import { AnnouncementEditor } from './AnnouncementEditor';
import {AccountStatus,useUserSort,ProfileDates,useDirectory,stamp} from './AdminDirectory';
import { TrafficReport, time } from './Traffic';
import { MembershipEditor } from '../Membership';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, ShieldCheck, Users } from 'lucide-react';
import type { AdminUserStatsRow } from '../types/models';
import { fetchAllUsersStats } from '../data/cloudSync';

interface AdminStatsScreenProps {
  study?: StudyProps;
  onShowMessage: (msg: string) => void;
}

export const AdminStatsScreen: React.FC<AdminStatsScreenProps> = ({ onShowMessage, study }) => {
  const [studyOpen,setStudyOpen] = useState(false);
  const [days,setDays]=useState(7);
  const [refresh, setRefresh] = useState(0);
  const [audience, setAudience] = useState<'member' | 'guest' | 'all'>('guest');
  const directory=useDirectory(audience,refresh);
  const [stored, setRows] = useState<AdminUserStatsRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string>();
  const [query, setQuery] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAllUsersStats();
      setRows(data);
    } catch (e) {
      const msg = e instanceof Error && e.message.includes('permissions') ? 'Для старого списка аккаунтов и подписок нет прав в Firestore. Отчёты о посещениях доступны отдельно.' : 'Не удалось загрузить список аккаунтов';
      setError(msg);

    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (audience !== 'guest') void loadStats();
  }, [loadStats, audience]);

  const rows=useMemo(()=>{
    const map=new Map(stored.map(row=>[row.uid,row]));
    if(audience!=='guest')directory.profiles?.forEach(p=>{
      if(audience==='all'&&p.uid.startsWith('guest:'))return;
      const row=map.get(p.uid);
      if(!row&&!p.lastSeen)return;
      map.set(p.uid,{
        sessionsCount:0,organicOpenedCount:0,inorganicOpenedCount:0,inorganicRevealsCount:0,pdfExportsCount:0,
        favoritesCount:0,completedCount:0,inorganicFavoritesCount:0,inorganicCompletedCount:0,historyCount:0,
        photoURL:'',createdAtMs:0,...row,uid:p.uid,email:p.email||row?.email||'',
        displayName:p.name||row?.displayName||'',lastSeenAtMs:Math.max(p.lastSeen||0,row?.lastSeenAtMs||0)
      });
    });
    return [...map.values()].sort((a,b)=>b.lastSeenAtMs-a.lastSeenAtMs);
  },[stored,directory.profiles,audience]);
  const legacyIds=useMemo(()=>new Set(stored.map(r=>r.uid)),[stored]);
  const summary = useMemo(() => {
    const now = Date.now();
    const dayAgo = now - 24 * 60 * 60 * 1000;
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const monthAgo = now - 30 * 24 * 60 * 60 * 1000;
    let active24h = 0;
    let active7d = 0;
    let active30d = 0;
    let totalSessions = 0;
    let organicOpened = 0;
    let inorganicOpened = 0;
    let totalCompleted = 0;
    let totalFavorites = 0;
    let totalHistory = 0;
    let pdfExports = 0;
    let usersWithPdf = 0;
    let usersWithCompleted = 0;
    let revealsTotal = 0;
    const themes = { dark: 0, light: 0, system: 0, adaptive: 0 };
    const modes = { feed: 0, canvas: 0 };
    const topOrganic = new Map<string, number>();
    const topInorganic = new Map<string, number>();

    for (const r of rows) {
      if (r.lastSeenAtMs >= dayAgo) active24h++;
      if (r.lastSeenAtMs >= weekAgo) active7d++;
      if (r.lastSeenAtMs >= monthAgo) active30d++;
      totalSessions += r.sessionsCount;
      organicOpened += r.organicOpenedCount;
      inorganicOpened += r.inorganicOpenedCount;
      revealsTotal += r.inorganicRevealsCount;
      const uComp = r.completedCount + r.inorganicCompletedCount;
      totalCompleted += uComp;
      totalFavorites += r.favoritesCount + r.inorganicFavoritesCount;
      totalHistory += r.historyCount;
      pdfExports += r.pdfExportsCount;
      if (r.pdfExportsCount > 0) usersWithPdf++;
      if (uComp > 0) usersWithCompleted++;
      if (r.themeMode) themes[r.themeMode]++;
      if (r.adaptiveDark) themes.adaptive++;
      if (r.defaultViewMode) modes[r.defaultViewMode]++;
      for (const id of [...(r.completedIds ?? []), ...(r.favoriteIds ?? []), ...(r.historyPaths ?? [])]) {
        const clean = id.replace(/\.[^.]+$/, '').split('/').pop() || id;
        topOrganic.set(clean, (topOrganic.get(clean) ?? 0) + 1);
      }
      for (const id of [...(r.inorganicCompletedIds ?? []), ...(r.inorganicFavoriteIds ?? [])]) {
        topInorganic.set(id, (topInorganic.get(id) ?? 0) + 1);
      }
    }

    const totalUsers = rows.length;
    const avgOpened = totalUsers > 0 ? ((organicOpened + inorganicOpened) / totalUsers).toFixed(1) : '0';
    const completionConv = organicOpened + inorganicOpened > 0
      ? Math.round((totalCompleted / (organicOpened + inorganicOpened)) * 100)
      : 0;

    return {
      totalUsers,
      active24h,
      active7d,
      active30d,
      totalSessions,
      organicOpened,
      inorganicOpened,
      revealsTotal,
      totalCompleted,
      totalFavorites,
      totalHistory,
      pdfExports,
      usersWithPdf,
      usersWithCompleted,
      avgOpened,
      completionConv,
      themes,
      modes,
      topOrganic: [...topOrganic.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10),
      topInorganic: [...topInorganic.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10),
    };
  }, [rows]);

  const sort=useUserSort();
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.email.toLowerCase().includes(q) ||
        r.displayName.toLowerCase().includes(q) ||
        r.uid.toLowerCase().includes(q) || !!directory.profiles?.get(r.uid)?.note.toLowerCase().includes(q),
    );
  }, [rows, query,directory.profiles]);

  const sortFields=(row:AdminUserStatsRow)=>{
    const p=directory.profiles?.get(row.uid);
    return {uid:row.uid,registered:p?.registered||row.createdAtMs||null,recent:row.lastSeenAtMs||null,duration:p?.seconds};
  };
  const filteredRows=[...matches].sort((a,b)=>sort.compare(sortFields(a),sortFields(b)));
  return (
    <div className="page-scroll">
      <div className="page-container">
        <div className="section-heading-row" style={{ flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page-title">Статистика пользователей</h1>
            <span className="admin-badge">
              <ShieldCheck size={13} />
              Админ
            </span>
          </div>

          <button
            type="button"
            className="btn-cta-secondary"
            style={{ width: 'auto', height: 38, padding: '0 14px' }}
            onClick={() => { setRefresh(n => n + 1); if (audience !== 'guest') void loadStats(); }}
            disabled={loading && audience!=='guest'}
          >
            <RefreshCw size={15} />
            Обновить
          </button>
        </div>

        <AnnouncementEditor onShowMessage={onShowMessage}/>
        {study && <div className="traffic-toggle traffic-audience">
          <button aria-pressed={!studyOpen} onClick={()=>setStudyOpen(false)}>Посещаемость</button>
          <button aria-pressed={studyOpen} onClick={()=>{setStudyOpen(true); setAudience('all');}}>Архив и достижения</button>
        </div>}
        {studyOpen && study ? <StudyAdmin {...study} accounts={rows} refresh={refresh} warning={error}/> : <>
        <div className="traffic-toggle traffic-audience">
          <button aria-pressed={audience === 'member'} onClick={() => setAudience('member')}>Зарегистрированные</button>
          <button aria-pressed={audience === 'guest'} onClick={() => setAudience('guest')}>Гости</button>
          <button aria-pressed={audience === 'all'} onClick={() => setAudience('all')}>Общая статистика</button>
        </div>
        {directory.panel}
        <p className="directory-hint">Время московское. Первый визит — самое раннее сохранённое посещение. Для старых аккаунтов дата создания профиля может отличаться от регистрации.</p>
        <TrafficReport directory={directory} key={audience} reload={refresh} days={days} setDays={setDays} accounts={rows} audience={audience} />
        {audience !== 'guest' && <>
        <h2 className="traffic-all">Все аккаунты · за всё время</h2>
        {!error && <div className="admin-kpi-grid">
          <div className="admin-kpi-card">
            <div className="admin-kpi-val">{summary.totalUsers}</div>
            <div className="admin-kpi-lbl">Всего пользователей</div>
          </div>
          <div className="admin-kpi-card">
            <div className="admin-kpi-val">{summary.active24h} / {summary.active7d} / {summary.active30d}</div>
            <div className="admin-kpi-lbl">Активны (24ч / 7д / 30д)</div>
          </div>
          <div className="admin-kpi-card">
            <div className="admin-kpi-val">{summary.totalSessions}</div>
            <div className="admin-kpi-lbl">Сессий</div>
          </div>
          <div className="admin-kpi-card">
            <div className="admin-kpi-val">{summary.avgOpened}</div>
            <div className="admin-kpi-lbl">Сред. открытий на чел.</div>
          </div>
          <div className="admin-kpi-card">
            <div className="admin-kpi-val">{summary.organicOpened}</div>
            <div className="admin-kpi-lbl">Открыто органики</div>
          </div>
          <div className="admin-kpi-card">
            <div className="admin-kpi-val">{summary.inorganicOpened}</div>
            <div className="admin-kpi-lbl">Открыто цепочек ({summary.revealsTotal} X)</div>
          </div>
          <div className="admin-kpi-card">
            <div className="admin-kpi-val">{summary.totalCompleted} ({summary.completionConv}%)</div>
            <div className="admin-kpi-lbl">Изучено / конверсия</div>
          </div>
          <div className="admin-kpi-card">
            <div className="admin-kpi-val">{summary.totalFavorites} / {summary.totalHistory}</div>
            <div className="admin-kpi-lbl">Избранное / история</div>
          </div>
          <div className="admin-kpi-card">
            <div className="admin-kpi-val">{summary.pdfExports} ({summary.usersWithPdf} чел.)</div>
            <div className="admin-kpi-lbl">Экспортов PDF</div>
          </div>
          <div className="admin-kpi-card">
            <div className="admin-kpi-val">{summary.modes.feed} / {summary.modes.canvas}</div>
            <div className="admin-kpi-lbl">Режим: Лента / Схема</div>
          </div>
          <div className="admin-kpi-card">
            <div className="admin-kpi-val">{summary.themes.dark} / {summary.themes.light} / {summary.themes.system}</div>
            <div className="admin-kpi-lbl">Темы: Тёмн / Светл / Сист</div>
          </div>
          <div className="admin-kpi-card">
            <div className="admin-kpi-val">{summary.usersWithCompleted}</div>
            <div className="admin-kpi-lbl">Польз. с изученными</div>
          </div>
        </div>}

        {!error && (summary.topOrganic.length > 0 || summary.topInorganic.length > 0) && (
          <div className="traffic-top" style={{ marginTop: 12, marginBottom: 16 }}>
            <div className="traffic-panel">
              <h3>Топ-10 синтезов (изучено / избр. / история)</h3>
              {summary.topOrganic.length === 0 && <p>Нет данных</p>}
              {summary.topOrganic.map(([name, cnt]) => (
                <div className="traffic-row" key={name}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
                  <b>{cnt}</b>
                </div>
              ))}
            </div>
            <div className="traffic-panel">
              <h3>Топ-10 неорг. цепочек (изучено / избр.)</h3>
              {summary.topInorganic.length === 0 && <p>Нет данных</p>}
              {summary.topInorganic.map(([name, cnt]) => (
                <div className="traffic-row" key={name}>
                  <span>{name}</span>
                  <b>{cnt}</b>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="account-toolbar">
        <div className="search-box" style={{ maxWidth: 420 }}>
          <Search size={17} color="var(--on-surface-variant)" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Имя, почта или текст заметки…"
          />
        </div>

        {sort.controls}</div>
        {sort.summary(filteredRows.map(row=>row.uid))}
        {error && rows.length>0 && <p role="alert">{error}</p>}
        {loading && !rows.length ? (
          <div className="section-card resources-empty-card">
            <div className="spinner" />
            <div className="resources-empty-desc">Загрузка статистики пользователей…</div>
          </div>
        ) : error && !rows.length ? (
          <div className="section-card resources-empty-card">
            <div className="resources-empty-title">Ошибка загрузки</div>
            <div className="resources-empty-desc" style={{ color: 'var(--error)' }}>
              {error}
            </div>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="section-card resources-empty-card">
            <div className="resources-empty-icon">
              <Users size={26} />
            </div>
            <div className="resources-empty-title">Пользователи не найдены</div>
            <div className="resources-empty-desc">
              {query ? 'Попробуйте изменить поисковый запрос.' : 'Пока никто не входил в аккаунт.'}
            </div>
          </div>
        ) : (
          <div className="section-card admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Пользователь</th>
                  <th>Заметка</th><th>Поддержка</th>
                  <th>Последний визит</th><th>Время на сайте</th>
                  <th>Сессии</th>
                  <th>Органика (откр / изуч / избр)</th>
                  <th>Неорганика (откр / изуч / избр / X)</th>
                  <th>PDF</th>
                  <th>Режим / Тема / Ист.</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((u) => {
                  const seconds=directory.profiles?.get(u.uid)?.seconds;
                  const initials = (u.displayName || u.email || '?').slice(0, 2).toUpperCase();
                  return (
                    <tr key={u.uid} hidden={!sort.matches(u.uid)}>
                      <td>
                        <div className="admin-user-cell">
                          {u.photoURL ? (
                            <img
                              src={u.photoURL}
                              alt=""
                              className="account-avatar"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <span className="account-avatar account-avatar-fallback">{initials}</span>
                          )}
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                              {u.displayName || 'Без имени'} <AccountStatus uid={u.uid} rank={sort.rank} identity={u.email||u.uid}/>
                            </div>
                            <div
                              style={{
                                fontSize: 12,
                                color: 'var(--on-surface-variant)',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {u.email || u.uid}
                            </div>
                            <ProfileDates profile={directory.profiles?.get(u.uid)} created={u.createdAtMs}/>
                          </div>
                        </div>
                      </td>
                      <td>{directory.note(u.uid,u.displayName||u.email||u.uid)}</td>
                      <td>
                        {editing === u.uid
                          ? <MembershipEditor uid={u.uid} close={() => setEditing(undefined)} />
                          : <button type="button" className="membership-manage" onClick={() => setEditing(u.uid)}>Статус</button>}
                      </td>
                      <td className="mono" style={{ fontSize: 12 }}>
                        {stamp(u.lastSeenAtMs)}
                      </td>
                      <td className="mono">{seconds==null?'—':time(seconds)}</td>
                      {legacyIds.has(u.uid)?<><td className="mono">{u.sessionsCount}</td>
                      <td className="mono">
                        {u.organicOpenedCount} / {u.completedCount} / {u.favoritesCount}
                      </td>
                      <td className="mono">
                        {u.inorganicOpenedCount} / {u.inorganicCompletedCount} /{' '}
                        {u.inorganicFavoritesCount} / {u.inorganicRevealsCount}
                      </td>
                      <td className="mono">{u.pdfExportsCount}</td>
                      <td className="mono" style={{ fontSize: 12 }}>
                        {(u.defaultViewMode === 'canvas' ? 'Схема' : u.defaultViewMode === 'feed' ? 'Лента' : '—')}
                        {' / '}
                        {(u.themeMode === 'dark' ? 'Тёмн' : u.themeMode === 'light' ? 'Светл' : u.themeMode === 'system' ? 'Сист' : '—')}
                        {' / '}
                        {u.historyCount}
                      </td>
                      </>:<td colSpan={5}>Нет данных профиля</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        </>}
        </>}
      </div>
    </div>
  );
};

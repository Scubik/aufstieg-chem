import React from 'react';
import {
  Cloud,
  Copy,
  ExternalLink,
  FlaskConical,
  Globe,
  History,
  LogIn,
  LogOut,
  MessageSquare,
  Send,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppThemeMode, ViewMode } from '../../types/models';
import type { SyncStatus } from '../../data/cloudSync';
import { AufstiegChairLogo } from '../../components/AufstiegLogo';
import { openExternalUrl } from '../../utils/telegram';

interface SettingsContactsScreenV2Props {
  themeMode: AppThemeMode;
  adaptiveDark: boolean;
  defaultViewMode: ViewMode;
  authUser: User | null;
  authBusy: boolean;
  isAdmin: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  isFirebaseConfigured: boolean;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onThemeModeChange: (m: AppThemeMode) => void;
  onAdaptiveDarkChange: (v: boolean) => void;
  onDefaultViewModeChange: (v: ViewMode) => void;
  onSwitchToClassic: () => void;
  onShowMessage: (msg: string) => void;
}

const SYNC_STATUS_LABEL: Record<SyncStatus, string> = {
  idle: 'Ожидание',
  syncing: 'Синхронизация…',
  synced: 'Синхронизировано',
  error: 'Ошибка синхронизации',
  offline: 'Локальный режим',
};

export const SettingsContactsScreenV2: React.FC<SettingsContactsScreenV2Props> = ({
  themeMode,
  adaptiveDark,
  defaultViewMode,
  authUser,
  authBusy,
  isAdmin,
  syncStatus,
  syncError,
  isFirebaseConfigured,
  onSignInGoogle,
  onSignOut,
  onThemeModeChange,
  onAdaptiveDarkChange,
  onDefaultViewModeChange,
  onSwitchToClassic,
  onShowMessage,
}) => {
  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onShowMessage(`Скопировано: ${text}`);
    } catch {
      onShowMessage(text);
    }
  };

  return (
    <div className="v2-scroll">
      <div className="v2-container">
        <div className="v2-page-header">
          <div>
            <h1 className="v2-page-title">Настройки и контакты</h1>
          </div>
        </div>

        <div className="v2-settings-grid">
          {/* Left Column: Appearance, Version Switcher & Cloud Sync */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="v2-card">
              <div className="v2-card-head">
                <h2 className="v2-card-title">Оформление и режим чтения</h2>
              </div>
              <div className="v2-card-body">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>Цветовая тема</div>
                  <div className="v2-segmented" style={{ width: 'fit-content' }}>
                    {(
                      [
                        ['system', 'Системная'],
                        ['light', 'Светлая'],
                        ['dark', 'Тёмная'],
                      ] as const
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        className={`v2-seg-item ${themeMode === mode ? 'active' : ''}`}
                        onClick={() => onThemeModeChange(mode)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divider" />

                <div className="setting-row">
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>Адаптивные светлые формулы в тёмной теме</div>
                    <div style={{ fontSize: 12.5, color: 'var(--v2-ink-muted)', marginTop: 2 }}>
                      Инвертировать монохромные структуры под тёмный холст (выкл. — классическая белая подложка)
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={adaptiveDark}
                    className={`switch-btn ${adaptiveDark ? 'on' : ''}`}
                    onClick={() => onAdaptiveDarkChange(!adaptiveDark)}
                  >
                    <span className="switch-knob" />
                  </button>
                </div>

                <div className="divider" />

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>Режим открытия органического синтеза</div>
                  <div className="v2-segmented" style={{ width: 'fit-content' }}>
                    {(
                      [
                        ['feed', 'Пошаговая лента'],
                        ['canvas', '2D-схема («змейка»)'],
                      ] as const
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        className={`v2-seg-item ${defaultViewMode === mode ? 'active' : ''}`}
                        onClick={() => onDefaultViewModeChange(mode)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divider" />

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>Классическая версия дизайна (v1)</div>
                    <div style={{ fontSize: 12.5, color: 'var(--v2-ink-muted)', marginTop: 2 }}>
                      Переключиться на классический интерфейс (v1).
                    </div>
                  </div>
                  <button type="button" className="v2-pill-btn" onClick={onSwitchToClassic}>
                    <History size={14} />
                    <span>Открыть старую версию</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="v2-card">
              <div className="v2-card-head">
                <h2 className="v2-card-title">Аккаунт и облачная синхронизация</h2>
                <span className={`sync-pill sync-pill-${syncStatus}`}>
                  {SYNC_STATUS_LABEL[syncStatus]}
                </span>
              </div>
              <div className="v2-card-body">
                {!isFirebaseConfigured ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Cloud size={19} color="var(--v2-ink-muted)" />
                      <span style={{ fontSize: 13.5, fontWeight: 600 }}>
                        Локальный режим
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--v2-ink-muted)', lineHeight: 1.5 }}>
                      Все избранные синтезы, изученные цепочки и история сохраняются в браузере. Для облачной синхронизации задайте переменные <code>VITE_FIREBASE_*</code> в <code>.env.local</code>.
                    </div>
                  </div>
                ) : authUser ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div className="account-row">
                      {authUser.photoURL ? (
                        <img
                          src={authUser.photoURL}
                          alt=""
                          className="account-avatar"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="account-avatar account-avatar-fallback">
                          {(authUser.displayName || authUser.email || '?').slice(0, 2).toUpperCase()}
                        </span>
                      )}

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 14.5, fontWeight: 700 }}>
                            {authUser.displayName || 'Пользователь'}
                          </span>
                          {isAdmin && (
                            <span className="admin-badge">
                              <ShieldCheck size={12} />
                              Админ
                            </span>
                          )}
                        </div>
                        <div
                          style={{
                            fontSize: 12.5,
                            color: 'var(--v2-ink-muted)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {authUser.email}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="v2-pill-btn"
                        onClick={onSignOut}
                        disabled={authBusy}
                      >
                        <LogOut size={14} />
                        <span>Выйти</span>
                      </button>
                    </div>
                    {syncError && (
                      <div style={{ fontSize: 12.5, color: 'var(--v2-error)' }}>{syncError}</div>
                    )}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ fontSize: 13, color: 'var(--v2-ink-muted)', lineHeight: 1.5 }}>
                      Войдите через Google, чтобы синхронизировать избранное, изученные синтезы, цепочки элементов и историю между компьютером и телефоном.
                    </div>
                    <div>
                      <button
                        type="button"
                        className="v2-btn primary"
                        onClick={onSignInGoogle}
                        disabled={authBusy}
                      >
                        <LogIn size={16} />
                        <span>{authBusy ? 'Вход…' : 'Войти через Google'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Brand Card, Community Links, Authors & Sources */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="v2-card">
              <div
                className="v2-card-body"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: '16px 18px' }}
              >
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 10,
                    background: 'var(--v2-btn-primary-bg)',
                    padding: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <AufstiegChairLogo strokeColor="#FFFFFF" flagColor="#93C5FD" />
                </div>
                <div>
                  <div style={{ fontFamily: 'var(--v2-font-display)', fontSize: 17, fontWeight: 700, color: 'var(--v2-ink)' }}>
                    Aufstieg | Химия
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--v2-ink-muted)', marginTop: 2 }}>
                    Образовательная платформа по олимпиадной и университетской химии
                  </div>
                </div>
              </div>
            </div>

            <div className="v2-card">
              <div className="v2-card-head">
                <h2 className="v2-card-title">Сообщество и обратная связь</h2>
              </div>
              <div>
                <V2LinkRow
                  icon={<Send size={18} color="var(--v2-accent)" />}
                  title="Telegram-канал Aufstieg"
                  subtitle="t.me/Aufchem"
                  onClick={() => openExternalUrl('https://t.me/Aufchem')}
                  onCopy={() => copyText('https://t.me/Aufchem')}
                />
                <div className="divider" />
                <V2LinkRow
                  icon={<MessageSquare size={18} color="var(--v2-accent)" />}
                  title="Сообщество ВКонтакте"
                  subtitle="vk.ru/Aufchem"
                  onClick={() => openExternalUrl('https://vk.ru/Aufchem')}
                  onCopy={() => copyText('https://vk.ru/Aufchem')}
                />
                <div className="divider" />
                <V2LinkRow
                  icon={<UserIcon size={18} color="var(--v2-teal)" />}
                  title="@Eadweardik"
                  subtitle="Написать в Telegram (идеи и баг-репорты)"
                  onClick={() => openExternalUrl('https://t.me/Eadweardik')}
                  onCopy={() => copyText('@Eadweardik')}
                />
                <div className="divider" />
                <V2LinkRow
                  icon={<UserIcon size={18} color="var(--v2-teal)" />}
                  title="@yasher2027"
                  subtitle="Написать в Telegram (поддержка проекта)"
                  onClick={() => openExternalUrl('https://t.me/yasher2027')}
                  onCopy={() => copyText('@yasher2027')}
                />
              </div>
            </div>

            <div className="v2-card">
              <div className="v2-card-head">
                <h2 className="v2-card-title">Источники данных</h2>
              </div>
              <div className="v2-card-body" style={{ paddingBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <FlaskConical size={19} color="var(--v2-accent)" style={{ marginTop: 2, flexShrink: 0 }} />
                  <div style={{ fontSize: 13, color: 'var(--v2-ink-muted)', lineHeight: 1.5 }}>
                    <strong style={{ color: 'var(--v2-ink)' }}>Chemistry By Design</strong> — коллекция полных органических синтезов научной группы проф. Джона Ньярдарсона (University of Arizona).
                  </div>
                </div>
              </div>
              <div className="divider" />
              <V2LinkRow
                icon={<Globe size={18} color="var(--v2-accent)" />}
                title="chemistrybydesign.oia.arizona.edu"
                subtitle="Открыть оригинальный портал University of Arizona"
                onClick={() => openExternalUrl('https://chemistrybydesign.oia.arizona.edu/')}
                onCopy={() => copyText('https://chemistrybydesign.oia.arizona.edu/')}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface V2LinkRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
  onCopy: () => void;
}

const V2LinkRow: React.FC<V2LinkRowProps> = ({ icon, title, subtitle, onClick, onCopy }) => (
  <div
    role="button"
    tabIndex={0}
    className="contact-row"
    style={{ padding: '12px 14px 12px 18px' }}
    onClick={onClick}
    onKeyDown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClick();
      }
    }}
  >
    <div style={{ flexShrink: 0, display: 'flex' }}>{icon}</div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--v2-ink)' }}>{title}</div>
      <div
        style={{
          fontSize: 12.5,
          color: 'var(--v2-ink-muted)',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {subtitle}
      </div>
    </div>
    <button
      type="button"
      className="v2-mini-action"
      aria-label="Скопировать"
      onClick={(e) => {
        e.stopPropagation();
        onCopy();
      }}
    >
      <Copy size={14} />
    </button>
    <ExternalLink size={15} style={{ marginLeft: 4, opacity: 0.55, flexShrink: 0 }} />
  </div>
);

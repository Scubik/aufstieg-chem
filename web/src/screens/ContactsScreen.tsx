import React from 'react';
import {
  Cloud,
  Copy,
  ExternalLink,
  FlaskConical,
  Globe,
  LogIn,
  LogOut,
  MessageSquare,
  Send,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppThemeMode, ViewMode } from '../types/models';
import type { SyncStatus } from '../data/cloudSync';
import { AufstiegChairLogo } from '../components/AufstiegLogo';
import { openExternalUrl } from '../utils/telegram';

interface ContactsScreenProps {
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
  onShowMessage: (msg: string) => void;
}

const SYNC_STATUS_LABEL: Record<SyncStatus, string> = {
  idle: 'Ожидание',
  syncing: 'Синхронизация…',
  synced: 'Синхронизировано',
  error: 'Ошибка синхронизации',
  offline: 'Локальный режим',
};

export const ContactsScreen: React.FC<ContactsScreenProps> = ({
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
    <div className="page-scroll">
      <div className="contacts-wrap">
        <h1 className="page-title">Контакты и настройки</h1>

        <div className="hero-card">
          <div className="hero-logo-box">
            <AufstiegChairLogo strokeColor="#FFFFFF" flagColor="#93C5FD" />
          </div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>Aufstieg | Химия</div>
        </div>

        <div>
          <div className="section-title">Аккаунт и синхронизация</div>
          <div className="section-card">
            {!isFirebaseConfigured ? (
              <div className="setting-block">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Cloud size={20} color="var(--on-surface-variant)" />
                  <div style={{ fontSize: 14, fontWeight: 600 }}>Облачная синхронизация не настроена</div>
                </div>
                <div style={{ fontSize: 13, color: 'var(--on-surface-variant)', lineHeight: 1.45 }}>
                  Добавьте переменные <code>VITE_FIREBASE_*</code> в окружение сборки, чтобы включить
                  вход через Google и синхронизацию прогресса.
                </div>
              </div>
            ) : authUser ? (
              <div className="setting-block">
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 15, fontWeight: 700 }}>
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
                        fontSize: 13,
                        color: 'var(--on-surface-variant)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {authUser.email}
                    </div>
                  </div>

                  <span className={`sync-pill sync-pill-${syncStatus}`}>
                    {SYNC_STATUS_LABEL[syncStatus]}
                  </span>
                </div>

                {syncError && (
                  <div style={{ fontSize: 12.5, color: 'var(--error)' }}>{syncError}</div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn-cta-secondary"
                    style={{ width: 'auto', height: 36, padding: '0 14px' }}
                    onClick={onSignOut}
                    disabled={authBusy}
                  >
                    <LogOut size={15} />
                    Выйти
                  </button>
                </div>
              </div>
            ) : (
              <div className="setting-block">
                <div style={{ fontSize: 14, fontWeight: 600 }}>Вход через Google</div>
                <div style={{ fontSize: 13, color: 'var(--on-surface-variant)', lineHeight: 1.45 }}>
                  Сохраняйте избранное, изученные синтезы и цепочки, историю просмотров и настройки
                  между устройствами.
                </div>
                <div>
                  <button
                    type="button"
                    className="btn-cta-primary"
                    style={{ width: 'auto', height: 40, padding: '0 16px' }}
                    onClick={onSignInGoogle}
                    disabled={authBusy}
                  >
                    <LogIn size={16} />
                    {authBusy ? 'Вход…' : 'Войти через Google'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="section-title">Наши ресурсы</div>
          <div className="section-card">
            <ContactRow
              icon={<Send size={20} color="var(--primary)" />}
              title="Telegram-канал"
              subtitle="t.me/Aufchem"
              onClick={() => openExternalUrl('https://t.me/Aufchem')}
              onCopy={() => copyText('https://t.me/Aufchem')}
            />
            <div className="divider" />
            <ContactRow
              icon={<MessageSquare size={20} color="var(--primary)" />}
              title="Группа ВКонтакте"
              subtitle="vk.ru/Aufchem"
              onClick={() => openExternalUrl('https://vk.ru/Aufchem')}
              onCopy={() => copyText('https://vk.ru/Aufchem')}
            />
          </div>
        </div>

        <div>
          <div className="section-title">Поддержка и обратная связь</div>
          <div className="section-card">
            <div
              style={{
                padding: '10px 16px 6px',
                fontSize: 13.5,
                color: 'var(--on-surface-variant)',
              }}
            >
              Нашли ошибку или есть идея для улучшения — напишите нам в Telegram:
            </div>
            <ContactRow
              icon={<UserIcon size={20} color="var(--primary)" />}
              title="@Eadweardik"
              subtitle="t.me/Eadweardik"
              onClick={() => openExternalUrl('https://t.me/Eadweardik')}
              onCopy={() => copyText('@Eadweardik')}
            />
            <div className="divider" />
            <ContactRow
              icon={<UserIcon size={20} color="var(--primary)" />}
              title="@yasher2027"
              subtitle="t.me/yasher2027"
              onClick={() => openExternalUrl('https://t.me/yasher2027')}
              onCopy={() => copyText('@yasher2027')}
            />
          </div>
        </div>

        <div>
          <div className="section-title">Оригинальный ресурс</div>
          <div className="section-card">
            <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <FlaskConical size={22} color="var(--primary)" />
                <div>
                  <div style={{ fontSize: 15.5, fontWeight: 600 }}>Chemistry By Design</div>
                  <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                    Prof. Jon T. Njardarson Group · University of Arizona
                  </div>
                </div>
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--on-surface-variant)', lineHeight: 1.4 }}>
                База полных синтезов и реакционных схем основана на образовательном проекте
                Chemistry By Design Университета Аризоны.
              </div>
            </div>
            <div className="divider" />
            <ContactRow
              icon={<Globe size={20} color="var(--primary)" />}
              title="Открыть Chemistry By Design"
              subtitle="chemistrybydesign.oia.arizona.edu"
              onClick={() => openExternalUrl('https://chemistrybydesign.oia.arizona.edu/')}
              onCopy={() => copyText('https://chemistrybydesign.oia.arizona.edu/')}
            />
          </div>
        </div>

        <div>
          <div className="section-title">Оформление и настройки</div>
          <div className="section-card">
            <div className="setting-block">
              <div style={{ fontSize: 14, fontWeight: 600 }}>Тема приложения</div>
              <div className="segmented">
                {(
                  [
                    ['system', 'Система'],
                    ['light', 'Светлая'],
                    ['dark', 'Тёмная'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    className={`seg-btn ${themeMode === mode ? 'active' : ''}`}
                    onClick={() => onThemeModeChange(mode)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divider" />

            <div className="setting-block">
              <div className="setting-row">
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>Тёмный стиль формул</div>
                  <div style={{ fontSize: 13, color: 'var(--on-surface-variant)', marginTop: 2 }}>
                    В тёмной теме рисовать светлые формулы на тёмных карточках (выкл. — белая
                    бумага)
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
            </div>

            <div className="divider" />

            <div className="setting-block">
              <div style={{ fontSize: 14, fontWeight: 600 }}>Режим открытия синтеза</div>
              <div className="segmented">
                {(
                  [
                    ['feed', 'Лента'],
                    ['canvas', 'Схема'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    className={`seg-btn ${defaultViewMode === mode ? 'active' : ''}`}
                    onClick={() => onDefaultViewModeChange(mode)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ContactRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
  onCopy: () => void;
}

const ContactRow: React.FC<ContactRowProps> = ({ icon, title, subtitle, onClick, onCopy }) => (
  <div
    role="button"
    tabIndex={0}
    className="contact-row"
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
      <div style={{ fontSize: 14.5, fontWeight: 500 }}>{title}</div>
      <div
        style={{
          fontSize: 13,
          color: 'var(--on-surface-variant)',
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
      className="card-icon-btn"
      aria-label="Скопировать"
      onClick={(e) => {
        e.stopPropagation();
        onCopy();
      }}
    >
      <Copy size={17} />
    </button>
    <ExternalLink size={16} style={{ marginRight: 8, opacity: 0.65, flexShrink: 0 }} />
  </div>
);

import { CustomSelect } from '../v2/components/CustomSelect';
import { filenames } from '../data/libraryBooks';
import './library.css';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ClipboardList,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type { ResourceInput, ResourceItem } from '../types/models';
import {
  createResource,
  deleteResource,
  HIDDEN_RESOURCE_CATEGORY,
  hideBuiltInResource,
  saveResourceById,
  subscribeResources,
  updateResource,
} from '../data/resourcesRepository';
import {
  DEFAULT_RESOURCES,
  FORMAT_PRESETS,
  SUBJECT_PRESETS,
  formatResourceCategory,
  parseResourceCategory,
} from '../data/defaultResources';
import { openExternalUrl } from '../utils/telegram';

interface ResourcesScreenProps {
  isAdmin: boolean;
  isFirebaseConfigured: boolean;
  onShowMessage: (msg: string) => void;
  hideToolbar?: boolean;
  externalQuery?: string;
  onExternalQueryChange?: (q: string) => void;
  externalSubject?: string;
  onExternalSubjectChange?: (s: string) => void;
  externalFormat?: string;
  onExternalFormatChange?: (f: string) => void;
}

interface EnrichedResource {
  item: ResourceItem;
  subject: string;
  format: string;
  domain: string;
  isBuiltIn: boolean;
}

interface EditorFormState {
  title: string;
  description: string;
  url: string;
  subject: string;
  format: string;
  order: number;
}

const EMPTY_FORM: EditorFormState = {
  title: '',
  description: '',
  url: '',
  subject: 'Органика',
  format: 'Сайты',
  order: 100,
};

function normalizeUrl(url: string): string {
  return url.trim().replace(/\/+$/, '').toLowerCase();
}

function extractDomain(url: string): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

function getSubjectDotClass(subject: string): string {
  switch (subject) {
    case 'Неорганика':
      return 'inorganic';
    case 'Физхимия':
      return 'physical';
    case 'Аналитика':
      return 'analytical';
    case 'Общее':
      return 'general';
    default:
      return '';
  }
}

function renderSourceIcon(url: string, format: string): React.ReactNode {
  const lowerUrl = url.toLowerCase();
  if (lowerUrl.endsWith('.pdf') || lowerUrl.includes('.pdf?')) {
    return <FileText size={14} />;
  }
  if (
    format === 'Видео' ||
    lowerUrl.includes('youtube.com') ||
    lowerUrl.includes('youtu.be')
  ) {
    return <Video size={14} />;
  }
  if (lowerUrl.includes('t.me/')) {
    return <Send size={14} />;
  }
  if (format === 'Задачи') {
    return <ClipboardList size={14} />;
  }
  if (format === 'Конспекты' || format === 'Учебники' || format === 'Справочники') {
    return <BookOpen size={14} />;
  }
  return <Globe size={14} />;
}

export const ResourcesScreen: React.FC<ResourcesScreenProps> = ({
  isAdmin,
  isFirebaseConfigured,
  onShowMessage,
  hideToolbar = false,
  externalQuery,
  onExternalQueryChange,
  externalSubject,
  onExternalSubjectChange,
  externalFormat,
  onExternalFormatChange,
}) => {
  const [remoteItems, setRemoteItems] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const [internalQuery, setInternalQuery] = useState('');
  const [internalSubject, setInternalSubject] = useState<string>('all');
  const [internalFormat, setInternalFormat] = useState<string>('all');

  const query = externalQuery ?? internalQuery;
  const setQuery = onExternalQueryChange ?? setInternalQuery;
  const activeSubject = externalSubject ?? internalSubject;
  const setActiveSubject = onExternalSubjectChange ?? setInternalSubject;
  const activeFormat = externalFormat ?? internalFormat;
  const setActiveFormat = onExternalFormatChange ?? setInternalFormat;

  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [collapsedSubjects, setCollapsedSubjects] = useState<Set<string>>(() => new Set());

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingIsBuiltIn, setEditingIsBuiltIn] = useState(false);
  const [form, setForm] = useState<EditorFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    return subscribeResources(
      (list) => {
        setRemoteItems(list);
        setLoading(false);
      },
      (err) => {
        setError(err);
        setLoading(false);
      },
    );
  }, [isFirebaseConfigured]);

  useEffect(() => {
    if (hideToolbar) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hideToolbar]);

  const mergedItems = useMemo<EnrichedResource[]>(() => {
    const seenIds = new Set<string>();
    const seenUrls = new Set<string>();
    const remoteIds = new Set<string>();
    const combined: ResourceItem[] = [];

    for (const r of remoteItems) {
      seenIds.add(r.id);
      remoteIds.add(r.id);
      if (r.category === HIDDEN_RESOURCE_CATEGORY) {
        continue;
      }
      const norm = normalizeUrl(r.url);
      if (norm) seenUrls.add(norm);
      combined.push(r);
    }

    for (const def of DEFAULT_RESOURCES) {
      if (seenIds.has(def.id)) continue;
      const norm = normalizeUrl(def.url);
      if (norm && seenUrls.has(norm)) continue;
      combined.push(def);
    }

    combined.sort((a, b) => a.order - b.order || b.createdAtMs - a.createdAtMs);

    return combined.map((item) => {
      const { subject, format } = parseResourceCategory(item.category);
      return {
        item,
        subject,
        format,
        domain: extractDomain(item.url),
        isBuiltIn: item.id.startsWith('builtin-') && !remoteIds.has(item.id),
      };
    });
  }, [remoteItems]);

  const subjectCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of mergedItems) {
      counts.set(entry.subject, (counts.get(entry.subject) ?? 0) + 1);
    }
    const ordered: Array<[string, number]> = [];
    for (const s of SUBJECT_PRESETS) {
      const c = counts.get(s);
      if (c) ordered.push([s, c]);
    }
    for (const [s, c] of counts.entries()) {
      if (!(SUBJECT_PRESETS as readonly string[]).includes(s)) {
        ordered.push([s, c]);
      }
    }
    return ordered;
  }, [mergedItems]);

  const availableFormats = useMemo(() => {
    const present = new Set<string>();
    for (const entry of mergedItems) {
      if (entry.format) present.add(entry.format);
    }
    const ordered: string[] = [];
    for (const f of FORMAT_PRESETS) {
      if (present.has(f)) ordered.push(f);
    }
    for (const f of present) {
      if (!(FORMAT_PRESETS as readonly string[]).includes(f)) {
        ordered.push(f);
      }
    }
    return ordered;
  }, [mergedItems]);

  const [scope,setScope]=useState<'books'|'more'|'all'>('books');
  const effectiveScope: 'books'|'more'|'all' = isAdmin ? scope : 'books';
  const [sort,setSort]=useState('catalog');
  const inLibrary=(url:string)=>/^https?:\/\/t\.me\/aufchem_lib\/\d+/i.test(url);
  const bookCount=mergedItems.filter(e=>inLibrary(e.item.url)).length;
  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/ё/g, 'е');
    return mergedItems.filter((entry) => {
      if (!isAdmin && !inLibrary(entry.item.url)) return false;
      if (activeSubject !== 'all' && entry.subject !== activeSubject) return false;
      if (activeFormat !== 'all' && entry.format !== activeFormat) return false;
      if(effectiveScope!=='all' && inLibrary(entry.item.url)!==(effectiveScope==='books'))return false;
      const haystack=[entry.item.title,entry.item.description,entry.subject,entry.format,entry.domain,
        filenames.get(entry.item.id)||''].join(' ').toLowerCase().replace(/ё/g,'е');
      return q.split(/\s+/).every(word=>haystack.includes(word));
    }).sort((a,b)=>sort==='title'?a.item.title.localeCompare(b.item.title,'ru',{numeric:true}):
      sort==='author'?a.item.description.localeCompare(b.item.description,'ru'):0);
  }, [mergedItems, query, activeSubject, activeFormat, effectiveScope, sort, isAdmin]);

  const groupedItems = useMemo(() => {
    const groups = new Map<string, EnrichedResource[]>();
    for (const entry of filteredItems) {
      const list = groups.get(entry.subject);
      if (list) list.push(entry);
      else groups.set(entry.subject, [entry]);
    }

    const result: Array<{ subject: string; entries: EnrichedResource[] }> = [];
    for (const s of SUBJECT_PRESETS) {
      const entries = groups.get(s);
      if (entries?.length) result.push({ subject: s, entries });
    }
    for (const [s, entries] of groups.entries()) {
      if (!(SUBJECT_PRESETS as readonly string[]).includes(s)) {
        result.push({ subject: s, entries });
      }
    }
    return result;
  }, [filteredItems]);

  const hasActiveFilters =
    query.trim().length > 0 || activeSubject !== 'all' || activeFormat !== 'all';

  const resetFilters = () => {
    setQuery('');
    setActiveSubject('all');
    setActiveFormat('all');
  };

  const toggleExpandRow = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleGroupCollapse = (subject: string) => {
    setCollapsedSubjects((prev) => {
      const next = new Set(prev);
      if (next.has(subject)) next.delete(subject);
      else next.add(subject);
      return next;
    });
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      onShowMessage('Ссылка скопирована');
    } catch {
      onShowMessage(url);
    }
  };

  const openCreateModal = () => {
    const maxOrder = mergedItems.reduce((m, e) => Math.max(m, e.item.order), 0);
    setEditingId(null);
    setEditingIsBuiltIn(false);
    setForm({
      ...EMPTY_FORM,
      order: maxOrder + 10,
    });
    setEditorOpen(true);
  };

  const openEditModal = (entry: EnrichedResource) => {
    setEditingId(entry.item.id);
    setEditingIsBuiltIn(entry.isBuiltIn);
    setForm({
      title: entry.item.title,
      description: entry.item.description,
      url: entry.item.url,
      subject: entry.subject,
      format: entry.format,
      order: entry.item.order,
    });
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const title = form.title.trim();
    const url = form.url.trim();
    if (!title) {
      onShowMessage('Введите название ресурса');
      return;
    }
    if (url && !/^https?:\/\//i.test(url)) {
      onShowMessage('Ссылка должна начинаться с http:// или https://');
      return;
    }

    const payload: ResourceInput = {
      title,
      description: form.description,
      url,
      category: formatResourceCategory(form.subject, form.format),
      order: form.order,
    };

    setSaving(true);
    try {
      if (editingId) {
        if (editingIsBuiltIn) {
          await saveResourceById(editingId, payload);
        } else {
          await updateResource(editingId, payload);
        }
        onShowMessage('Ресурс обновлён');
      } else {
        await createResource(payload);
        onShowMessage('Ресурс добавлен');
      }
      setEditorOpen(false);
      setEditingId(null);
      setEditingIsBuiltIn(false);
    } catch (err) {
      onShowMessage(err instanceof Error ? err.message : 'Не удалось сохранить ресурс');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry: EnrichedResource) => {
    const { item, isBuiltIn } = entry;
    if (deletingId) return;
    if (!window.confirm(`Удалить ресурс «${item.title}»?`)) return;
    setDeletingId(item.id);
    try {
      if (isBuiltIn || item.id.startsWith('builtin-')) {
        await hideBuiltInResource(item.id);
      } else {
        await deleteResource(item.id);
      }
      onShowMessage('Ресурс удалён');
    } catch (err) {
      onShowMessage(err instanceof Error ? err.message : 'Не удалось удалить ресурс');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="page-scroll">
      <div className="page-container">
        <div className="reg-page-head">
          <div className="reg-title-row">
            <h1 className="page-title">Библиотека</h1>
            {isAdmin && <span className="admin-badge">Админ</span>}
            <span className="reg-count-meta mono">
              Показано {filteredItems.length} из {scope==='all'?mergedItems.length:scope==='books'?bookCount:mergedItems.length-bookCount}
            </span>
            {hasActiveFilters && (
              <button type="button" className="reg-reset-link" onClick={resetFilters}>
                Сбросить
              </button>
            )}
          </div>

          {isAdmin && isFirebaseConfigured && (
            <button
              type="button"
              className="btn-cta-primary"
              style={{ width: 'auto', height: 36, padding: '0 14px' }}
              onClick={openCreateModal}
            >
              <Plus size={15} />
              Добавить ресурс
            </button>
          )}
        </div>

        <div className="lib-tools">
          {isAdmin && (
          <div className="lib-tabs" role="group" aria-label="Раздел библиотеки">
            {(['books','more','all'] as const).map((id,i)=><button type="button" key={id}
              aria-pressed={effectiveScope===id} onClick={()=>{setScope(id);setSort('catalog');setActiveFormat('all');setActiveSubject('all');}}>
              {['Книги','Другие материалы','Все'][i]}</button>)}
          </div>
          )}
          <CustomSelect
            ariaLabel="Раздел химии"
            value={activeSubject}
            onChange={(val) => setActiveSubject(val)}
            options={[
              { value: 'all', label: 'Все разделы' },
              ...subjectCounts.map(([name]) => ({ value: name, label: name })),
            ]}
          />
          <CustomSelect
            ariaLabel="Сортировка библиотеки"
            value={sort}
            onChange={(val) => setSort(val)}
            options={[
              { value: 'catalog', label: 'По умолчанию' },
              { value: 'title', label: 'По названию' },
              ...(scope === 'books' ? [{ value: 'author', label: 'По автору' }] : []),
            ]}
          />
          <a href="https://t.me/Aufchem_lib" target="_blank" rel="noopener noreferrer"><Send size={14}/>Канал библиотеки</a>
        </div>
        {!hideToolbar && (
        <div className="reg-toolbar">
          <div className="reg-toolbar-top">
            <div className={`reg-search-box ${query ? 'has-value' : ''}`}>
              <Search size={14} className="reg-search-icon" />
              <input
                ref={searchInputRef}
                type="text"
                className="reg-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск по названию, описанию, домену…"
                aria-label="Поиск ресурсов"
              />
              <span className="reg-search-kbd">/</span>
              {query && (
                <button
                  type="button"
                  className="reg-search-clear"
                  onClick={() => setQuery('')}
                  aria-label="Очистить поиск"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="reg-filter-row">
            <div className="reg-filter-group">
              <span className="reg-filter-label">Раздел</span>
              <div className="reg-pill-strip">
                <button
                  type="button"
                  className={`reg-pill-btn ${activeSubject === 'all' ? 'active' : ''}`}
                  onClick={() => setActiveSubject('all')}
                >
                  <span>Все</span>
                  <span className="reg-pill-count">{mergedItems.length}</span>
                </button>
                {subjectCounts.map(([subject, count]) => (
                  <button
                    key={subject}
                    type="button"
                    className={`reg-pill-btn ${activeSubject === subject ? 'active' : ''}`}
                    onClick={() => setActiveSubject(subject)}
                  >
                    <span>{subject}</span>
                    <span className="reg-pill-count">{count}</span>
                  </button>
                ))}
              </div>
            </div>

            {availableFormats.length > 0 && (
              <div className="reg-filter-group">
                <span className="reg-filter-label">Формат</span>
                <div className="reg-format-strip">
                  <button
                    type="button"
                    className={`reg-format-btn ${activeFormat === 'all' ? 'active' : ''}`}
                    onClick={() => setActiveFormat('all')}
                  >
                    Все
                  </button>
                  {availableFormats.map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      className={`reg-format-btn ${activeFormat === fmt ? 'active' : ''}`}
                      onClick={() => setActiveFormat(fmt)}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        )}

        {loading && mergedItems.length === 0 ? (
          <div className="section-card resources-empty-card">
            <div className="spinner" />
            <div className="resources-empty-desc">Загрузка ресурсов…</div>
          </div>
        ) : (
          <>
            {error && (
              <div className="reg-error-banner">
                Не удалось синхронизировать облачные ресурсы ({error}). Показан встроенный каталог.
              </div>
            )}

            {groupedItems.length === 0 ? (
              <div className="section-card resources-empty-card">
                <div className="resources-empty-icon">
                  <BookOpen size={26} />
                </div>
                <div className="resources-empty-title">Ничего не найдено</div>
                <div className="resources-empty-desc">
                  Попробуйте изменить запрос или сбросить активные фильтры.
                </div>
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="btn-cta-secondary"
                    style={{ width: 'auto', marginTop: 4, padding: '0 14px', height: 36 }}
                    onClick={resetFilters}
                  >
                    Сбросить фильтры
                  </button>
                )}
              </div>
            ) : (
              scope==='books' ? <div className="lib-list">
                {filteredItems.map(entry=>{
                  const {item,subject}=entry;
                  return <div key={item.id} className="lib-row">
                    <a href={item.url} target="_blank" rel="noopener noreferrer">
                      <span className="lib-icon" data-topic={subject}><BookOpen size={19}/></span>
                      <span className="lib-text"><strong>{item.title}</strong><small>{item.description}</small></span>
                      <span className="lib-subject">{subject}</span>
                      <span className="lib-open">Telegram <ExternalLink size={14}/></span>
                    </a>
                  </div>;
                })}
              </div> :
              <div className="reg-shell">
                <div className="reg-head reg-col-grid">
                  <div />
                  <div>Ресурс</div>
                  <div>Описание</div>
                  <div className="col-right">Источник</div>
                  <div className="col-right">Ссылка</div>
                </div>

                {groupedItems.map(({ subject, entries }) => {
                  const isCollapsed = collapsedSubjects.has(subject);
                  const dotClass = getSubjectDotClass(subject);
                  return (
                    <section
                      key={subject}
                      className={`reg-group-section ${isCollapsed ? 'collapsed' : ''}`}
                    >
                      <button
                        type="button"
                        className="reg-group-header"
                        onClick={() => toggleGroupCollapse(subject)}
                        aria-expanded={!isCollapsed}
                      >
                        <div className="reg-group-header-left">
                          <ChevronDown size={14} className="reg-group-chevron" />
                          <span className={`reg-group-dot ${dotClass}`} />
                          <span className="reg-group-title">{subject}</span>
                        </div>
                        <span className="reg-group-count">{entries.length}</span>
                      </button>

                      <div className="reg-group-rows">
                        {entries.map((entry) => {
                          const { item, format, domain } = entry;
                          const isExpanded = expandedIds.has(item.id);
                          return (
                            <div
                              key={item.id}
                              className={`reg-row-wrap ${isExpanded ? 'expanded' : ''}`}
                            >
                              <div
                                role="button"
                                tabIndex={0}
                                className="reg-row reg-col-grid"
                                onClick={() => toggleExpandRow(item.id)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    toggleExpandRow(item.id);
                                  }
                                }}
                                aria-expanded={isExpanded}
                              >
                                <div className="reg-src-icon" title={format}>
                                  {renderSourceIcon(item.url, format)}
                                </div>

                                <div className="reg-identity">
                                  <div className="reg-title-line">
                                    <span className="reg-title">{item.title}</span>
                                    <span className="reg-format-tag">{format}</span>
                                  </div>
                                  {item.description && (
                                    <div className="reg-mobile-desc">{item.description}</div>
                                  )}
                                </div>

                                <div className="reg-comment">{item.description || '—'}</div>

                                <div className="reg-domain">{domain || '—'}</div>

                                <div
                                  className="reg-open-cell"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {isAdmin && isFirebaseConfigured && (
                                    <>
                                      <button
                                        type="button"
                                        className="reg-admin-btn"
                                        aria-label="Редактировать"
                                        title="Редактировать"
                                        onClick={() => openEditModal(entry)}
                                      >
                                        <Pencil size={13} />
                                      </button>
                                      <button
                                        type="button"
                                        className="reg-admin-btn danger"
                                        aria-label="Удалить"
                                        title="Удалить"
                                        disabled={deletingId === item.id}
                                        onClick={() => handleDelete(entry)}
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </>
                                  )}
                                  {item.url && (
                                    <button
                                      type="button"
                                      className="reg-open-btn"
                                      onClick={() => openExternalUrl(item.url)}
                                    >
                                      <span>Открыть</span>
                                      <ExternalLink size={12} />
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div className="reg-row-detail">
                                <div className="reg-detail-text">
                                  {item.description || 'Описание отсутствует.'}
                                </div>
                                {item.url && (
                                  <div className="reg-detail-meta">
                                    <button
                                      type="button"
                                      className="reg-copy-btn"
                                      onClick={() => copyLink(item.url)}
                                    >
                                      <Copy size={12} />
                                      <span>Скопировать ссылку</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="reg-open-btn"
                                      onClick={() => openExternalUrl(item.url)}
                                    >
                                      <span>Открыть ресурс</span>
                                      <ExternalLink size={12} />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {editorOpen && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (!saving) setEditorOpen(false);
          }}
        >
          <form
            className="modal-card resource-form"
            style={{ maxWidth: 480 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSave}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 17, fontWeight: 700 }}>
                {editingId ? 'Редактировать ресурс' : 'Новый ресурс'}
              </div>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 32, height: 32 }}
                onClick={() => setEditorOpen(false)}
                disabled={saving}
                aria-label="Закрыть"
              >
                <X size={16} />
              </button>
            </div>

            <label className="form-field">
              <span>Название *</span>
              <input
                type="text"
                required
                maxLength={160}
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Например, Клейден — Органическая химия"
              />
            </label>

            <div className="form-field">
              <span>Раздел</span>
              <div className="chips-row" style={{ marginBottom: 2 }}>
                {SUBJECT_PRESETS.map((subj) => (
                  <button
                    key={subj}
                    type="button"
                    className={`chip ${form.subject === subj ? 'selected' : ''}`}
                    style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                    onClick={() => setForm((f) => ({ ...f, subject: subj }))}
                  >
                    {subj}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-field">
              <span>Формат</span>
              <div className="chips-row" style={{ marginBottom: 2 }}>
                {FORMAT_PRESETS.map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    className={`chip ${form.format === fmt ? 'selected' : ''}`}
                    style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                    onClick={() => setForm((f) => ({ ...f, format: fmt }))}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            <label className="form-field">
              <span>Ссылка (URL)</span>
              <input
                type="url"
                maxLength={1000}
                value={form.url}
                onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
                placeholder="https://..."
              />
            </label>

            <label className="form-field">
              <span>Описание</span>
              <textarea
                rows={3}
                maxLength={1000}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Краткое описание материала…"
              />
            </label>

            <label className="form-field">
              <span>Порядок сортировки</span>
              <input
                type="number"
                min={0}
                max={100000}
                value={form.order}
                onChange={(e) =>
                  setForm((f) => ({ ...f, order: Math.max(0, Number(e.target.value) || 0) }))
                }
              />
            </label>

            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <button
                type="button"
                className="btn-outline"
                onClick={() => setEditorOpen(false)}
                disabled={saving}
              >
                Отмена
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Сохранение…' : editingId ? 'Сохранить' : 'Добавить'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

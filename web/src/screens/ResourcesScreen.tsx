import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, ExternalLink, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { ResourceInput, ResourceItem } from '../types/models';
import {
  createResource,
  deleteResource,
  subscribeResources,
  updateResource,
} from '../data/resourcesRepository';
import { openExternalUrl } from '../utils/telegram';

interface ResourcesScreenProps {
  isAdmin: boolean;
  isFirebaseConfigured: boolean;
  onShowMessage: (msg: string) => void;
}

const CATEGORY_PRESETS = ['Учебники', 'Справочники', 'Задачи', 'Видео', 'Сайты', 'Другое'];

const EMPTY_FORM: ResourceInput = {
  title: '',
  description: '',
  url: '',
  category: 'Учебники',
  order: 0,
};

export const ResourcesScreen: React.FC<ResourcesScreenProps> = ({
  isAdmin,
  isFirebaseConfigured,
  onShowMessage,
}) => {
  const [items, setItems] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ResourceInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    return subscribeResources(
      (list) => {
        setItems(list);
        setLoading(false);
      },
      (err) => {
        setError(err);
        setLoading(false);
      },
    );
  }, [isFirebaseConfigured]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const it of items) {
      if (it.category) set.add(it.category);
    }
    return Array.from(set);
  }, [items]);

  const filteredItems = useMemo(() => {
    if (activeCategory === 'all') return items;
    return items.filter((it) => it.category === activeCategory);
  }, [items, activeCategory]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      order: items.length > 0 ? Math.max(...items.map((i) => i.order)) + 10 : 10,
    });
    setEditorOpen(true);
  };

  const openEditModal = (item: ResourceItem) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      description: item.description,
      url: item.url,
      category: item.category,
      order: item.order,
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

    setSaving(true);
    try {
      if (editingId) {
        await updateResource(editingId, form);
        onShowMessage('Ресурс обновлён');
      } else {
        await createResource(form);
        onShowMessage('Ресурс добавлен');
      }
      setEditorOpen(false);
      setEditingId(null);
    } catch (err) {
      onShowMessage(err instanceof Error ? err.message : 'Не удалось сохранить ресурс');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: ResourceItem) => {
    if (deletingId) return;
    if (!window.confirm(`Удалить ресурс «${item.title}»?`)) return;
    setDeletingId(item.id);
    try {
      await deleteResource(item.id);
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
        <div className="section-heading-row" style={{ flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page-title">Ресурсы</h1>
            {isAdmin && <span className="admin-badge">Админ</span>}
          </div>

          {isAdmin && isFirebaseConfigured && (
            <button
              type="button"
              className="btn-cta-primary"
              style={{ width: 'auto', height: 38, padding: '0 14px' }}
              onClick={openCreateModal}
            >
              <Plus size={16} />
              Добавить ресурс
            </button>
          )}
        </div>

        {categories.length > 0 && (
          <div className="chips-row">
            <button
              type="button"
              className={`chip ${activeCategory === 'all' ? 'selected' : ''}`}
              onClick={() => setActiveCategory('all')}
            >
              Все ({items.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip ${activeCategory === cat ? 'selected' : ''}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="section-card resources-empty-card">
            <div className="spinner" />
            <div className="resources-empty-desc">Загрузка ресурсов…</div>
          </div>
        ) : error ? (
          <div className="section-card resources-empty-card">
            <div className="resources-empty-title">Не удалось загрузить ресурсы</div>
            <div className="resources-empty-desc" style={{ color: 'var(--error)' }}>
              {error}
            </div>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="section-card resources-empty-card">
            <div className="resources-empty-icon">
              <BookOpen size={28} />
            </div>
            <div className="resources-empty-title">Раздел пока пуст</div>
            <div className="resources-empty-desc">
              {isAdmin
                ? 'Вы вошли как администратор — добавьте первый учебник, справочник или полезную ссылку.'
                : 'Здесь появятся полезные материалы, справочники и ресурсы по химии.'}
            </div>
            {isAdmin && isFirebaseConfigured && (
              <button
                type="button"
                className="btn-cta-primary"
                style={{ width: 'auto', marginTop: 6, padding: '0 16px' }}
                onClick={openCreateModal}
              >
                <Plus size={16} />
                Добавить первый ресурс
              </button>
            )}
          </div>
        ) : (
          <div className="resources-grid">
            {filteredItems.map((item) => (
              <div key={item.id} className="resource-card">
                <div className="resource-card-top">
                  <span className="stage-pill">{item.category}</span>
                  {isAdmin && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <button
                        type="button"
                        className="card-icon-btn"
                        aria-label="Редактировать"
                        onClick={() => openEditModal(item)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="card-icon-btn"
                        aria-label="Удалить"
                        disabled={deletingId === item.id}
                        onClick={() => handleDelete(item)}
                      >
                        <Trash2 size={15} color="var(--error)" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="resource-card-title">{item.title}</div>

                {item.description && (
                  <div className="resource-card-desc">{item.description}</div>
                )}

                {item.url && (
                  <div className="resource-card-foot">
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => openExternalUrl(item.url)}
                    >
                      <span>Открыть ресурс</span>
                      <ExternalLink size={14} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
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
              <span>Категория</span>
              <div className="chips-row" style={{ marginBottom: 4 }}>
                {CATEGORY_PRESETS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`chip ${form.category === cat ? 'selected' : ''}`}
                    style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                    onClick={() => setForm((f) => ({ ...f, category: cat }))}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <input
                type="text"
                maxLength={60}
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                placeholder="Категория"
              />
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

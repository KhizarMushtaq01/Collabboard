import { useEffect, useState, useRef } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  Plus, Search, Loader2, StickyNote, Trash2, Pin,
  ArrowLeft, Save, Tag, Folder, MoreHorizontal
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';

// ── Notes List ────────────────────────────────────────────────────────────────
export default function Notes() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  const fetchNotes = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: 50 });
      if (search) params.set('search', search);
      const { data } = await api.get(`/notes?${params}`);
      setNotes(data.notes || []);
    } catch { toast.error('Failed to load notes'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchNotes(); }, [search]);

  const createNote = async () => {
    setCreating(true);
    try {
      const { data } = await api.post('/notes', { title: 'Untitled Note', content: '' });
      navigate(`/dashboard/note/${data._id}`);
    } catch { toast.error('Failed to create note'); setCreating(false); }
  };

  const deleteNote = async (e, id) => {
    e.preventDefault(); e.stopPropagation();
    if (!confirm('Delete this note?')) return;
    try {
      await api.delete(`/notes/${id}`);
      setNotes(prev => prev.filter(n => n._id !== id));
      toast.success('Note deleted');
    } catch { toast.error('Failed to delete note'); }
  };

  const NOTE_COLORS = {
    '#fef9c3': 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800',
    '#dcfce7': 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800',
    '#dbeafe': 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800',
    '#fce7f3': 'bg-pink-50 dark:bg-pink-900/20 border-pink-200 dark:border-pink-800',
    null: 'bg-white dark:bg-gray-900 border-gray-100 dark:border-gray-800',
  };

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Notes</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{notes.length} note{notes.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={createNote} disabled={creating}
          className="flex items-center gap-2 px-4 py-2.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-60 text-white font-semibold rounded-xl text-sm">
          {creating ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
          New note
        </button>
      </div>

      <div className="relative mb-6">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search notes…"
          className="w-full max-w-sm pl-9 pr-4 py-2.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500 transition" />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 size={28} className="animate-spin text-brand-500" />
        </div>
      ) : notes.length === 0 ? (
        <div className="text-center py-24">
          <StickyNote size={48} className="text-gray-200 dark:text-gray-700 mx-auto mb-4" />
          <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-2">No notes yet</h3>
          <button onClick={createNote} className="px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white font-semibold rounded-xl text-sm mt-2">
            Create a note
          </button>
        </div>
      ) : (
        <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-4">
          {notes.map(note => (
            <div key={note._id} className="break-inside-avoid">
              <Link to={`/dashboard/note/${note._id}`}
                className={`block rounded-xl border p-4 hover:shadow-md transition-all group cursor-pointer ${NOTE_COLORS[note.color] || NOTE_COLORS[null]}`}>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h3 className="font-semibold text-sm text-gray-900 dark:text-white line-clamp-1 group-hover:text-brand-600 dark:group-hover:text-brand-400">
                    {note.title || 'Untitled'}
                  </h3>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                    {note.isPinned && <Pin size={13} className="text-brand-500" />}
                    <button onClick={(e) => deleteNote(e, note._id)} className="text-gray-400 hover:text-red-500 p-0.5 rounded">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                {note.content && (
                  <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-4 leading-relaxed whitespace-pre-wrap">{note.content}</p>
                )}
                {note.tags?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-3">
                    {note.tags.slice(0, 3).map(tag => (
                      <span key={tag} className="px-1.5 py-0.5 bg-white/60 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300 text-xs rounded-md">#{tag}</span>
                    ))}
                  </div>
                )}
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-3">
                  {new Date(note.updatedAt).toLocaleDateString()}
                </p>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Note Editor ───────────────────────────────────────────────────────────────
export function NoteEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [note, setNote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [mode, setMode] = useState('edit'); // edit | preview
  const autoSaveTimer = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/notes/${id}`);
        setNote(data);
        setTitle(data.title || '');
        setContent(data.content || '');
        setTags(data.tags || []);
      } catch { toast.error('Note not found'); navigate('/dashboard/notes'); }
      finally { setLoading(false); }
    })();
  }, [id]);

  const save = async (t = title, c = content, tg = tags) => {
    setSaving(true);
    try {
      await api.patch(`/notes/${id}`, { title: t, content: c, tags: tg });
    } catch { toast.error('Save failed'); }
    finally { setSaving(false); }
  };

  // Auto-save after 1.5s of inactivity
  const handleChange = (field, value) => {
    if (field === 'title') setTitle(value);
    if (field === 'content') setContent(value);
    clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      save(
        field === 'title' ? value : title,
        field === 'content' ? value : content,
        tags
      );
    }, 1500);
  };

  const addTag = (e) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      const newTags = [...tags, tagInput.trim().toLowerCase()];
      setTags(newTags);
      setTagInput('');
      save(title, content, newTags);
    }
  };

  const removeTag = (tag) => {
    const newTags = tags.filter(t => t !== tag);
    setTags(newTags);
    save(title, content, newTags);
  };

  // Simple markdown-to-HTML preview renderer
  const renderMarkdown = (text) => {
    return text
      .replace(/^# (.+)$/gm, '<h1 class="text-2xl font-bold mb-2 mt-4">$1</h1>')
      .replace(/^## (.+)$/gm, '<h2 class="text-xl font-semibold mb-2 mt-3">$1</h2>')
      .replace(/^### (.+)$/gm, '<h3 class="text-lg font-medium mb-1 mt-2">$1</h3>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code class="bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-sm font-mono">$1</code>')
      .replace(/^- (.+)$/gm, '<li class="ml-4 list-disc">$1</li>')
      .replace(/^(\d+)\. (.+)$/gm, '<li class="ml-4 list-decimal">$2</li>')
      .replace(/\n\n/g, '</p><p class="mb-3">')
      .replace(/^(?!<[hl]|<li)(.+)$/gm, '<p class="mb-2">$1</p>');
  };

  if (loading) return (
    <div className="flex items-center justify-center h-screen">
      <Loader2 size={28} className="animate-spin text-brand-500" />
    </div>
  );

  return (
    <div className="flex flex-col h-screen bg-white dark:bg-gray-950 overflow-hidden">
      {/* Toolbar */}
      <header className="flex items-center justify-between px-6 h-14 border-b border-gray-100 dark:border-gray-800 flex-shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/dashboard/notes')} className="p-1.5 text-gray-500 hover:text-gray-900 dark:hover:text-white rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">
            <ArrowLeft size={17} />
          </button>
          <div className="flex border border-gray-200 dark:border-gray-700 rounded-lg p-0.5">
            <button onClick={() => setMode('edit')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${mode === 'edit' ? 'bg-brand-500 text-white' : 'text-gray-500 dark:text-gray-400'}`}>
              Edit
            </button>
            <button onClick={() => setMode('preview')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${mode === 'preview' ? 'bg-brand-500 text-white' : 'text-gray-500 dark:text-gray-400'}`}>
              Preview
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {saving && <span className="text-xs text-gray-400 flex items-center gap-1"><Loader2 size={12} className="animate-spin" /> Saving…</span>}
          {!saving && <span className="text-xs text-gray-400">Auto-saved</span>}
          <button onClick={() => save()}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-brand-500 hover:bg-brand-600 text-white rounded-lg">
            <Save size={13} /> Save
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-6 py-8">
          {/* Title */}
          <input
            value={title}
            onChange={e => handleChange('title', e.target.value)}
            placeholder="Untitled Note"
            className="w-full text-3xl font-bold text-gray-900 dark:text-white bg-transparent border-none outline-none placeholder-gray-300 dark:placeholder-gray-700 mb-4"
          />

          {/* Tags */}
          <div className="flex flex-wrap items-center gap-2 mb-6">
            <Tag size={14} className="text-gray-400" />
            {tags.map(tag => (
              <span key={tag} className="flex items-center gap-1 px-2 py-0.5 bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300 text-xs rounded-full">
                #{tag}
                <button onClick={() => removeTag(tag)} className="text-brand-400 hover:text-brand-600 ml-0.5">×</button>
              </span>
            ))}
            <input
              value={tagInput}
              onChange={e => setTagInput(e.target.value)}
              onKeyDown={addTag}
              placeholder="Add tag…"
              className="text-xs text-gray-500 dark:text-gray-400 bg-transparent border-none outline-none placeholder-gray-300 dark:placeholder-gray-600 w-20"
            />
          </div>

          <div className="border-t border-gray-100 dark:border-gray-800 mb-6" />

          {/* Content */}
          {mode === 'edit' ? (
            <textarea
              value={content}
              onChange={e => handleChange('content', e.target.value)}
              placeholder="Start writing… Markdown supported.

# Heading 1
## Heading 2
**bold** *italic* `code`
- bullet point
1. numbered list"
              className="w-full min-h-96 text-sm text-gray-700 dark:text-gray-200 bg-transparent border-none outline-none resize-none leading-relaxed font-mono placeholder-gray-300 dark:placeholder-gray-700"
            />
          ) : (
            <div
              className="prose prose-gray dark:prose-invert max-w-none text-sm leading-relaxed"
              dangerouslySetInnerHTML={{ __html: renderMarkdown(content) || '<p class="text-gray-400">Nothing to preview yet.</p>' }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

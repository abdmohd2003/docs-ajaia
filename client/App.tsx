import { signature } from "../shared/documentState";
import { useCallback, useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import {
  FileText,
  Plus,
  Upload,
  Search,
  Users,
  FolderOpen,
  ChevronLeft,
  Check,
  LoaderCircle,
  AlertCircle,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Undo2,
  Redo2,
  Share2,
  Save,
  X,
  Download,
  RefreshCw,
} from "lucide-react";
import type { Content, Document, DocumentSummary, User } from "../shared/types";
import { MAX_IMPORT_BYTES } from "../shared/types";
import { extensions } from "../shared/editor";
import { ApiError, message, request } from "./api";
const initials = (name: string) =>
  name
    .split(" ")
    .map((x) => x[0])
    .join("")
    .slice(0, 2);
const date = (value: string) =>
  new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
export default function App() {
  const [users, setUsers] = useState<User[]>([]);
  const [user, setUser] = useState<User>();
  const [docs, setDocs] = useState<DocumentSummary[]>([]);
  const [active, setActive] = useState<Document>();
  const [section, setSection] = useState<"all" | "owned" | "shared">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const currentUserId = useRef(user?.id);
  currentUserId.current = user?.id;
  useEffect(() => {
    let cancelled = false;
    request<User[]>("/users")
      .then((result) => {
        if (cancelled) return;
        setUsers(result);
        setUser(result.find((x) => x.name === "Maya Patel") ?? result[0]);
        if (!result.length) {
          setLoading(false);
          setError("No demo users found. Run npm run db:seed, then retry.");
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setLoading(false);
          setError(message(e));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [retry]);
  const refresh = useCallback(async (selected: User) => {
    const data = await request<DocumentSummary[]>("/documents", selected);
    if (currentUserId.current === selected.id) setDocs(data);
  }, []);
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    request<DocumentSummary[]>("/documents", user)
      .then((data) => {
        if (!cancelled) setDocs(data);
      })
      .catch((e) => {
        if (!cancelled) setError(message(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, retry]);
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
  function canLeave() {
    return (
      !busy &&
      (!dirty ||
        window.confirm("You have unsaved changes. Discard them and continue?"))
    );
  }
  function goHome(next = section) {
    if (!canLeave()) return;
    setActive(undefined);
    setDirty(false);
    setSection(next);
    setError("");
    if (user) void refresh(user).catch((e) => setError(message(e)));
  }
  async function open(doc: DocumentSummary) {
    if (!user || !canLeave()) return;
    setBusy(true);
    setError("");
    try {
      setActive(await request<Document>(`/documents/${doc.id}`, user));
      setDirty(false);
      setNotice("");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function create() {
    if (!user || !canLeave()) return;
    setBusy(true);
    setError("");
    try {
      const doc = await request<Document>("/documents", user, {
        method: "POST",
        body: JSON.stringify({ title: "Untitled document" }),
      });
      setActive(doc);
      setDirty(false);
      setNotice("Document created. Start writing below.");
      await refresh(user);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function importFile(file?: File) {
    if (input.current) input.current.value = "";
    if (!file || !user) return;
    if (!/\.(txt|md)$/i.test(file.name)) {
      setError("Choose a .txt or .md file.");
      return;
    }
    if (file.size === 0 || file.size > MAX_IMPORT_BYTES) {
      setError("Choose a non-empty file up to 1 MiB (1,048,576 bytes).");
      return;
    }
    if (!canLeave()) return;
    setBusy(true);
    setError("");
    try {
      const doc = await request<Document>(
        `/documents/import?filename=${encodeURIComponent(file.name)}`,
        user,
        {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream" },
          body: file,
        },
      );
      setActive(doc);
      setDirty(false);
      setNotice("File imported as editable plain text.");
      await refresh(user);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  const owned = docs.filter((d) => d.ownerId === user?.id),
    shared = docs.filter((d) => d.ownerId !== user?.id);
  const filtered = (
    section === "owned" ? owned : section === "shared" ? shared : docs
  ).filter((d) => d.title.toLowerCase().includes(search.toLowerCase()));
  const disabled = busy || loading || !user;
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to documents
      </a>
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            goHome("all");
          }}
        >
          <span className="brand-icon">
            <FileText size={23} />
          </span>
          folio<span className="brand-period">.</span>
        </a>
        <div className="workspace-label">Your writing space</div>
        <button
          className="primary new-doc"
          disabled={disabled}
          onClick={() => void create()}
        >
          <Plus size={19} />
          New document
        </button>
        <nav aria-label="Document library">
          {(
            [
              ["all", "All documents", FolderOpen, docs.length],
              ["owned", "Owned by you", FileText, owned.length],
              ["shared", "Shared with you", Users, shared.length],
            ] as const
          ).map(([key, label, Icon, count]) => (
            <button
              key={key}
              className={`nav-item ${section === key ? "selected" : ""}`}
              disabled={busy}
              aria-current={section === key && !active ? "page" : undefined}
              onClick={() => goHome(key)}
            >
              <Icon size={18} />
              <span>{label}</span>
              <span className="count">{count}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <span className="mini-pages">
            <FileText size={23} />
            <Users size={17} />
          </span>
          <strong>A shared space to write.</strong>
          <p>
            Invite someone to a draft. Save your changes, then pick up where you
            left off.
          </p>
        </div>
        <div className="identity">
          <label htmlFor="demo-user">Demo user</label>
          <div className="identity-row">
            <span className="avatar">{initials(user?.name || "?")}</span>
            <select
              id="demo-user"
              aria-label="Demo user"
              value={user?.id || ""}
              disabled={busy}
              onChange={(e) => {
                if (!canLeave()) return;
                setActive(undefined);
                setDirty(false);
                setDocs([]);
                setSection("all");
                setSearch("");
                setNotice("");
                setUser(users.find((u) => u.id === e.target.value));
              }}
            >
              {!user && <option value="">Select a user</option>}
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
          <p>
            Demo identities only. Anyone can switch users; this is not secure
            authentication.
          </p>
        </div>
        <p className="mobile-demo-note">
          Demo identities only. Anyone can switch users; this is not secure
          authentication.
        </p>
      </aside>
      <main className="main" id="main-content" tabIndex={-1}>
        <header className="topbar">
          <span className="breadcrumb">
            Workspace <span aria-hidden="true">/</span>{" "}
            <span className="breadcrumb-current">
              {active ? active.title : "Documents"}
            </span>
          </span>
          <span className="demo-badge">Demo workspace</span>
        </header>
        {error && (
          <div role="alert" className="banner error">
            <AlertCircle size={19} />
            <span>{error}</span>
            <button aria-label="Dismiss error" onClick={() => setError("")}>
              <X size={17} />
            </button>
          </div>
        )}
        {notice && (
          <div role="status" className="banner success">
            <Check size={18} />
            <span>{notice}</span>
            <button
              aria-label="Dismiss notification"
              onClick={() => setNotice("")}
            >
              <X size={17} />
            </button>
          </div>
        )}
        {active && user ? (
          <DocumentEditor
            key={`${user.id}:${active.id}`}
            document={active}
            user={user}
            users={users}
            onDirty={setDirty}
            onBusy={setBusy}
            onBack={() => goHome()}
            onSaved={(doc) => {
              setActive(doc);
              void refresh(user).catch((e) => setError(message(e)));
            }}
          />
        ) : (
          <div className="dashboard">
            <div className="page-heading">
              <div>
                <h1>
                  {section === "owned"
                    ? "Owned by you"
                    : section === "shared"
                      ? "Shared with you"
                      : "Your documents"}
                </h1>
                <p>Your drafts and shared work, all in one place.</p>
              </div>
              <div className="dashboard-actions">
                <button
                  className="secondary"
                  disabled={disabled}
                  onClick={() => input.current?.click()}
                >
                  <Upload size={17} />
                  Import file
                </button>
                <button
                  className="primary"
                  disabled={disabled}
                  onClick={() => void create()}
                >
                  <Plus size={18} />
                  New document
                </button>
              </div>
            </div>
            <div className="library-heading">
              <h2>
                {section === "all"
                  ? "Document library"
                  : section === "owned"
                    ? "Your library"
                    : "Shared library"}{" "}
                <span>{filtered.length}</span>
              </h2>
              <label className="search">
                <Search size={17} />
                <input
                  aria-label="Search documents"
                  placeholder="Search documents"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
            </div>
            <p className="import-help">
              Import UTF-8 .txt or .md files up to 1 MiB. Markdown is imported
              as plain text.
            </p>
            {loading ? (
              <div role="status" aria-label="Loading your documents">
                <span className="visually-hidden">Loading your documents…</span>
                <div className="document-grid" aria-hidden="true">
                  {[0, 1, 2].map((i) => (
                    <div className="document-skeleton" key={i}>
                      <span />
                      <span />
                      <span />
                    </div>
                  ))}
                </div>
              </div>
            ) : error && docs.length === 0 ? (
              <div className="empty">
                <AlertCircle size={30} />
                <h3>Your library couldn’t load</h3>
                <p>Check the API and database, then try again.</p>
                <button
                  className="secondary"
                  onClick={() => setRetry((x) => x + 1)}
                >
                  <RefreshCw size={17} />
                  Retry
                </button>
              </div>
            ) : filtered.length === 0 ? (
              <div className="empty">
                <FolderOpen size={34} />
                <h3>
                  {search
                    ? "No matching documents"
                    : section === "shared"
                      ? "Nothing shared with you yet"
                      : "Room for your first idea"}
                </h3>
                <p>
                  {search
                    ? "Try a different document title."
                    : section === "shared"
                      ? "Switch to another demo user, share a document with this user, then come back."
                      : "Create a document or import a text file to get started."}
                </p>
                {!search && section !== "shared" && (
                  <button
                    className="secondary"
                    disabled={disabled}
                    onClick={() => void create()}
                  >
                    <Plus size={18} />
                    Create a document
                  </button>
                )}
              </div>
            ) : (
              <div className="document-grid">
                {filtered.map((doc) => (
                  <button
                    className="document-card"
                    key={doc.id}
                    disabled={busy}
                    aria-label={`Open ${doc.title}`}
                    onClick={() => void open(doc)}
                  >
                    <span
                      className={`card-preview ${doc.ownerId !== user?.id ? "shared-preview" : ""}`}
                      aria-hidden="true"
                    >
                      <span className="preview-page">
                        <span className="preview-title">{doc.title}</span>
                        <span className="preview-copy">
                          {doc.preview || "A blank page, ready for your ideas."}
                        </span>
                      </span>
                      <span className="card-open">
                        <FolderOpen size={15} />
                        Open document
                      </span>
                    </span>
                    <span className="card-details">
                      <span className="card-title-row">
                        <span className="document-icon">
                          <FileText size={19} />
                        </span>
                        <strong>{doc.title}</strong>
                      </span>
                      <span className="card-meta">
                        <span
                          className={`access-label ${doc.ownerId === user?.id ? "owned" : "shared"}`}
                        >
                          {doc.ownerId === user?.id ? (
                            "Owned by you"
                          ) : (
                            <>
                              <Users size={13} />
                              Shared by {doc.ownerName.split(" ")[0]}
                            </>
                          )}
                        </span>
                        <time dateTime={doc.updatedAt}>
                          {date(doc.updatedAt)}
                        </time>
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
            <footer className="library-footer">
              <span>
                <Users size={15} />A small space to write, share, and make
                progress.
              </span>
              <span>Save a draft. Share an idea.</span>
            </footer>
          </div>
        )}
        <input
          ref={input}
          className="visually-hidden"
          type="file"
          accept=".txt,.md,text/plain,text/markdown"
          aria-label="Import a text or Markdown file"
          onChange={(e) => void importFile(e.target.files?.[0])}
        />
        {busy && (
          <div className="busy-toast" role="status">
            <LoaderCircle className="spin" size={17} />
            Working…
          </div>
        )}
      </main>
    </div>
  );
}
function DocumentEditor({
  document: doc,
  user,
  users,
  onDirty,
  onBusy,
  onBack,
  onSaved,
}: {
  document: Document;
  user: User;
  users: User[];
  onDirty: (dirty: boolean) => void;
  onBusy: (busy: boolean) => void;
  onBack: () => void;
  onSaved: (doc: Document) => void;
}) {
  const [title, setTitle] = useState(doc.title),
    [content, setContent] = useState<Content>(doc.content);
  const [baseline, setBaseline] = useState(signature(doc.title, doc.content)),
    [version, setVersion] = useState(doc.version);
  const [saving, setSaving] = useState(false),
    [error, setError] = useState(""),
    [conflict, setConflict] = useState(false),
    [sharing, setSharing] = useState(false);
  const [, rerender] = useState(0);
  const editor = useEditor({
    extensions: extensions(),
    content: doc.content,
    editorProps: {
      attributes: {
        class: "prose-editor",
        role: "textbox",
        "aria-label": "Document content",
        "aria-multiline": "true",
      },
    },
    onUpdate: ({ editor }) => {
      setContent(editor.getJSON() as Content);
    },
    onSelectionUpdate: () => rerender((x) => x + 1),
    onTransaction: () => rerender((x) => x + 1),
  });
  const dirty = signature(title, content) !== baseline;
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  useEffect(() => onBusy(saving), [saving, onBusy]);
  useEffect(() => {
    editor?.setEditable(!saving);
  }, [editor, saving]);
  async function save() {
    if (saving || !dirty || !title.trim()) return;
    setSaving(true);
    setError("");
    const snapshot = { title: title.trim(), content, version };
    try {
      const result = await request<Document>(`/documents/${doc.id}`, user, {
        method: "PUT",
        body: JSON.stringify(snapshot),
      });
      setTitle(result.title);
      setVersion(result.version);
      setBaseline(signature(result.title, content));
      setConflict(false);
      onSaved(result);
    } catch (e) {
      setError(message(e));
      setConflict(e instanceof ApiError && e.status === 409);
    } finally {
      setSaving(false);
    }
  }
  async function reload() {
    if (
      dirty &&
      !window.confirm(
        "Reloading will discard your unsaved changes. Copy or download your draft first. Continue?",
      )
    )
      return;
    setSaving(true);
    try {
      const result = await request<Document>(`/documents/${doc.id}`, user);
      editor?.commands.setContent(result.content);
      setContent(result.content);
      setTitle(result.title);
      setVersion(result.version);
      setBaseline(signature(result.title, result.content));
      setError("");
      setConflict(false);
      onSaved(result);
    } catch (e) {
      setError(message(e));
    } finally {
      setSaving(false);
    }
  }
  function download() {
    const blob = new Blob([editor?.getText({ blockSeparator: "\n" }) || ""], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement("a");
    a.href = url;
    a.download = `${title || "draft"}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const count =
    editor?.getText().trim().split(/\s+/).filter(Boolean).length || 0;
  return (
    <div className="editor-layout" aria-busy={saving}>
      <div className="editor-navigation">
        <button className="text-button" onClick={onBack} disabled={saving}>
          <ChevronLeft size={18} />
          Documents
        </button>
        <div className="editor-actions">
          <span
            role="status"
            className={`save-state ${saving ? "saving" : error ? "failed" : dirty ? "pending" : "saved"}`}
          >
            <span
              key={
                saving ? "saving" : error ? "error" : dirty ? "dirty" : "saved"
              }
              className="save-state-content"
            >
              {saving ? (
                <>
                  <LoaderCircle size={15} className="spin" />
                  Saving…
                </>
              ) : error ? (
                <>
                  <AlertCircle size={15} />
                  Save failed
                </>
              ) : dirty ? (
                "Unsaved changes"
              ) : (
                <>
                  <Check size={15} />
                  All changes saved
                </>
              )}
            </span>
          </span>
          {doc.ownerId === user.id ? (
            <button
              className="secondary"
              disabled={saving}
              onClick={() => setSharing(true)}
            >
              <Share2 size={16} />
              Share
            </button>
          ) : (
            <span className="access-label shared">
              Shared by {doc.ownerName.split(" ")[0]}
            </span>
          )}
          <button
            className="primary"
            onClick={() => void save()}
            disabled={saving || !dirty || !title.trim()}
          >
            <Save size={16} />
            Save changes
          </button>
        </div>
      </div>
      {error && (
        <div className="banner error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}
      {conflict && (
        <div className="conflict-tools">
          <button className="secondary" onClick={download}>
            <Download size={16} />
            Download my draft (.txt)
          </button>
          <button
            className="secondary"
            onClick={() => void reload()}
            disabled={saving}
          >
            <RefreshCw size={16} />
            Reload latest
          </button>
          <span>
            The download contains plain text; copy formatted content before
            reloading if needed.
          </span>
        </div>
      )}
      <div className="document-title">
        <label className="visually-hidden" htmlFor="document-title">
          Document title
        </label>
        <input
          id="document-title"
          maxLength={160}
          value={title}
          disabled={saving}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Untitled document"
        />
        <span>
          {doc.ownerId === user.id
            ? "Owned by you"
            : `Owned by ${doc.ownerName}`}
          <span className="dot-separator">·</span>Version {version}
        </span>
      </div>
      <div className="toolbar" role="toolbar" aria-label="Text formatting">
        <select
          aria-label="Text style"
          disabled={saving || !editor}
          value={
            editor?.isActive("heading", { level: 1 })
              ? "1"
              : editor?.isActive("heading", { level: 2 })
                ? "2"
                : editor?.isActive("heading", { level: 3 })
                  ? "3"
                  : "0"
          }
          onChange={(e) => {
            const value = Number(e.target.value);
            if (value === 0) editor?.chain().focus().setParagraph().run();
            else
              editor
                ?.chain()
                .focus()
                .setHeading({ level: value as 1 | 2 | 3 })
                .run();
          }}
        >
          <option value="0">Normal text</option>
          <option value="1">Heading 1</option>
          <option value="2">Heading 2</option>
          <option value="3">Heading 3</option>
        </select>
        <span className="toolbar-divider" />
        {[
          {
            name: "Bold",
            Icon: Bold,
            active: editor?.isActive("bold"),
            run: () => editor?.chain().focus().toggleBold().run(),
          },
          {
            name: "Italic",
            Icon: Italic,
            active: editor?.isActive("italic"),
            run: () => editor?.chain().focus().toggleItalic().run(),
          },
          {
            name: "Underline",
            Icon: Underline,
            active: editor?.isActive("underline"),
            run: () => editor?.chain().focus().toggleUnderline().run(),
          },
          {
            name: "Bulleted list",
            Icon: List,
            active: editor?.isActive("bulletList"),
            run: () => editor?.chain().focus().toggleBulletList().run(),
          },
          {
            name: "Numbered list",
            Icon: ListOrdered,
            active: editor?.isActive("orderedList"),
            run: () => editor?.chain().focus().toggleOrderedList().run(),
          },
        ].map(({ name, Icon, active, run }) => (
          <button
            key={name}
            aria-label={name}
            title={name}
            aria-pressed={!!active}
            className={active ? "active" : ""}
            disabled={saving || !editor}
            onClick={run}
          >
            <Icon size={18} />
          </button>
        ))}
        <span className="toolbar-divider" />
        <button
          aria-label="Undo"
          title="Undo"
          disabled={saving || !editor?.can().undo()}
          onClick={() => editor?.chain().focus().undo().run()}
        >
          <Undo2 size={18} />
        </button>
        <button
          aria-label="Redo"
          title="Redo"
          disabled={saving || !editor?.can().redo()}
          onClick={() => editor?.chain().focus().redo().run()}
        >
          <Redo2 size={18} />
        </button>
      </div>
      <div className="paper-area">
        <div className="document-paper">
          <div className="paper-caption" aria-hidden="true">
            Folio <span>Shared writing space</span>
          </div>
          <EditorContent editor={editor} />
        </div>
      </div>
      <footer className="editor-footer">
        <span>
          {count} {count === 1 ? "word" : "words"}
        </span>
        <span>
          Save before leaving. Shared edits sync when you reopen or reload.
        </span>
      </footer>
      {sharing && (
        <ShareDialog
          document={doc}
          user={user}
          users={users}
          onClose={() => setSharing(false)}
        />
      )}
    </div>
  );
}
function ShareDialog({
  document: doc,
  user,
  users,
  onClose,
}: {
  document: Document;
  user: User;
  users: User[];
  onClose: () => void;
}) {
  const [shares, setShares] = useState<User[]>([]),
    [selected, setSelected] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  const load = useCallback(async () => {
    setShares(await request<User[]>(`/documents/${doc.id}/shares`, user));
  }, [doc.id, user]);
  useEffect(() => {
    void load()
      .catch((e) => setError(message(e)))
      .finally(() => setLoading(false));
  }, [load]);
  const available = users.filter(
    (u) => u.id !== user.id && !shares.some((s) => s.id === u.id),
  );
  async function share() {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const result = await request<{ message: string }>(
        `/documents/${doc.id}/shares`,
        user,
        { method: "POST", body: JSON.stringify({ userId: selected }) },
      );
      setNotice(result.message);
      setSelected("");
      await load();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={ref}
      className="share-dialog"
      aria-labelledby="share-heading"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="dialog-heading">
        <div className="dialog-icon">
          <Users size={23} />
        </div>
        <button
          className="icon-button"
          aria-label="Close sharing"
          disabled={busy}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      <h2 id="share-heading">Share document</h2>
      <p>
        Share “{doc.title}” with another demo user. They’ll be able to open and
        edit it.
      </p>
      {error && (
        <div className="banner error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="banner success" role="status">
          {notice}
        </div>
      )}
      <label htmlFor="share-user">Invite a demo user</label>
      <div className="share-input">
        <select
          id="share-user"
          disabled={loading || busy}
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
        >
          <option value="">
            {available.length
              ? "Choose someone"
              : "Everyone already has access"}
          </option>
          {available.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        <button
          className="primary"
          disabled={loading || busy || !selected}
          onClick={() => void share()}
        >
          {busy ? "Sharing…" : "Share"}
        </button>
      </div>
      <h3>People with access</h3>
      <div className="person">
        <span className="avatar">{initials(user.name)}</span>
        <span>
          {user.name}
          <small>{user.email}</small>
        </span>
        <span className="person-role">Owner</span>
      </div>
      {loading ? (
        <p role="status">Loading access…</p>
      ) : (
        shares.map((u) => (
          <div className="person" key={u.id}>
            <span className="avatar guest">{initials(u.name)}</span>
            <span>
              {u.name}
              <small>{u.email}</small>
            </span>
            <span className="person-role">Editor</span>
          </div>
        ))
      )}
      <p className="dialog-footnote">
        Only the owner can share. Switch demo users to try the shared editing
        flow.
      </p>
    </dialog>
  );
}

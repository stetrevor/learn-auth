import { useState, useEffect } from "react";
import { Routes, Route, useNavigate } from "react-router";
import { canHandleRoute, getRoutingComponent } from "supertokens-auth-react/ui";
import { EmailPasswordPreBuiltUI } from "supertokens-auth-react/recipe/emailpassword/prebuiltui";
import { SessionAuth, useSessionContext } from "supertokens-auth-react/recipe/session";
import { signOut } from "supertokens-auth-react/recipe/session";
import { Dialog, Transition } from "@headlessui/react";
import { Fragment } from "react";
import {
  Plus,
  RefreshCw,
  Trash2,
  Edit3,
  LogOut,
  LogIn,
  FileText,
  AlertCircle
} from "lucide-react";

import { env } from "./env";

function authnServiceUrl(path: string) {
  return `${env.VITE_SUPERTOKENS_AUTHN_SERVICE_ORIGIN}${path}`;
}

function noteServiceUrl(path: string) {
  return `${env.VITE_NOTE_SERVICE_ORIGIN}${path}`;
}

interface Note {
  id: string | number;
  user_id: string;
  title: string;
  content: string;
}

function NotesDashboard() {
  const session = useSessionContext();
  const navigate = useNavigate();

  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal State for Create / Edit
  const [isOpen, setIsOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  // 1. READ (Fetch Notes)
  const fetchNotes = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(noteServiceUrl("/notes"), {
        method: "GET",
        credentials: "include", // Passes SuperTokens session cookie to api.localhost
      });

      if (!res.ok) {
        throw new Error(`Failed to fetch: ${res.status} ${res.statusText}`);
      }

      const data = await res.json();
      setNotes(data.notes || []);
    } catch (err: any) {
      setError(err.message || "Failed to load notes");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!session.loading && session.doesSessionExist) {
      fetchNotes();
    }
  }, [session.loading, session.doesSessionExist]);

  // Open modal for Create or Update
  const openModal = (note?: Note) => {
    if (note) {
      setEditingNote(note);
      setTitle(note.title);
      setContent(note.content);
    } else {
      setEditingNote(null);
      setTitle("");
      setContent("");
    }
    setIsOpen(true);
  };

  const closeModal = () => {
    setIsOpen(false);
    setEditingNote(null);
    setTitle("");
    setContent("");
  };

  // 2. CREATE or UPDATE
  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const isEdit = Boolean(editingNote);
    const url = noteServiceUrl(isEdit ? `/notes/${editingNote?.id}` : "/notes")
    const method = isEdit ? "PUT" : "POST";

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title, content }),
      });

      if (!res.ok) {
        throw new Error(`Save failed: ${res.status} ${res.statusText}`);
      }

      closeModal();
      await fetchNotes();
    } catch (err: any) {
      setError(err.message || "Could not save note");
    }
  };

  // 3. DELETE
  const handleDeleteNote = async (noteId: string | number) => {
    if (!confirm("Are you sure you want to delete this note?")) return;
    setError(null);

    try {
      const res = await fetch(noteServiceUrl(`/notes/${noteId}`), {
        method: "DELETE",
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error(`Delete failed: ${res.status} ${res.statusText}`);
      }

      await fetchNotes();
    } catch (err: any) {
      setError(err.message || "Could not delete note");
    }
  };

  if (session.loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50 text-gray-500">
        Loading session...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Header / Actions Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <FileText className="h-6 w-6 text-indigo-600" />
            <h1 className="text-xl font-bold tracking-tight">Note Manager</h1>
          </div>

          <div className="flex items-center gap-3">
            {session.doesSessionExist ? (
              <>
                <span className="text-xs font-medium text-slate-500">
                  User: {session.userId}
                </span>
                <button
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 hover:text-slate-900 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </>
            ) : (
              <button
                onClick={() => navigate("/auth")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow hover:bg-indigo-700 transition-colors"
              >
                <LogIn className="h-3.5 w-3.5" />
                Login / Sign Up
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto max-w-5xl px-6 py-8">
        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-800">Your Notes</h2>
            <p className="text-sm text-slate-500">Create, view, update, and manage protected records.</p>
          </div>

          {session.doesSessionExist && (
            <div className="flex items-center gap-2.5">
              <button
                onClick={fetchNotes}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
              <button
                onClick={() => openModal()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 transition-colors"
              >
                <Plus className="h-4 w-4" />
                Create Note
              </button>
            </div>
          )}
        </div>

        {/* Global Error Banner */}
        {error && (
          <div className="mb-6 flex items-center gap-2.5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-500" />
            <span>{error}</span>
          </div>
        )}

        {/* Notes Grid */}
        {!session.doesSessionExist ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-sm text-slate-600">Please sign in to view and create your private notes.</p>
            <button
              onClick={() => navigate("/auth")}
              className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
            >
              Sign In
            </button>
          </div>
        ) : notes.length === 0 && !loading ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
            <p className="text-sm">No notes available yet. Click "Create Note" to add one.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {notes.map((note) => (
              <div
                key={note.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:shadow-md"
              >
                <div>
                  <h3 className="font-semibold text-slate-800">{note.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 line-clamp-3">{note.content}</p>
                </div>

                <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    onClick={() => openModal(note)}
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteNote(note.id)}
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Headless UI Modal for Create / Edit Note */}
      <Transition appear show={isOpen} as={Fragment}>
        <Dialog as="div" className="relative z-50" onClose={closeModal}>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm" />
          </Transition.Child>

          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-300"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="ease-in duration-200"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
              >
                <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white p-6 shadow-xl transition-all">
                  <Dialog.Title as="h3" className="text-lg font-semibold text-slate-900">
                    {editingNote ? "Update Note" : "Create New Note"}
                  </Dialog.Title>

                  <form onSubmit={handleSaveNote} className="mt-4 space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Title</label>
                      <input
                        type="text"
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g., Sprint Planning"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700">Content</label>
                      <textarea
                        required
                        rows={4}
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        placeholder="Enter note contents..."
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>

                    <div className="mt-6 flex justify-end gap-3">
                      <button
                        type="button"
                        onClick={closeModal}
                        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 transition-colors"
                      >
                        {editingNote ? "Save Changes" : "Create"}
                      </button>
                    </div>
                  </form>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    </div>
  );
}

export default function App() {
  // Let SuperTokens intercept /auth and auth callbacks
  if (canHandleRoute([EmailPasswordPreBuiltUI])) {
    return getRoutingComponent([EmailPasswordPreBuiltUI]);
  }

  return (
    <Routes>
      <Route path="/" element={<NotesDashboard />} />
    </Routes>
  );
}

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router";
import { useSessionContext, signOut } from "supertokens-auth-react/recipe/session";
import { Plus, RefreshCw, AlertCircle, Sparkles } from "lucide-react";

import type { Note } from "../types/note";
import { startDemoSession, fetchAllNotes, saveNote, removeNote } from "../lib/api";
import { Header } from "../components/Header";
import { NoteCard } from "../components/NoteCard";
import { NoteModal } from "../components/NoteModal";

export function NotesDashboard() {
  const session = useSessionContext();
  const navigate = useNavigate();

  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAllNotes();
      setNotes(data);
    } catch (err: any) {
      setError(err.message || "Failed to load notes");
    } finally {
      setLoading(false);
    }
  }, []);

  const doesSessionExist = !session.loading && session.doesSessionExist;

  useEffect(() => {
    if (doesSessionExist) {
      loadNotes();
    }
  }, [doesSessionExist, loadNotes]);

  const handleSignOut = async () => {
    await signOut();
    setNotes([]);
    navigate("/");
  };

  const handleDemoLogin = async () => {
    setDemoLoading(true);
    setError(null);
    try {
      await startDemoSession();
    } catch (err: any) {
      setError(err.message || "Could not start demo session");
    } finally {
      setDemoLoading(false);
    }
  };

  const openModal = (note?: Note) => {
    setEditingNote(note ?? null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingNote(null);
  };

  const handleSaveNote = async (
    payload: { title: string; content: string },
    noteId?: string | number
  ) => {
    setError(null);
    try {
      await saveNote(payload, noteId);
      closeModal();
      await loadNotes();
    } catch (err: any) {
      closeModal();
      setError(err.message || "Could not save note");
    }
  };

  const handleDeleteNote = async (noteId: string | number) => {
    if (!confirm("Are you sure you want to delete this note?")) return;
    setError(null);
    try {
      await removeNote(noteId);
      await loadNotes();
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
      <Header
        doesSessionExist={session.doesSessionExist}
        userId={session.doesSessionExist ? session.userId : undefined}
        demoLoading={demoLoading}
        onDemoLogin={handleDemoLogin}
        onSignInClick={() => navigate("/auth")}
        onSignOut={handleSignOut}
      />

      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-800">Your Notes</h2>
            <p className="text-sm text-slate-500">
              Create, view, update, and manage protected records.
            </p>
          </div>

          {session.doesSessionExist && (
            <div className="flex items-center gap-2.5">
              <button
                onClick={loadNotes}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
              <button
                onClick={() => openModal()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Create Note
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="mb-6 flex items-center gap-2.5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-500" />
            <span>{error}</span>
          </div>
        )}

        {!session.doesSessionExist ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-sm text-slate-600">
              Launch an instant pre-seeded recruiter demo or sign in with your own account.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={handleDemoLogin}
                disabled={demoLoading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {demoLoading ? "Starting Demo..." : "Try One-Click Demo"}
              </button>
              <button
                onClick={() => navigate("/auth")}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                Sign In / Sign Up
              </button>
            </div>
          </div>
        ) : notes.length === 0 && !loading ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
            <p className="text-sm">No notes available yet. Click "Create Note" to add one.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {notes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                isReadOnlyPublic={note.user_id !== session.userId}
                onEdit={openModal}
                onDelete={handleDeleteNote}
              />
            ))}
          </div>
        )}
      </main>

      <NoteModal
        isOpen={isModalOpen}
        editingNote={editingNote}
        onClose={closeModal}
        onSave={handleSaveNote}
      />
    </div>
  );
}

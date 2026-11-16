import { Edit3, Trash2 } from "lucide-react";
import type { Note } from "../types/note";

interface NoteCardProps {
  note: Note;
  isReadOnlyPublic: boolean;
  onEdit: (note: Note) => void;
  onDelete: (noteId: string | number) => void;
}

export function NoteCard({ note, isReadOnlyPublic, onEdit, onDelete }: NoteCardProps) {
  const readOnlyTooltip = isReadOnlyPublic
    ? "Read-only: Cerbos restricts update/delete to the note author"
    : undefined;

  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:shadow-md">
      <div>
        {isReadOnlyPublic && (
          <span className="mb-2 inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
            Public • Cerbos Read-Only
          </span>
        )}
        <h3 className="font-semibold text-slate-800">{note.title}</h3>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">
          {note.content}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
        <button
          onClick={() => onEdit(note)}
          disabled={isReadOnlyPublic}
          title={readOnlyTooltip}
          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <Edit3 className="h-3.5 w-3.5" />
          Edit
        </button>
        <button
          onClick={() => onDelete(note.id)}
          disabled={isReadOnlyPublic}
          title={readOnlyTooltip}
          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete
        </button>
      </div>
    </div>
  );
}

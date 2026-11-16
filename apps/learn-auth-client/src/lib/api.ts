import { env } from "../env";
import type { Note } from "../types/note";

function noteServiceUrl(path: string) {
  return `${env.VITE_NOTE_SERVICE_ORIGIN}${path}`;
}

function authnServiceUrl(path: string) {
  return `${env.VITE_SUPERTOKENS_AUTHN_SERVICE_ORIGIN}${path}`;
}

async function extractErrorMessage(res: Response, fallbackPrefix: string): Promise<string> {
  const body = await res.json().catch(() => null);
  const detail =
    typeof body?.detail === "string"
      ? body.detail
      : body?.detail
        ? JSON.stringify(body.detail)
        : "";
  return `${fallbackPrefix} (${res.status} ${res.statusText})${detail ? `: ${detail}` : ""}`;
}

export async function startDemoSession(): Promise<void> {
  const res = await fetch(authnServiceUrl("/auth/demo"), {
    method: "POST",
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, "Demo login failed"));
  }
}

export async function fetchAllNotes(): Promise<Note[]> {
  const res = await fetch(noteServiceUrl("/notes"), {
    method: "GET",
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, "Failed to fetch notes"));
  }
  const data = await res.json();
  return data.notes || [];
}

export async function saveNote(
  payload: { title: string; content: string },
  noteId?: string | number
): Promise<void> {
  const isEdit = noteId !== undefined;
  const res = await fetch(noteServiceUrl(isEdit ? `/notes/${noteId}` : "/notes"), {
    method: isEdit ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, "Save blocked"));
  }
}

export async function removeNote(noteId: string | number): Promise<void> {
  const res = await fetch(noteServiceUrl(`/notes/${noteId}`), {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, "Delete blocked"));
  }
}

import { FileText, LogIn, LogOut, Sparkles } from "lucide-react";

interface HeaderProps {
  doesSessionExist: boolean;
  userId?: string;
  demoLoading: boolean;
  onDemoLogin: () => void;
  onSignInClick: () => void;
  onSignOut: () => void;
}

export function Header({
  doesSessionExist,
  userId,
  demoLoading,
  onDemoLogin,
  onSignInClick,
  onSignOut,
}: HeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2">
          <FileText className="h-6 w-6 text-indigo-600" />
          <h1 className="text-xl font-bold tracking-tight">Note Manager</h1>
        </div>

        <div className="flex items-center gap-3">
          {doesSessionExist ? (
            <>
              <span className="text-xs font-medium text-slate-500">User: {userId}</span>
              <button
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={onDemoLogin}
                disabled={demoLoading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow transition-colors hover:bg-indigo-700 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {demoLoading ? "Starting Demo..." : "One-Click Demo"}
              </button>
              <button
                onClick={onSignInClick}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
              >
                <LogIn className="h-3.5 w-3.5" />
                Login / Sign Up
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

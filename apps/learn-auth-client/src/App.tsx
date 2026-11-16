import { Routes, Route, useLocation } from "react-router";
import { canHandleRoute, getRoutingComponent } from "supertokens-auth-react/ui";
import { EmailPasswordPreBuiltUI } from "supertokens-auth-react/recipe/emailpassword/prebuiltui";
import { NotesDashboard } from "./pages/NotesDashboard";

export default function App() {
  useLocation();

  if (canHandleRoute([EmailPasswordPreBuiltUI])) {
    return getRoutingComponent([EmailPasswordPreBuiltUI]);
  }

  return (
    <Routes>
      <Route path="/" element={<NotesDashboard />} />
    </Routes>
  );
}

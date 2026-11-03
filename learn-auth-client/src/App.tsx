import { canHandleRoute, getRoutingComponent } from "supertokens-auth-react/ui";
import { EmailPasswordPreBuiltUI } from "supertokens-auth-react/recipe/emailpassword/prebuiltui";
import { Routes, Route, useNavigate } from "react-router";
import { SessionAuth } from "supertokens-auth-react/recipe/session";
import { Dashboard } from "./Dashboard";

// 1. Create a component with navigation buttons
function Home() {
  const navigate = useNavigate();

  return (
    <div className="p-5">
      <h1 className="text-3xl font-bold text-gray-900">Welcome to the App</h1>

      <div className="flex flex-wrap gap-3 mt-6">
        <button
          onClick={() => navigate("/dashboard")}
          className="px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          Go to Dashboard
        </button>
        <button
          onClick={() => navigate("/profile")}
          className="px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          Go to Profile
        </button>
        <button
          onClick={() => navigate("/settings")}
          className="px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          Go to Settings
        </button>

        {/* Highlighted the auth button with a different color */}
        <button
          onClick={() => navigate("/auth")}
          className="px-4 py-2 bg-emerald-600 text-white font-medium rounded-lg hover:bg-emerald-700 transition-colors"
        >
          Login / Sign Up
        </button>
      </div>
    </div>
  );
}

const Profile = () => <h2>Profile View</h2>;
const Settings = () => <h2>Settings View</h2>;

// 2. Your main App component
export default function App() {
  // Intercept the request if the URL matches a SuperTokens path (like /auth)
  if (canHandleRoute([EmailPasswordPreBuiltUI])) {
    return getRoutingComponent([EmailPasswordPreBuiltUI]);
  }

  // Otherwise, render your application routes
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/profile" element={<SessionAuth><Profile /></SessionAuth>} />
      <Route path="/settings" element={<Settings />} />
    </Routes>
  );
}

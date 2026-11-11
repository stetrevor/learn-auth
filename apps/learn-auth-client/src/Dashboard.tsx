import { signOut } from "supertokens-auth-react/recipe/session";
import { AuthnServiceTester } from "./AuthnServiceTester";

export const Dashboard = () => {
  async function handleLogout() {
    await signOut();
    // Redirect to the login page or simply reload to clear the UI state
    window.location.href = "/auth";
  }

  function handleLogin() {
    window.location.href = "/auth";
  }

  return (
    <div className="max-w-2xl mx-auto p-6 mt-10 bg-white rounded-lg shadow-md border border-gray-200">
      <h2 className="text-3xl font-bold text-gray-800 mb-6">Dashboard View</h2>

      <div className="flex gap-4 mb-8">
        <button
          onClick={handleLogin}
          className="px-5 py-2.5 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
        >
          Sign In
        </button>
        <button
          onClick={handleLogout}
          className="px-5 py-2.5 bg-red-600 text-white font-medium rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-colors"
        >
          Sign Out
        </button>
      </div>

      <div className="pt-6 border-t border-gray-200">
        <AuthnServiceTester />
      </div>
    </div>
  );
};

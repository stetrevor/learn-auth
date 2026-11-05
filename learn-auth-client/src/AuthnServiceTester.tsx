import { useState } from "react";
// REMOVE this line: import Session from "supertokens-auth-react/recipe/session";

console.log("VITE_AUTHN_SERVICE_HOST:", import.meta.env.VITE_AUTHN_SERVICE_HOST);

export function AuthnServiceTester() {
  const [apiResponse, setApiResponse] = useState("No call made yet.");

  async function fetchProtectedData() {
    try {
      // Just use the standard browser fetch
      const response = await fetch("http://" + import.meta.env.VITE_AUTHN_SERVICE_HOST + "/api/test-connection");

      if (response.ok) {
        const data = await response.json();
        setApiResponse(JSON.stringify(data, null, 2));
      } else if (response.status === 401) {
        setApiResponse("Unauthorized: Your session is invalid or expired.");
      } else {
        setApiResponse(`Error: Received status ${response.status}`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setApiResponse(`Network Error: ${message}`);
    }
  }

  return (
    <div style={{ padding: "20px", border: "1px solid #ccc", marginTop: "20px" }}>
      <h3>Backend Connection Test</h3>
      <button onClick={fetchProtectedData} className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded">
        Ping Protected FastAPI Route
      </button>
      <pre style={{ marginTop: "15px", background: "#f4f4f4", padding: "10px" }}>
        {apiResponse}
      </pre>
    </div>
  );
}

import { useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { supabase } from "./lib/supabase.js";
import OwnerLayout from "./layouts/OwnerLayout.jsx";
import MainPage from "./pages/MainPage.jsx";
import OwnerLoginPage from "./pages/OwnerLoginPage.jsx";
import OwnerDashboard from "./pages/OwnerDashboard.jsx";
import OwnerSettingsPage from "./pages/OwnerSettingsPage.jsx";
import OwnerLoomsPage from "./pages/OwnerLoomsPage.jsx";
import OwnerWorkersPage from "./pages/OwnerWorkersPage.jsx";
import OwnerProductionPage from "./pages/OwnerProductionPage.jsx";

export default function App() {
  // undefined = still checking, null = logged out
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setSession(data.session);
      })
      .catch(() => {
        if (active) setSession(null);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (active) setSession(newSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (session === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50 text-2xl font-semibold text-emerald-950">
        Loading…
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<MainPage />} />
      <Route
        path="/owner-login"
        element={session ? <Navigate to="/owner-dashboard" replace /> : <OwnerLoginPage />}
      />
      <Route element={session ? <OwnerLayout /> : <Navigate to="/owner-login" replace />}>
        <Route path="/owner-dashboard" element={<OwnerDashboard />} />
        <Route path="/owner-settings" element={<OwnerSettingsPage />} />
        <Route path="/owner-looms" element={<OwnerLoomsPage />} />
        <Route path="/owner-workers" element={<OwnerWorkersPage />} />
        <Route path="/owner-production" element={<OwnerProductionPage />} />
      </Route>
    </Routes>
  );
}
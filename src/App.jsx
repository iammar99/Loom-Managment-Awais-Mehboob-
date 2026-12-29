import { useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { supabase } from "./lib/supabase.js";
import OwnerLayout from "./layouts/OwnerLayout.jsx";
import MainPage from "./Pages/MainPage.jsx";
import OwnerLoginPage from "./Pages/OwnerLoginPage.jsx";
import OwnerDashboard from "./Pages/OwnerDashboard.jsx";
import OwnerSettingsPage from "./Pages/OwnerSettingsPage.jsx";
import OwnerLoomsPage from "./Pages/OwnerLoomsPage.jsx";
import OwnerWorkersPage from "./Pages/OwnerWorkersPage.jsx";
import OwnerProductionPage from "./Pages/OwnerProductionPage.jsx";
import OwnerWeeklyPage from "./Pages/OwnerWeeklyPage.jsx";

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
        <Route path="/owner-weekly" element={<OwnerWeeklyPage />} />
      </Route>
    </Routes>
  );
}
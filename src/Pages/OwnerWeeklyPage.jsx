import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase.js";
import WeeklyPayroll from "../components/production/WeeklyPayroll.jsx";
import { addDays, formatDate, today } from "../components/production/utils.js";

function currentMonday() {
  const date = today();
  const day = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(date, -((day + 6) % 7));
}

export default function OwnerWeeklyPage() {
  const [week, setWeek] = useState(currentMonday);
  const [weeks, setWeeks] = useState([]);
  const [payroll, setPayroll] = useState(null);
  const [photos, setPhotos] = useState({});
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(() => setReload((n) => n + 1), []);

  useEffect(() => {
    let active = true;
    setError("");

    async function load() {
      try {
        const [weekResult, payResult] = await Promise.all([
          supabase.rpc("get_production_weeks"),
          supabase.rpc("get_week_payroll", { p_week_start: week }),
        ]);
        if (weekResult.error) throw weekResult.error;
        if (payResult.error) throw payResult.error;

        const urls = {};
        const paths = payResult.data.workers.map((w) => w.photo_path).filter(Boolean);
        if (paths.length) {
          const { data } = await supabase.storage.from("worker-photos").createSignedUrls(paths, 3600);
          data?.forEach((item) => {
            urls[item.path] = item.signedUrl;
          });
        }

        if (!active) return;
        setWeeks(weekResult.data.map((w) => w.week_start));
        setPhotos(urls);
        setPayroll({ ...payResult.data, week });
      } catch (err) {
        console.error("Weekly loading error:", err);
        if (active) setError(err.message || "Could not load the week.");
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [week, reload]);

  const options = [...new Set([currentMonday(), ...weeks])].sort().reverse();
  const ready = payroll?.week === week;

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <h1 className="text-3xl font-bold sm:text-4xl">Weekly Calculations</h1>

      <label className="block max-w-sm font-semibold">
        Week (Monday – Sunday)
        <select
          value={week}
          disabled={busy}
          onChange={(e) => setWeek(e.target.value)}
          className="mt-1 w-full rounded-xl border-2 border-line bg-surface px-3 py-3 text-lg"
        >
          {options.map((start) => (
            <option key={start} value={start}>
              {formatDate(start)} – {formatDate(addDays(start, 6))}
            </option>
          ))}
        </select>
      </label>

      {error && <p role="alert" className="rounded-xl bg-error/10 p-4 font-semibold text-error">{error}</p>}
      {!error && !ready && <p className="text-lg text-content-muted">Loading...</p>}
      {!error && ready && (
        <WeeklyPayroll week={week} payroll={payroll} photos={photos} onPaid={refresh} busy={busy} setBusy={setBusy} />
      )}
    </div>
  );
}
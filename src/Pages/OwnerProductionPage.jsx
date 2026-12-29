import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { supabase } from "../lib/supabase.js";
import { CardView, TableView } from "../components/production/BatchViews.jsx";
import {
  addDays,
  format,
  money,
  formatDate,
  totals,
} from "../components/production/utils.js";
import WeeklySummary from "../components/production/WeeklySummary.jsx";

const input =
  "mt-1 w-full rounded-xl border-2 border-line bg-surface px-3 py-2";
const button = "rounded-xl border-2 border-line bg-surface px-5 py-2 font-bold";

async function fetchWeek(start) {
  const all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("thaan_contributions")
      .select(
        `id, worker_id, normal_meters, monday_meters, rate_per_meter, special_bonus, earned_amount,
         workers(name, photo_path),
         thaans!inner(looms(number), thaan_cut_batches!inner(id, batch_number, cut_date, approved_at))`,
      )
      .gte("thaans.thaan_cut_batches.cut_date", start)
      .lte("thaans.thaan_cut_batches.cut_date", addDays(start, 6))
      .order("created_at")
      .order("id")
      .range(from, from + 999);
    if (error) throw error;
    all.push(...data);
    if (data.length < 1000) break;
  }
  return all.map((r) => {
    const b = r.thaans.thaan_cut_batches;
    return {
      ...r,
      batchId: b.id,
      batch: b.batch_number,
      date: b.cut_date,
      approved: Boolean(b.approved_at),
      loom: r.thaans.looms.number,
      name: r.workers.name,
    };
  });
}

export default function OwnerProductionPage() {
  const [weeks, setWeeks] = useState([]);
  const [week, setWeek] = useState(null);
  const [records, setRecords] = useState([]);
  const [photos, setPhotos] = useState({});
  const [openId, setOpenId] = useState(null);
  const [view, setView] = useState("table");
  const [filters, setFilters] = useState({
    from: "",
    to: "",
    loom: "",
    worker: "",
    search: "",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);

  const refresh = () => setReload((n) => n + 1);
  const setFilter = (key) => (e) =>
    setFilters((f) => ({ ...f, [key]: e.target.value }));

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    async function load() {
      try {
        const weekResult = await supabase.rpc("get_production_weeks");
        if (weekResult.error) throw weekResult.error;

        const rows = week ? await fetchWeek(week) : [];
        const urls = {};
        const paths = [
          ...new Set(rows.map((r) => r.workers.photo_path)),
        ].filter(Boolean);
        if (paths.length) {
          const { data } = await supabase.storage
            .from("worker-photos")
            .createSignedUrls(paths, 3600);
          data?.forEach((item) => {
            urls[item.path] = item.signedUrl;
          });
        }

        if (!active) return;
        setWeeks(weekResult.data);
        setRecords(rows);
        setPhotos(urls);
      } catch (err) {
        console.error("Production loading error:", err);
        if (active)
          setError(err.message || "Could not load production records.");
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [week, reload]);

  async function handleDelete(entry) {
    setBusy(true);
    const answer = await Swal.fire({
      title: "Delete this entry?",
      text: `${entry.name} · Loom ${entry.loom} · Batch ${entry.batch} (${formatDate(entry.date)}) · Normal ${format(entry.normal_meters)} m, Monday ${format(entry.monday_meters)} m`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete",
      confirmButtonColor: "#b91c1c",
      focusCancel: true,
    });
    if (answer.isConfirmed) {
      const { data, error: err } = await supabase
        .from("thaan_contributions")
        .delete()
        .eq("id", entry.id)
        .select("id");
      await Swal.fire(
        err || !data.length
          ? {
              icon: "error",
              title: "Not deleted",
              text: err?.message || "Entry not found.",
            }
          : { icon: "success", title: "Entry deleted" },
      );
      refresh();
    }
    setBusy(false);
  }

  async function handleApprove(batch) {
    setBusy(true);
    const t = totals(batch.entries);
    const answer = await Swal.fire({
      title: `Approve complete batch ${batch.number}?`,
      text: `${format(t.normal)} normal + ${format(t.monday)} Monday meters, ${money(t.earned)}. This closes the batch for all looms.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Yes, approve",
      confirmButtonColor: "#065f46",
      focusCancel: true,
    });
    if (answer.isConfirmed) {
      const { error: err } = await supabase.rpc("approve_batch", {
        p_batch_id: batch.id,
        p_expected_count: batch.entries.length,
      });
      await Swal.fire(
        err
          ? { icon: "error", title: "Not approved", text: err.message }
          : { icon: "success", title: "Batch approved" },
      );
      refresh();
    }
    setBusy(false);
  }

  const term = filters.search.trim().toLowerCase();
  const matches = (e) =>
    (!filters.loom || String(e.loom) === filters.loom) &&
    (!filters.worker || e.worker_id === filters.worker) &&
    (!term ||
      [e.name, e.loom, e.batch].some((v) =>
        String(v).toLowerCase().includes(term),
      ));

  const batches = [...new Map(records.map((r) => [r.batchId, r])).values()]
    .map((r) => ({
      id: r.batchId,
      number: r.batch,
      date: r.date,
      approved: r.approved,
      entries: records.filter((e) => e.batchId === r.batchId),
    }))
    .sort((a, b) => a.number - b.number);

  const shownWeeks = weeks.filter(
    (w) =>
      (!filters.from || addDays(w.week_start, 6) >= filters.from) &&
      (!filters.to || w.week_start <= filters.to),
  );
  const workerOptions = [...new Map(records.map((r) => [r.worker_id, r.name]))];
  const loomOptions = [...new Set(records.map((r) => r.loom))].sort(
    (a, b) => a - b,
  );

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold sm:text-4xl">Production Records</h1>
        <div className="flex gap-2">
          {week && (
            <button
              type="button"
              className={button}
              onClick={() => {
                setWeek(null);
                setOpenId(null);
              }}
            >
              ← All weeks
            </button>
          )}
          <button type="button" className={button} onClick={refresh}>
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-error/10 p-4 font-semibold text-error"
        >
          {error}
        </p>
      )}
      {loading && <p className="text-lg text-content-muted">Loading...</p>}

      {!week && !loading && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="font-semibold">
              From
              <input
                type="date"
                value={filters.from}
                onChange={setFilter("from")}
                className={input}
              />
            </label>
            <label className="font-semibold">
              To
              <input
                type="date"
                value={filters.to}
                onChange={setFilter("to")}
                className={input}
              />
            </label>
          </div>
          {shownWeeks.length === 0 && (
            <p className="text-xl text-content-muted">
              No production records found.
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {shownWeeks.map((w) => (
              <button
                key={w.week_start}
                type="button"
                onClick={() => {
                  setRecords([]);
                  setLoading(true);
                  setFilters((f) => ({
                    ...f,
                    loom: "",
                    worker: "",
                    search: "",
                  }));
                  setWeek(w.week_start);
                }}
                className="rounded-2xl border-2 border-line bg-surface p-5 text-left hover:border-primary"
              >
                <p className="text-2xl font-bold">
                  {formatDate(w.week_start)} –{" "}
                  {formatDate(addDays(w.week_start, 6))}
                </p>
                <p>
                  {w.batches} batch(es)
                  {w.pending > 0 ? `, ${w.pending} pending` : ""}
                </p>
                <p>
                  Normal {format(w.normal)} m · Monday {format(w.monday)} m ·
                  Total {format(Number(w.normal) + Number(w.monday))} m
                </p>
              </button>
            ))}
          </div>
        </>
      )}

      {week && !loading && !error && (
        <>
          <h2 className="text-2xl font-bold">
            {formatDate(week)} – {formatDate(addDays(week, 6))}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="font-semibold">
              Loom
              <select
                value={filters.loom}
                onChange={setFilter("loom")}
                className={input}
              >
                <option value="">All looms</option>
                {loomOptions.map((n) => (
                  <option key={n} value={n}>
                    Loom {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="font-semibold">
              Worker
              <select
                value={filters.worker}
                onChange={setFilter("worker")}
                className={input}
              >
                <option value="">All workers</option>
                {workerOptions.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="font-semibold">
              Search
              <input
                type="search"
                value={filters.search}
                onChange={setFilter("search")}
                placeholder="Name, loom or batch"
                className={input}
              />
            </label>
          </div>
          <WeeklySummary entries={records} />
          {batches.map((b, index) => {
            const t = totals(b.entries);
            const shown = b.entries.filter(matches);
            const open = openId === b.id;
            return (
              <section
                key={b.id}
                className={`rounded-2xl border-2 bg-surface p-4 ${b.approved ? "border-line" : "border-accent"}`}
              >
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : b.id)}
                  className="w-full text-left"
                >
                  <span className="block text-xl font-bold">
                    {open ? "▾" : "▸"} Batch {index + 1} (No. {b.number}) ·{" "}
                    {formatDate(b.date)} · {b.approved ? "Approved" : "Pending"}
                  </span>
                  <span className="block">
                    Normal {format(t.normal)} m · Monday {format(t.monday)} m ·
                    Total {format(t.normal + t.monday)} m
                  </span>
                </button>
                {open && (
                  <div className="mt-4 space-y-4">
                    <div className="flex gap-2">
                      {[
                        ["cards", "Card View"],
                        ["table", "Table View"],
                      ].map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={view === key}
                          onClick={() => setView(key)}
                          className={
                            view === key
                              ? "rounded-xl bg-primary px-5 py-2 font-bold text-white"
                              : button
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    {shown.length === 0 && <p>No entries match the filters.</p>}
                    {view === "cards" ? (
                      <CardView
                        entries={shown}
                        photos={photos}
                        onDelete={handleDelete}
                        busy={busy}
                      />
                    ) : (
                      <TableView
                        entries={shown}
                        onDelete={handleDelete}
                        busy={busy}
                      />
                    )}
                    {!b.approved && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleApprove(b)}
                        className="w-full rounded-xl bg-primary py-4 text-xl font-bold text-white disabled:opacity-50"
                      >
                        Approve Complete Batch
                      </button>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}

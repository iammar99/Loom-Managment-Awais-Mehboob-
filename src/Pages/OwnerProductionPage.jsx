import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { supabase } from "../lib/supabase.js";

const PAGE_SIZE = 10;
const inputClass =
  "mt-1 w-full rounded-xl border-2 border-line bg-surface px-3 py-2 text-base text-content focus:border-primary focus:outline-none";
const plainButton =
  "rounded-xl border-2 border-line bg-surface px-5 py-2 font-bold disabled:opacity-40";
// const cell = "border border-line px-4 py-3 text-right";

const today = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
const format = (value) =>
  Number(value || 0).toLocaleString("en-PK", { maximumFractionDigits: 2 });
const money = (value) => {
  const rounded = Math.round(Number(value || 0) * 100) / 100;
  const digits = Number.isInteger(rounded) ? 0 : 2;
  return `Rs. ${rounded.toLocaleString("en-PK", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
};
const formatDate = (value) => value.split("-").reverse().join("/");

function totals(entries) {
  const t = { normal: 0, monday: 0, normalPay: 0, mondayPay: 0, earned: 0 };
  entries.forEach((e) => {
    t.normal += Number(e.normal_meters);
    t.monday += Number(e.monday_meters);
    t.normalPay += Number(e.normal_meters) * Number(e.rate_per_meter);
    t.mondayPay +=
      Number(e.monday_meters) *
      (Number(e.rate_per_meter) + Number(e.special_bonus));
    t.earned += Number(e.earned_amount);
  });
  return t;
}

async function fetchRecords({ from, to, pendingOnly }) {
  const all = [];
  for (let start = 0; ; start += 1000) {
    let query = supabase
      .from("thaan_contributions")
      .select(
        `id, worker_id, normal_meters, monday_meters, rate_per_meter, special_bonus, earned_amount,
         workers(name, photo_path),
         thaans!inner(loom_id, looms(number),
           thaan_cut_batches!inner(id, batch_number, cut_date, approved_at))`,
      )
      .order("created_at")
      .order("id")
      .range(start, start + 999);

    if (from) query = query.gte("thaans.thaan_cut_batches.cut_date", from);
    if (to) query = query.lte("thaans.thaan_cut_batches.cut_date", to);
    if (pendingOnly)
      query = query.is("thaans.thaan_cut_batches.approved_at", null);

    const { data, error } = await query;
    if (error) throw error;
    all.push(...data);
    if (data.length < 1000) break;
  }

  return all.map((row) => {
    const batch = row.thaans.thaan_cut_batches;
    return {
      ...row,
      batchId: batch.id,
      batch: batch.batch_number,
      date: batch.cut_date,
      approved: Boolean(batch.approved_at),
      loomId: row.thaans.loom_id,
      loom: row.thaans.looms.number,
      name: row.workers.name,
    };
  });
}

function groupBatches(records) {
  const map = new Map();
  records.forEach((r) => {
    if (!map.has(r.batchId)) {
      map.set(r.batchId, {
        id: r.batchId,
        number: r.batch,
        date: r.date,
        approved: r.approved,
        entries: [],
      });
    }
    map.get(r.batchId).entries.push(r);
  });
  return [...map.values()].sort(
    (a, b) => Number(a.approved) - Number(b.approved) || b.number - a.number,
  );
}

function WorkerDetails({ entry, photo, onDelete, busy }) {
  const t = totals([entry]);
  const rate = Number(entry.rate_per_meter);
  return (
    <div className="flex gap-3 border-t border-line py-3">
      {photo ? (
        <img
          src={photo}
          alt=""
          className="h-11 w-11 shrink-0 rounded-full object-cover"
        />
      ) : (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">
          {entry.name.charAt(0).toUpperCase()}
        </span>
      )}
      <div className="min-w-0 flex-1 text-base">
        <p className="text-lg font-bold">{entry.name}</p>
        <p>
          Normal: {format(t.normal)} m × {money(rate)} = {money(t.normalPay)}
        </p>
        <p>
          Monday: {format(t.monday)} m ×{" "}
          {money(rate + Number(entry.special_bonus))} = {money(t.mondayPay)}
        </p>
        <p className="font-bold text-primary">
          Total earnings: {money(t.earned)}
        </p>
        {!entry.approved && (
          <button
            type="button"
            onClick={() => onDelete(entry)}
            disabled={busy}
            className="mt-2 rounded-lg border border-error/30 px-3 py-1 font-semibold text-error hover:bg-error/10 disabled:opacity-50"
          >
            Delete entry
          </button>
        )}
      </div>
    </div>
  );
}

function ProductionTable({ batch, onDelete, busy }) {
  const box =
    "border border-line px-1 py-2 sm:px-2 sm:py-3 text-center align-middle break-words";

  const blocks = new Map();

  [...batch.entries]
    .sort((a, b) => a.loom - b.loom)
    .forEach((e) => {
      const key = Math.floor((e.loom - 1) / 6);
      if (!blocks.has(key)) blocks.set(key, []);
      blocks.get(key).push(e);
    });

  return (
    <div className="space-y-4 sm:space-y-6">
      {[...blocks].map(([key, entries]) => {
        const workers = [
          ...new Map(entries.map((e) => [e.worker_id, e.name])),
        ].sort((a, b) => a[1].localeCompare(b[1]));

        const loomNumbers = [...new Set(entries.map((e) => e.loom))];

        return (
          <div
            key={key}
            dir="rtl"
            className="w-full overflow-hidden rounded-xl border border-line bg-surface"
          >
            <table className="w-full table-fixed text-[10px] leading-tight sm:text-sm md:text-lg">
              <thead className="bg-primary-dark text-white">
                <tr>
                  <th className={`${box} w-[12%]`}>لوم</th>

                  {workers.map(([id, name]) => (
                    <th key={id} className={box}>
                      {name}
                    </th>
                  ))}

                  <th className={`${box} w-[14%]`}>اسپیشل</th>
                  <th className={`${box} w-[14%]`}>ٹوٹل</th>
                </tr>
              </thead>

              <tbody>
                {loomNumbers.map((number) => {
                  const rowEntries = entries.filter((e) => e.loom === number);

                  const t = totals(rowEntries);

                  return (
                    <tr key={number} className="odd:bg-background">
                      <td className={`${box} font-bold`}>{number}</td>

                      {workers.map(([id]) => {
                        const entry = rowEntries.find(
                          (e) => e.worker_id === id,
                        );

                        return (
                          <td key={id} className={box}>
                            {entry && (
                              <span className="flex flex-wrap items-center justify-center gap-1">
                                {format(entry.normal_meters)}

                                {!entry.approved && (
                                  <button
                                    type="button"
                                    onClick={() => onDelete(entry)}
                                    disabled={busy}
                                    aria-label={`Delete entry of ${entry.name}, loom ${number}`}
                                    className="rounded px-1 text-error hover:bg-error/10 disabled:opacity-40"
                                  >
                                    ✕
                                  </button>
                                )}
                              </span>
                            )}
                          </td>
                        );
                      })}

                      <td className={box}>{format(t.monday)}</td>

                      <td className={`${box} font-bold`}>
                        {format(t.normal + t.monday)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}

function TotalCards({ entries }) {
  const t = totals(entries);
  const cards = [
    ["Total Normal Meters", format(t.normal), money(t.normalPay)],
    ["Total Monday Meters", format(t.monday), money(t.mondayPay)],
    ["Total Production Meters", format(t.normal + t.monday)],
    ["Total Worker Earnings", money(t.earned)],
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(([label, value, note]) => (
        <div
          key={label}
          className="rounded-2xl border border-line bg-surface p-4"
        >
          <p className="text-content-muted">{label}</p>
          <p className="text-2xl font-bold text-primary">{value}</p>
          {note && <p className="font-semibold">{note}</p>}
        </div>
      ))}
    </div>
  );
}

export default function OwnerProductionPage() {
  const [view, setView] = useState("cards");
  const [from, setFrom] = useState(() => `${today().slice(0, 8)}01`);
  const [to, setTo] = useState(today);
  const [loomId, setLoomId] = useState("");
  const [workerId, setWorkerId] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null); // selected batch, shared by both views
  const [records, setRecords] = useState([]);
  const [looms, setLooms] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [photos, setPhotos] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const [dated, pending, loomResult, workerResult] = await Promise.all([
          fetchRecords({ from, to }),
          fetchRecords({ pendingOnly: true }),
          supabase.from("looms").select("id, number, active").order("number"),
          supabase.from("workers").select("id, name, photo_path").order("name"),
        ]);
        if (loomResult.error) throw loomResult.error;
        if (workerResult.error) throw workerResult.error;

        const urls = {};
        const paths = workerResult.data
          .map((w) => w.photo_path)
          .filter(Boolean);
        if (paths.length) {
          const { data } = await supabase.storage
            .from("worker-photos")
            .createSignedUrls(paths, 3600);
          data?.forEach((item) => {
            urls[item.path] = item.signedUrl;
          });
        }

        if (!active) return;
        setRecords([
          ...new Map([...dated, ...pending].map((r) => [r.id, r])).values(),
        ]);
        setLooms(loomResult.data);
        setWorkers(workerResult.data);
        setPhotos(urls);
      } catch (err) {
        console.error("Production loading error:", err);
        if (!active) return;
        setRecords([]);
        setError("Could not load production records. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [from, to, reload]);

  useEffect(() => {
    setPage(1);
  }, [from, to, loomId, workerId, search]);

  const term = search.trim().toLowerCase();
  const filtering = Boolean(loomId || workerId || term);
  const filtered = records.filter(
    (r) =>
      (!loomId || r.loomId === loomId) &&
      (!workerId || r.worker_id === workerId) &&
      (!term ||
        [r.name, r.loom, r.batch].some((v) =>
          String(v).toLowerCase().includes(term),
        )),
  );
  const fullBatches = new Map(groupBatches(records).map((b) => [b.id, b]));
  const batches = groupBatches(filtered);
  const pageCount = Math.max(1, Math.ceil(batches.length / PAGE_SIZE));
  const visible = batches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const tableBatch = batches.find((b) => b.id === openId) || batches[0];

  function loomRows(batch) {
    const used = new Set(batch.entries.map((e) => e.loomId));
    return looms.filter((l) =>
      filtering ? used.has(l.id) : l.active || used.has(l.id),
    );
  }

  async function handleDelete(entry) {
    setBusy(true);
    const answer = await Swal.fire({
      title: "Delete this entry?",
      text: `${entry.name} · Loom ${entry.loom} · Batch ${entry.batch} (${formatDate(entry.date)}) · Normal ${format(entry.normal_meters)} m, Monday ${format(entry.monday_meters)} m · ${money(entry.earned_amount)}`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete",
      confirmButtonColor: "#b91c1c",
      reverseButtons: true,
      focusCancel: true,
    });

    if (answer.isConfirmed) {
      const { data, error: deleteError } = await supabase
        .from("thaan_contributions")
        .delete()
        .eq("id", entry.id)
        .select("id");

      if (deleteError || data.length === 0) {
        console.error("Delete error:", deleteError);
        await Swal.fire({
          icon: "error",
          title: "Not deleted",
          text:
            deleteError?.code === "23503"
              ? "A payment is linked to this entry, so it cannot be deleted."
              : deleteError?.message ||
                "The entry was not found. The page will refresh.",
        });
      } else {
        setRecords((list) => list.filter((r) => r.id !== entry.id));
        Swal.fire({
          icon: "success",
          title: "Entry deleted",
          timer: 2000,
          showConfirmButton: false,
        });
      }
      setReload((n) => n + 1);
    }
    setBusy(false);
  }

  async function handleApprove(batch) {
    setBusy(true);
    const t = totals(batch.entries);
    const loomCount = new Set(batch.entries.map((e) => e.loomId)).size;
    const answer = await Swal.fire({
      title: `Approve complete batch ${batch.number}?`,
      text: `${loomCount} loom(s) with entries, ${format(t.normal)} normal + ${format(t.monday)} Monday meters, ${money(t.earned)}. This closes the batch for all looms.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Yes, approve",
      confirmButtonColor: "#065f46",
      focusCancel: true,
    });

    if (answer.isConfirmed) {
      const { error: approveError } = await supabase.rpc("approve_batch", {
        p_batch_id: batch.id,
        p_expected_count: batch.entries.length,
      });
      if (approveError) {
        console.error(approveError);
        await Swal.fire({
          icon: "error",
          title: "Not approved",
          text: approveError.message,
        });
      } else {
        setRecords((list) =>
          list.map((r) =>
            r.batchId === batch.id ? { ...r, approved: true } : r,
          ),
        );
        Swal.fire({
          icon: "success",
          title: "Batch approved",
          timer: 2000,
          showConfirmButton: false,
        });
      }
      setReload((n) => n + 1);
    }
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-content sm:text-4xl">
          Production Records
        </h1>
        <div className="flex flex-wrap gap-2">
          {[
            ["cards", "Card View"],
            ["table", "Table View"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => setView(key)}
              className={`rounded-xl border-2 px-5 py-2 font-bold ${
                view === key
                  ? "border-primary bg-primary text-white"
                  : "border-line bg-surface"
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setReload((n) => n + 1)}
            className={plainButton}
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="font-semibold">
          From
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="font-semibold">
          To
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="font-semibold">
          Loom
          <select
            value={loomId}
            onChange={(e) => setLoomId(e.target.value)}
            className={inputClass}
          >
            <option value="">All looms</option>
            {looms.map((l) => (
              <option key={l.id} value={l.id}>
                Loom {l.number}
              </option>
            ))}
          </select>
        </label>
        <label className="font-semibold">
          Worker
          <select
            value={workerId}
            onChange={(e) => setWorkerId(e.target.value)}
            className={inputClass}
          >
            <option value="">All workers</option>
            {workers.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        <label className="font-semibold">
          Search
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, loom or batch"
            className={inputClass}
          />
        </label>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-6 rounded-xl bg-error/10 p-4 font-semibold text-error"
        >
          {error}
        </p>
      )}
      {loading && (
        <p className="mt-6 text-lg text-content-muted">Loading records...</p>
      )}

      {!loading && !error && batches.length === 0 && (
        <p className="mt-6 rounded-2xl border-2 border-dashed border-line bg-surface py-12 text-center text-xl text-content-muted">
          No production records found.
        </p>
      )}

      {!loading && !error && view === "table" && tableBatch && (
        <div className="mt-6 space-y-4">
          <label className="block max-w-sm font-semibold">
            Batch
            <select
              value={tableBatch.id}
              onChange={(e) => setOpenId(e.target.value)}
              className={inputClass}
            >
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  Batch {b.number} · {formatDate(b.date)} ·{" "}
                  {b.approved ? "Approved" : "Pending"}
                </option>
              ))}
            </select>
          </label>
          {filtering && (
            <p className="text-content-muted">
              Totals include only the filtered entries.
            </p>
          )}
          <ProductionTable
            batch={tableBatch}
            looms={loomRows(tableBatch)}
            onDelete={handleDelete}
            busy={busy}
          />
        </div>
      )}

      {!loading && !error && view === "cards" && (
        <>
          <div className="mt-6">
            <TotalCards entries={filtered} />
          </div>

          <div className="mt-6 space-y-4">
            {visible.map((batch) => {
              const full = fullBatches.get(batch.id);
              const fullTotals = totals(full.entries);
              const open = openId === batch.id;
              return (
                <section
                  key={batch.id}
                  className={`rounded-2xl border-2 bg-surface p-4 ${batch.approved ? "border-line" : "border-accent"}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-2xl font-bold">
                        Batch {batch.number} · {formatDate(batch.date)}
                      </h2>
                      <p
                        className={`font-bold ${batch.approved ? "text-success" : "text-error"}`}
                      >
                        {batch.approved ? "Approved" : "Pending"}
                      </p>
                      <p>
                        {format(fullTotals.normal + fullTotals.monday)} meters ·{" "}
                        {money(fullTotals.earned)}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenId(open ? null : batch.id)}
                      className={plainButton}
                    >
                      {open ? "Close" : "Open Batch"}
                    </button>
                  </div>

                  {open && (
                    <div className="mt-4 space-y-4">
                      <TotalCards entries={full.entries} />
                      {filtering && (
                        <p className="text-content-muted">
                          The looms below are filtered. The totals above and
                          approval cover the whole batch.
                        </p>
                      )}

                      <div className="grid gap-4 lg:grid-cols-2">
                        {loomRows(batch).map((loom) => {
                          const entries = batch.entries.filter(
                            (e) => e.loomId === loom.id,
                          );
                          const t = totals(entries);
                          return (
                            <div
                              key={loom.id}
                              className="rounded-2xl border border-line p-4"
                            >
                              <h3 className="text-xl font-bold">
                                Loom {loom.number}
                              </h3>
                              {entries.length === 0 ? (
                                <p className="text-content-muted">No entries</p>
                              ) : (
                                <>
                                  {entries.map((e) => (
                                    <WorkerDetails
                                      key={e.id}
                                      entry={e}
                                      photo={photos[e.workers.photo_path]}
                                      onDelete={handleDelete}
                                      busy={busy}
                                    />
                                  ))}
                                  <div className="rounded-xl bg-background p-3 font-semibold">
                                    <p>
                                      Normal: {format(t.normal)} m ·{" "}
                                      {money(t.normalPay)}
                                    </p>
                                    <p>
                                      Monday: {format(t.monday)} m ·{" "}
                                      {money(t.mondayPay)}
                                    </p>
                                    <p className="font-bold">
                                      Loom total: {format(t.normal + t.monday)}{" "}
                                      m · {money(t.earned)}
                                    </p>
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {!batch.approved && (
                        <button
                          type="button"
                          onClick={() => handleApprove(full)}
                          disabled={busy}
                          className="w-full rounded-xl bg-primary py-4 text-xl font-bold text-white hover:bg-primary-dark disabled:opacity-50"
                        >
                          {busy ? "Please wait..." : "Approve Complete Batch"}
                        </button>
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          {pageCount > 1 && (
            <div className="mt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className={plainButton}
              >
                Previous
              </button>
              <span>
                Page {page} of {pageCount}
              </span>
              <button
                type="button"
                disabled={page >= pageCount}
                onClick={() => setPage(page + 1)}
                className={plainButton}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

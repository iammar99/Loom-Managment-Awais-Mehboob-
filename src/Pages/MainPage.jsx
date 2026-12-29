import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";
import { supabase } from "../lib/supabase.js";

const KEY = "factoryCode";
const WAIT_MESSAGE =
  "آپ کی پیداوار جمع ہو چکی ہے۔ دوبارہ جمع کرنے سے پہلے مالک کی منظوری کا انتظار کریں۔";
const inputClass =
  "mt-2 w-full rounded-xl border-2 border-slate-300 px-4 py-4 text-3xl font-bold text-slate-900 focus:border-blue-700 focus:outline-none";
const bigButton = "w-full rounded-xl bg-blue-900 py-4 text-2xl font-bold text-white disabled:opacity-50";

const clean = (value) => value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");

export default function MainPage() {
  const [code, setCode] = useState(() => localStorage.getItem(KEY) || "");
  const [codeInput, setCodeInput] = useState("");
  const [looms, setLooms] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [loom, setLoom] = useState(null);
  const [worker, setWorker] = useState(null);
  const [normal, setNormal] = useState("");
  const [monday, setMonday] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!code) return;
    let active = true;
    setLoading(true);
    setError("");

    supabase.rpc("get_factory_looms", { p_code: code }).then(({ data, error: err }) => {
      if (!active) return;
      setLoading(false);
      if (!err) {
        setLooms(data);
      } else if (err.message === "invalid_factory_code") {
        localStorage.removeItem(KEY);
        setCode("");
        setError("Wrong factory code.");
      } else {
        console.error(err);
        setError("معلومات لوڈ نہیں ہو سکیں۔");
      }
    });

    return () => {
      active = false;
    };
  }, [code]);

  useEffect(() => {
    if (!loom) return;
    let active = true;
    setWorkers([]);
    setLoading(true);
    setError("");

    supabase.functions
      .invoke("loom-workers", { body: { code, loomId: loom.id } })
      .then(({ data, error: err }) => {
        if (!active) return;
        setLoading(false);
        if (err) {
          console.error(err);
          setError("معلومات لوڈ نہیں ہو سکیں۔");
        } else {
          setWorkers(data.workers);
        }
      });

    return () => {
      active = false;
    };
  }, [loom, code]);

  function saveCode(event) {
    event.preventDefault();
    const value = codeInput.trim();
    if (!value) return;
    localStorage.setItem(KEY, value);
    setCodeInput("");
    setCode(value);
  }

  function goBack() {
    setError("");
    if (worker) {
      setWorker(null);
      setNormal("");
      setMonday("");
    } else {
      setLoom(null);
      setLoading(false);
    }
  }

  async function handleSave() {
    const n = Number(normal || 0);
    const m = Number(monday || 0);
    if (!(n + m > 0)) {
      Swal.fire({ icon: "warning", title: "میٹر لکھیں" });
      return;
    }

    setSaving(true);
    const answer = await Swal.fire({
      title: worker.name,
      text: `عام میٹر: ${n} ، پیر کے میٹر: ${m}`,
      showCancelButton: true,
      confirmButtonText: "محفوظ کریں",
      cancelButtonText: "واپس",
    });
    if (!answer.isConfirmed) {
      setSaving(false);
      return;
    }

    const { error: err } = await supabase.rpc("submit_meters", {
      p_code: code,
      p_loom_id: loom.id,
      p_worker_id: worker.id,
      p_normal: n,
      p_monday: m,
    });
    setSaving(false);

    if (err) {
      console.error(err);
      if (err.message === "pending_approval" || err.code === "23505") {
        goBack();
        Swal.fire({ icon: "info", title: WAIT_MESSAGE, confirmButtonText: "ٹھیک ہے" });
      } else {
        Swal.fire({ icon: "error", title: "محفوظ نہیں ہوا" });
      }
      return;
    }

    goBack();
    Swal.fire({ icon: "success", title: WAIT_MESSAGE, confirmButtonText: "ٹھیک ہے" });
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="bg-blue-900">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-5 sm:px-8 sm:py-6">
          <h1 className="text-2xl font-bold text-white sm:text-4xl">Loom Management</h1>
          <Link
            to="/owner-login"
            className="shrink-0 rounded-xl bg-amber-400 px-5 py-3 text-lg font-extrabold text-slate-900 hover:bg-amber-300 sm:px-8 sm:text-2xl"
          >
            OWNER
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 p-3 sm:p-6" dir="rtl">
        {loading && <p className="py-8 text-center text-xl text-slate-600">لوڈ ہو رہا ہے...</p>}
        {error && <p className="mb-4 rounded-lg bg-red-100 p-3 text-center text-red-700">{error}</p>}

        {!code && (
          <form onSubmit={saveCode} dir="ltr" className="mx-auto max-w-md space-y-4">
            <label className="block text-xl font-bold">
              Factory code (owner enters once)
              <input type="password" value={codeInput} onChange={(e) => setCodeInput(e.target.value)} className={inputClass} />
            </label>
            <button type="submit" className={bigButton}>Save code</button>
          </form>
        )}

        {loom && (
          <div className="mb-6 flex items-center justify-between gap-3">
            <h2 className="text-3xl font-bold text-blue-900">لوم نمبر {loom.number}</h2>
            <button type="button" onClick={goBack} disabled={saving} className="rounded-xl bg-slate-300 px-6 py-3 text-xl font-bold">
              واپس
            </button>
          </div>
        )}

        {code && !loom && (
          <section aria-label="لومز" className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5 xl:grid-cols-6">
            {looms.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLoom(item)}
                className="min-h-28 rounded-lg border border-slate-300 bg-slate-50 px-2 py-3 text-xl font-bold text-blue-900 shadow-sm hover:border-blue-600 hover:bg-blue-50"
              >
                لوم نمبر {item.number}
              </button>
            ))}
          </section>
        )}

        {loom && !worker && (
          <>
            {!loading && !error && workers.length === 0 && (
              <p className="py-8 text-center text-xl">کوئی ملازم نہیں ملا۔</p>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {workers.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setWorker(item)}
                  className="flex flex-col items-center gap-3 rounded-xl border-2 border-slate-300 bg-slate-50 p-4 hover:border-blue-600"
                >
                  {item.photoUrl && <img src={item.photoUrl} alt="" className="h-24 w-24 rounded-full object-cover" />}
                  <span className="text-2xl font-bold text-slate-900">{item.name}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {worker && (
          <div className="mx-auto max-w-md space-y-5">
            <h3 className="text-center text-3xl font-bold">{worker.name}</h3>
            <label className="block text-2xl font-bold">
              عام میٹر
              <input inputMode="decimal" dir="ltr" value={normal} onChange={(e) => setNormal(clean(e.target.value))} className={inputClass} />
            </label>
            <label className="block text-2xl font-bold">
              پیر کے میٹر
              <input inputMode="decimal" dir="ltr" value={monday} onChange={(e) => setMonday(clean(e.target.value))} className={inputClass} />
            </label>
            <button type="button" onClick={handleSave} disabled={saving} className={bigButton}>
              محفوظ کریں
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
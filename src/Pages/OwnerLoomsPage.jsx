import { useCallback, useEffect, useState } from "react";
import Swal from "sweetalert2";
import { supabase } from "../lib/supabase.js";

const inputClass =
  "mt-2 w-full rounded-xl border-2 border-line bg-surface px-4 py-3 text-lg text-content focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/20";

const primaryButton =
  "rounded-xl bg-primary px-6 py-3 text-lg font-bold text-white hover:bg-primary-dark focus:outline-none focus:ring-4 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-60";

const rowButton =
  "rounded-xl border px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50";

const Toast = Swal.mixin({
  toast: true,
  position: "top-end",
  showConfirmButton: false,
  timer: 3000,
  timerProgressBar: true,
});

function showError(title, err) {
  console.error(title, err);
  return Swal.fire({
    title,
    text: err.message || "Please try again.",
    icon: "error",
    confirmButtonColor: "#065f46",
  });
}

function confirmAction(title, text, confirmButtonText) {
  return Swal.fire({
    title,
    text,
    icon: "warning",
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText: "Cancel",
    confirmButtonColor: "#b91c1c",
    cancelButtonColor: "#78716c",
    reverseButtons: true,
    focusCancel: true,
  });
}

function LoomModal({ loom, looms, onSaved, onCancel }) {
  const [number, setNumber] = useState(loom ? String(loom.number) : "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const value = Number(number);

    if (!Number.isInteger(value) || value < 1 || value > 2147483647) {
      setError("Please enter a valid loom number (1 or higher).");
      return;
    }

    if (looms.some((item) => item.number === value && item.id !== loom?.id)) {
      setError(`Loom ${value} already exists.`);
      return;
    }

    setSaving(true);

    try {
      const query = loom
        ? supabase.from("looms").update({ number: value }).eq("id", loom.id)
        : supabase.from("looms").insert({ number: value });

      const { error: saveError } = await query.select("id").single();
      if (saveError) throw saveError;

      Toast.fire({
        icon: "success",
        title: loom ? "Loom updated successfully!" : "Loom added successfully!",
      });
      onSaved();
    } catch (err) {
      console.error("Loom save error:", err);
      setError(
        err.code === "23505"
          ? `Loom ${value} already exists.`
          : err.message || "Could not save the loom."
      );
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="loom-modal-title"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-surface p-6 shadow-2xl"
      >
        <h2 id="loom-modal-title" className="text-2xl font-bold text-content">
          {loom ? "Edit Loom" : "Add New Loom"}
        </h2>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
          <label className="block text-lg font-semibold text-content">
            Loom Number *
            <input
              type="text"
              inputMode="numeric"
              autoFocus
              value={number}
              onChange={(e) => setNumber(e.target.value.replace(/\D/g, ""))}
              className={inputClass}
            />
          </label>

          {error && (
            <p role="alert" className="rounded-xl bg-error/10 p-4 font-semibold text-error">
              {error}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-5">
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="rounded-xl border-2 border-line px-6 py-3 text-lg font-bold text-content hover:bg-background disabled:opacity-60"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className={primaryButton}>
              {saving ? "Saving..." : "Save Loom"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function OwnerLoomsPage() {
  const [looms, setLooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null); // null, "add" or a loom
  const [busyId, setBusyId] = useState(null);

  const loadLooms = useCallback(async () => {
    setError("");

    try {
      const { data, error: loadError } = await supabase
        .from("looms")
        .select("id, number, active")
        .order("number");

      if (loadError) throw loadError;
      setLooms(data);
    } catch (err) {
      console.error("Loom loading error:", err);
      setError(err.message || "Could not load looms. Please refresh.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLooms();
  }, [loadLooms]);

  async function handleToggle(loom) {
    if (loom.active) {
      const result = await confirmAction(
        "Deactivate loom?",
        `Are you sure you want to deactivate Loom ${loom.number}?`,
        "Yes, deactivate"
      );
      if (!result.isConfirmed) return;
    }

    setBusyId(loom.id);

    try {
      const { error: updateError } = await supabase
        .from("looms")
        .update({ active: !loom.active })
        .eq("id", loom.id)
        .select("id")
        .single();

      if (updateError) throw updateError;

      await loadLooms();
      Toast.fire({
        icon: "success",
        title: loom.active ? "Loom deactivated!" : "Loom activated!",
      });
    } catch (err) {
      await showError("Unable to update loom", err);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(loom) {
    const result = await confirmAction(
      "Delete loom?",
      `Permanently delete Loom ${loom.number}? This cannot be undone.`,
      "Yes, delete"
    );
    if (!result.isConfirmed) return;

    setBusyId(loom.id);

    try {
      const { error: deleteError } = await supabase.rpc("delete_loom_if_no_history", {
        p_loom_id: loom.id,
      });

      if (deleteError) throw deleteError;

      await loadLooms();
      Toast.fire({ icon: "success", title: "Loom deleted successfully!" });
    } catch (err) {
      await showError("Unable to delete loom", err);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-content sm:text-4xl">Loom Management</h1>
          <p className="mt-2 text-lg text-content-muted">Manage your factory looms.</p>
        </div>
        <button
          type="button"
          onClick={() => setModal("add")}
          disabled={loading}
          className={`self-start sm:self-auto ${primaryButton}`}
        >
          + Add Loom
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-6 rounded-xl bg-error/10 p-4 font-semibold text-error">
          {error}
        </p>
      )}

      {loading && <p className="mt-8 text-lg text-content-muted">Loading looms...</p>}

      {!loading && !error && looms.length === 0 && (
        <p className="mt-8 rounded-2xl border-2 border-dashed border-line bg-surface px-6 py-16 text-center text-xl text-content-muted">
          No looms yet. Click Add Loom to create one.
        </p>
      )}

      <ul className="mt-8 space-y-3">
        {looms.map((loom) => (
          <li
            key={loom.id}
            className={`flex flex-wrap items-center gap-3 rounded-2xl border border-line p-4 ${
              loom.active ? "bg-surface" : "bg-stone-200"
            }`}
          >
            <p className="min-w-0 flex-1 text-xl font-bold text-content">Loom {loom.number}</p>

            <span
              className={`rounded-full px-3 py-2 text-sm font-bold ${
                loom.active ? "bg-success/10 text-success" : "bg-error/10 text-error"
              }`}
            >
              {loom.active ? "Active" : "Inactive"}
            </span>

            <button
              type="button"
              onClick={() => setModal(loom)}
              disabled={busyId !== null}
              className={`${rowButton} border-line text-content hover:bg-background`}
            >
              Edit
            </button>

            <button
              type="button"
              onClick={() => handleToggle(loom)}
              disabled={busyId !== null}
              className={`${rowButton} ${
                loom.active
                  ? "border-error/30 text-error hover:bg-error/10"
                  : "border-success/30 text-success hover:bg-success/10"
              }`}
            >
              {loom.active ? "Deactivate" : "Activate"}
            </button>

            <button
              type="button"
              onClick={() => handleDelete(loom)}
              disabled={busyId !== null}
              className={`${rowButton} border-error/30 text-error hover:bg-error/10`}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>

      {modal && (
        <LoomModal
          loom={modal === "add" ? null : modal}
          looms={looms}
          onCancel={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            loadLooms();
          }}
        />
      )}
    </div>
  );
}
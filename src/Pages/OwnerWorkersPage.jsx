
import { useCallback, useEffect, useState } from "react";
import Swal from "sweetalert2";
import { supabase } from "../lib/supabase.js";

const BUCKET = "worker-photos";
const MAX_SIZE = 2 * 1024 * 1024;

const EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const inputClass =
  "mt-2 w-full rounded-xl border-2 border-line bg-surface px-4 py-3 text-lg text-content focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/20";

const primaryButton =
  "rounded-xl bg-primary px-6 py-3 text-lg font-bold text-white hover:bg-primary-dark focus:outline-none focus:ring-4 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-60";

const Toast = Swal.mixin({
  toast: true,
  position: "top-end",
  showConfirmButton: false,
  timer: 3000,
  timerProgressBar: true,
});

function Avatar({ name, url }) {
  const [failed, setFailed] = useState(false);

  const initials = (name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  if (url && !failed) {
    return (
      <img
        src={url}
        alt={`${name} profile`}
        onError={() => setFailed(true)}
        className="h-16 w-16 shrink-0 rounded-full object-cover"
      />
    );
  }

  return (
    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-stone-200 text-xl font-bold text-primary">
      {initials}
    </span>
  );
}

function AddWorkerModal({ onSaved, onCancel }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!photo) {
      setPreview("");
      return;
    }

    const url = URL.createObjectURL(photo);
    setPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function handlePhoto(event) {
    const file = event.target.files[0];
    setError("");
    setPhoto(null);

    if (!file) return;

    if (!EXTENSIONS[file.type] || file.size > MAX_SIZE) {
      setError("Choose a JPG, PNG or WEBP image of 2 MB or less.");
      event.target.value = "";
      return;
    }

    setPhoto(file);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Please enter the worker's full name.");
      return;
    }

    if (phone && !/^\d{11}$/.test(phone)) {
      setError("Phone number must contain exactly 11 digits.");
      return;
    }

    setSaving(true);
    let photoPath = null;

    try {
      if (photo) {
        const { data, error: userError } = await supabase.auth.getUser();

        if (userError) throw userError;
        if (!data.user) throw new Error("You are not logged in.");

        const fileName = `${Date.now()}-${Math.random()
          .toString(36)
          .slice(2)}.${EXTENSIONS[photo.type]}`;

        photoPath = `${data.user.id}/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from(BUCKET)
          .upload(photoPath, photo, {
            contentType: photo.type,
          });

        if (uploadError) throw uploadError;
      }

      const { error: insertError } = await supabase.from("workers").insert({
        name: name.trim(),
        phone: phone || null,
        notes: notes.trim() || null,
        photo_path: photoPath,
        active: true,
      });

      if (insertError) throw insertError;

      onSaved();

      Toast.fire({
        icon: "success",
        title: "Worker added successfully!",
      });
    } catch (err) {
      console.error("Worker save error:", err);

      if (photoPath) {
        const { error: removeError } = await supabase.storage
          .from(BUCKET)
          .remove([photoPath]);

        if (removeError) console.error("Photo cleanup error:", removeError);
      }

      if (err.code === "23505") {
        setError(
          "A worker with this same name and phone number already exists."
        );

        Toast.fire({
          icon: "warning",
          title: "Duplicate worker",
        });
      } else {
        setError(err.message || "Could not save the worker.");

        Toast.fire({
          icon: "error",
          title: "Unable to add worker",
        });
      }

      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-worker-title"
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-surface shadow-2xl"
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-line bg-surface px-6 py-5">
          <h2 id="add-worker-title" className="text-2xl font-bold text-content">
            Add New Worker
          </h2>

          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            aria-label="Close"
            className="rounded-lg px-3 py-1 text-3xl text-content-muted hover:bg-background disabled:opacity-50"
          >
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <label className="block text-lg font-semibold text-content">
            Full Name *
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter worker's full name"
              className={inputClass}
            />
          </label>

          <label className="block text-lg font-semibold text-content">
            Phone Number
            <input
              type="tel"
              inputMode="numeric"
              maxLength={11}
              value={phone}
              onChange={(e) =>
                setPhone(e.target.value.replace(/\D/g, "").slice(0, 11))
              }
              placeholder="03001234567"
              className={inputClass}
            />
            <span className="mt-1 block text-sm font-normal text-content-muted">
              Enter exactly 11 digits. Phone number is optional.
            </span>
          </label>

          <div>
            <label className="block text-lg font-semibold text-content">
              Profile Photo
            </label>

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhoto}
              className="mt-2 block w-full text-base text-content"
            />

            {preview && (
              <div className="mt-4 flex items-center gap-4">
                <img
                  src={preview}
                  alt="Selected worker photo"
                  className="h-24 w-24 rounded-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  className="font-semibold text-error hover:underline"
                >
                  Remove photo
                </button>
              </div>
            )}
          </div>

          <label className="block text-lg font-semibold text-content">
            Notes
            <textarea
              rows="3"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes"
              className={inputClass}
            />
          </label>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-error/10 p-4 text-base font-semibold text-error"
            >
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
              {saving ? "Saving..." : "Save Worker"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function OwnerWorkersPage() {
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);

  const loadWorkers = useCallback(async () => {
    setError("");

    try {
      const { data, error: loadError } = await supabase
        .from("workers")
        .select("id, name, phone, photo_path, active")
        .order("name");

      if (loadError) throw loadError;

      const paths = data.map((worker) => worker.photo_path).filter(Boolean);
      const urls = {};

      if (paths.length) {
        const { data: signed, error: signedError } = await supabase.storage
          .from(BUCKET)
          .createSignedUrls(paths, 3600);

        if (signedError) throw signedError;

        signed?.forEach((item) => {
          if (item.signedUrl) {
            urls[item.path] = item.signedUrl;
          }
        });
      }

      setWorkers(
        data.map((worker) => ({
          ...worker,
          photoUrl: urls[worker.photo_path],
        }))
      );
    } catch (err) {
      console.error("Worker loading error:", err);
      setError(err.message || "Could not load workers. Please refresh.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkers();
  }, [loadWorkers]);

  async function handleDelete(worker) {
    const result = await Swal.fire({
      title: "Delete worker?",
      text: `Are you sure you want to permanently delete ${worker.name}? This action cannot be undone.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#b91c1c",
      cancelButtonColor: "#78716c",
      reverseButtons: true,
      focusCancel: true,
    });

    if (!result.isConfirmed) return;

    setDeletingId(worker.id);

    try {
      const { error: deleteError } = await supabase.rpc(
        "delete_worker_if_no_history",
        { p_worker_id: worker.id }
      );

      if (deleteError) throw deleteError;

      if (worker.photo_path) {
        const { error: photoError } = await supabase.storage
          .from(BUCKET)
          .remove([worker.photo_path]);

        if (photoError) {
          console.error("Photo cleanup error:", photoError);
        }
      }

      setWorkers((current) =>
        current.filter((item) => item.id !== worker.id)
      );

      Toast.fire({
        icon: "success",
        title: "Worker deleted successfully!",
      });
    } catch (err) {
      console.error("Worker deletion error:", err);

      await Swal.fire({
        title: "Unable to delete worker",
        text: err.message || "This worker may have existing records.",
        icon: "error",
        confirmButtonText: "Understood",
        confirmButtonColor: "#065f46",
      });
    } finally {
      setDeletingId(null);
    }
  }

  async function handleToggleActive(worker) {
    const newStatus = !worker.active;

    if (!newStatus) {
      const result = await Swal.fire({
        title: "Deactivate worker?",
        text: `Are you sure you want to deactivate ${worker.name}?`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Yes, deactivate",
        cancelButtonText: "Cancel",
        confirmButtonColor: "#b91c1c",
        cancelButtonColor: "#78716c",
        reverseButtons: true,
        focusCancel: true,
      });

      if (!result.isConfirmed) return;
    }

    setTogglingId(worker.id);

    try {
      const { data, error: updateError } = await supabase
        .from("workers")
        .update({ active: newStatus })
        .eq("id", worker.id)
        .select("id, active")
        .single();

      if (updateError) throw updateError;

      setWorkers((current) =>
        current.map((item) =>
          item.id === worker.id ? { ...item, active: data.active } : item
        )
      );

      setTogglingId(null);

      Toast.fire({
        icon: "success",
        title: newStatus
          ? "Worker activated successfully!"
          : "Worker deactivated successfully!",
      });
    } catch (err) {
      console.error("Worker status update error:", err);

      await Swal.fire({
        title: "Unable to update worker",
        text: err.message || "Please try again.",
        icon: "error",
        confirmButtonColor: "#065f46",
      });

      setTogglingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-content sm:text-4xl">
            Worker Management
          </h1>
          <p className="mt-2 text-lg text-content-muted">
            Manage your factory workers.
          </p>
        </div>

        {!showForm && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className={`self-start sm:self-auto ${primaryButton}`}
          >
            + Add Worker
          </button>
        )}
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
        <p className="mt-8 text-lg text-content-muted">Loading workers...</p>
      )}

      {!loading && !error && workers.length === 0 && (
        <section className="mt-8 rounded-2xl border-2 border-dashed border-line bg-surface px-6 py-16 text-center">
          <h2 className="text-2xl font-bold text-content">No workers yet</h2>
          <p className="mt-3 text-lg text-content-muted">
            Click Add Worker to register your first worker.
          </p>
        </section>
      )}

      {!loading && workers.length > 0 && (
        <ul className="mt-8 space-y-3">
          {workers.map((worker) => (
            <li
              key={worker.id}
              className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-surface p-4"
            >
              <Avatar name={worker.name} url={worker.photoUrl} />

              <div className="min-w-0 flex-1">
                <p className="break-words text-xl font-bold text-content">
                  {worker.name}
                </p>
                <p className="text-base text-content-muted">
                  {worker.phone || "No phone number"}
                </p>
              </div>

              <span
                className={`rounded-full px-3 py-2 text-sm font-bold ${
                  worker.active
                    ? "bg-success/10 text-success"
                    : "bg-error/10 text-error"
                }`}
              >
                {worker.active ? "Active" : "Inactive"}
              </span>

              <button
                type="button"
                onClick={() => handleToggleActive(worker)}
                disabled={togglingId !== null || deletingId !== null}
                className={`rounded-xl border px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                  worker.active
                    ? "border-error/30 text-error hover:bg-error/10"
                    : "border-success/30 text-success hover:bg-success/10"
                }`}
              >
                {togglingId === worker.id
                  ? "Updating..."
                  : worker.active
                    ? "Deactivate"
                    : "Activate"}
              </button>

              <button
                type="button"
                onClick={() => handleDelete(worker)}
                disabled={deletingId !== null || togglingId !== null}
                className="rounded-xl border border-error/30 px-4 py-2 font-semibold text-error hover:bg-error/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deletingId === worker.id ? "Deleting..." : "Delete"}
              </button>
            </li>
          ))}
        </ul>
      )}

      {showForm && (
        <AddWorkerModal
          onCancel={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            loadWorkers();
          }}
        />
      )}
    </div>
  );
}

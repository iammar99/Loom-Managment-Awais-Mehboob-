import Swal from "sweetalert2";
import { supabase } from "../../lib/supabase.js";
import { format, money, formatDate, today } from "./utils.js";

const cell = "border border-line px-3 py-2 text-right";
const range = (a, b) => (a == null ? "-" : a === b ? money(a) : `${money(a)} – ${money(b)}`);
const headings = ["Worker", "Normal m", "Monday m", "Normal rate", "Monday rate", "Normal earnings",
  "Monday earnings", "Week total", "Paid", "Week remaining"];

function newId() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export default function WeeklyPayroll({ week, payroll, photos, onPaid, busy, setBusy }) {
  async function pay(w, due) {
    setBusy(true);
    const requestId = newId();
    const { value } = await Swal.fire({
      titleText: `Pay ${w.name}`,
      html: `<p>Total outstanding: <b>${money(due)}</b></p>
        <p>Keep the full amount, or enter a smaller one.</p>
        <input id="amount" type="number" step="0.01" min="0.01" class="swal2-input" value="${due}" aria-label="Amount">
        <input id="date" type="date" class="swal2-input" value="${today()}" max="${today()}" aria-label="Payment date">
        <input id="note" class="swal2-input" placeholder="Note (optional)">`,
      showCancelButton: true,
      confirmButtonText: "Record payment",
      confirmButtonColor: "#065f46",
      preConfirm: () => {
        const amount = Number(document.getElementById("amount").value);
        const date = document.getElementById("date").value;
        if (!(amount > 0) || amount > due || !date) {
          Swal.showValidationMessage("Enter a date and an amount up to the balance.");
          return false;
        }
        return { amount, date, note: document.getElementById("note").value };
      },
    });

    if (value) {
      const { error } = await supabase.rpc("record_production_payment", {
        p_request_id: requestId,
        p_worker_id: w.worker_id,
        p_week_start: week,
        p_amount: value.amount,
        p_expected_due: due,
        p_date: value.date,
        p_notes: value.note,
      });
      await Swal.fire(
        error
          ? { icon: "error", title: "Payment not recorded", text: error.message }
          : { icon: "success", title: "Payment recorded", text: `Remaining: ${money(due - value.amount)}` }
      );
      onPaid();
    }
    setBusy(false);
  }

  const summary = payroll.workers.filter((w) => w.earned > 0);

  return (
    <>
      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full whitespace-nowrap text-base">
          <thead className="bg-primary-dark text-white">
            <tr>
              {headings.map((h) => (
                <th key={h} className={`${cell} first:sticky first:left-0 first:bg-primary-dark first:text-left`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {summary.length === 0 && (
              <tr><td colSpan={headings.length} className="p-6 text-center">No production in this week.</td></tr>
            )}
            {summary.map((w) => (
              <tr key={w.worker_id}>
                <td className="sticky left-0 border border-line bg-surface px-3 py-2 font-bold">
                  <span className="flex items-center gap-2">
                    {photos[w.photo_path] ? (
                      <img src={photos[w.photo_path]} alt="" className="h-9 w-9 rounded-full object-cover" />
                    ) : (
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
                        {w.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                    {w.name}
                  </span>
                </td>
                <td className={cell}>{format(w.normal)}</td>
                <td className={cell}>{format(w.monday)}</td>
                <td className={cell}>{range(w.rate_min, w.rate_max)}</td>
                <td className={cell}>{range(w.monday_min, w.monday_max)}</td>
                <td className={cell}>{money(w.normal_pay)}</td>
                <td className={cell}>{money(w.monday_pay)}</td>
                <td className={`${cell} font-bold`}>{money(w.earned)}</td>
                <td className={cell}>{money(w.paid)}</td>
                <td className={`${cell} font-bold`}>{money(w.earned - w.paid)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-4">
        <h2 className="text-2xl font-bold">Payments</h2>
        <ul className="mt-3 space-y-3">
          {payroll.workers.map((w) => {
            const due = Math.round((w.previous + w.payable_remaining) * 100) / 100;
            return (
              <li key={w.worker_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-4">
                <div>
                  <p className="text-xl font-bold">{w.name}</p>
                  <p>Previous outstanding: {money(w.previous)}</p>
                  {w.pending > 0 && <p className="text-error">Not yet payable (awaiting approval): {money(w.pending)}</p>}
                  <p className="text-lg font-bold">Total payable now: {money(due)}</p>
                </div>
                <button
                  type="button"
                  disabled={busy || due <= 0}
                  onClick={() => pay(w, due)}
                  className="rounded-xl bg-primary px-8 py-3 text-lg font-bold text-white disabled:opacity-40"
                >
                  Pay
                </button>
              </li>
            );
          })}
        </ul>

        <h3 className="mt-6 text-xl font-bold">Payment history</h3>
        {payroll.payments.length === 0 && <p className="text-content-muted">No payments yet.</p>}
        {payroll.payments.map((p) => (
          <div key={p.id} className="border-t border-line py-2">
            <p className="font-semibold">{formatDate(p.payment_date)} · {p.name} · {money(p.amount)}</p>
            <p className="text-content-muted">
              This week {money(p.this_week)} · Older weeks {money(p.older)}{p.notes ? ` · ${p.notes}` : ""}
            </p>
          </div>
        ))}
      </section>
    </>
  );
}
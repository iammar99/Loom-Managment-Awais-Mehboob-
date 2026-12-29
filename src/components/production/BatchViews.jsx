import { format, money, totals } from "./utils.js";

const box = "border border-line px-4 py-3 text-center";

function DeleteButton({ entry, onDelete, busy, children }) {
  if (entry.approved) return null;
  return (
    <button
      type="button"
      onClick={() => onDelete(entry)}
      disabled={busy}
      aria-label={`Delete entry of ${entry.name}, loom ${entry.loom}`}
      className="rounded-lg border border-error/30 px-2 font-semibold text-error hover:bg-error/10 disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export function CardView({ entries, photos, onDelete, busy }) {
  const looms = [...new Set(entries.map((e) => e.loom))].sort((a, b) => a - b);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {looms.map((number) => {
        const rows = entries.filter((e) => e.loom === number);
        const t = totals(rows);
        return (
          <div key={number} className="rounded-2xl border border-line p-4">
            <h4 className="text-xl font-bold">Loom {number}</h4>
            {rows.map((e) => {
              const rate = Number(e.rate_per_meter);
              const mondayRate = rate + Number(e.special_bonus);
              return (
                <div key={e.id} className="flex gap-3 border-t border-line py-3">
                  {photos[e.workers.photo_path] && (
                    <img src={photos[e.workers.photo_path]} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
                  )}
                  <div>
                    <p className="text-lg font-bold">{e.name}</p>
                    <p>Normal: {format(e.normal_meters)} m × {money(rate)} = {money(e.normal_meters * rate)}</p>
                    <p>Monday: {format(e.monday_meters)} m × {money(mondayRate)} = {money(e.monday_meters * mondayRate)}</p>
                    <p className="font-bold text-primary">Total: {money(e.earned_amount)}</p>
                    <DeleteButton entry={e} onDelete={onDelete} busy={busy}>Delete entry</DeleteButton>
                  </div>
                </div>
              );
            })}
            <p className="rounded-xl bg-background p-3 font-bold">
              Normal {format(t.normal)} m · Monday {format(t.monday)} m · {money(t.earned)}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export function TableView({ entries, onDelete, busy }) {
  const blocks = [0, 1, 2, 3]
    .map((i) => entries.filter((e) => Math.floor((e.loom - 1) / 6) === i))
    .concat([entries.filter((e) => e.loom > 24)])
    .filter((b) => b.length);

  return (
    <div className="space-y-6">
      {blocks.map((block) => {
        const workers = [...new Map(block.map((e) => [e.worker_id, e.name]))];
        const looms = [...new Set(block.map((e) => e.loom))].sort((a, b) => a - b);
        return (
          <div key={looms[0]} dir="rtl" className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full whitespace-nowrap text-lg">
              <thead className="bg-primary-dark text-white">
                <tr>
                  <th className={box}>لوم</th>
                  {workers.map(([id, name]) => <th key={id} className={box}>{name}</th>)}
                  <th className={box}>اسپیشل</th>
                  <th className={box}>ٹوٹل</th>
                </tr>
              </thead>
              <tbody>
                {looms.map((number) => {
                  const rows = block.filter((e) => e.loom === number);
                  const t = totals(rows);
                  return (
                    <tr key={number} className="odd:bg-background">
                      <td className={`${box} font-bold`}>{number}</td>
                      {workers.map(([id]) => {
                        const e = rows.find((r) => r.worker_id === id);
                        return (
                          <td key={id} className={box}>
                            {e && (
                              <span className="inline-flex items-center gap-2">
                                {format(e.normal_meters)}
                                <DeleteButton entry={e} onDelete={onDelete} busy={busy}>✕</DeleteButton>
                              </span>
                            )}
                          </td>
                        );
                      })}
                      <td className={box}>{format(t.monday)}</td>
                      <td className={`${box} font-bold`}>{format(t.normal + t.monday)}</td>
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
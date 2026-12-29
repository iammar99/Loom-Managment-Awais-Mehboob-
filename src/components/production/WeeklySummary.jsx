import { format, totals } from "./utils.js";

const cell = "border border-line px-1 py-2 text-center break-words lg:px-3";

function workersOf(entries) {
  return [...new Map(entries.map((e) => [e.worker_id, e.name]))].sort((a, b) =>
    a[1].localeCompare(b[1]),
  );
}

const normalOf = (entries, workerId) =>
  totals(entries.filter((e) => e.worker_id === workerId)).normal;

export default function WeeklySummary({ entries }) {
  if (!entries.length) return null;

  const groups = [
    ...new Set(entries.map((e) => Math.floor((e.loom - 1) / 6))),
  ].sort((a, b) => a - b);

  return (
    <section className="space-y-4">
      <h3 className="text-xl font-bold">Weekly Production Summary</h3>

      {groups.map((group) => {
        const rows = entries.filter(
          (e) => Math.floor((e.loom - 1) / 6) === group,
        );
        const workers = workersOf(rows);
        const looms = [...new Set(rows.map((e) => e.loom))].sort(
          (a, b) => a - b,
        );
        const groupTotal = totals(rows);

        return (
          <div
            key={group}
            className="rounded-xl border border-line bg-surface p-2"
          >
            <p className="mb-2 font-bold">
              Looms {group * 6 + 1}–{group * 6 + 6}
            </p>

            {/* Wide screens: one column per worker */}
            <table className="hidden w-full table-fixed md:table">
              <thead className="bg-primary-dark text-white">
                <tr>
                  <th className={cell}>Total</th>
                  <th className={cell}>Special</th>
                  {workers.map(([id, name]) => (
                    <th key={id} className={cell}>
                      {name}
                    </th>
                  ))}
                  <th className={cell}>Loom #</th>
                </tr>
              </thead>
              <tbody>
                {looms.map((loom) => {
                  const list = rows.filter((e) => e.loom === loom);
                  const t = totals(list);
                  return (
                    <tr key={loom}>
                      <td className={`${cell} font-bold`}>
                        {format(t.normal + t.monday)}
                      </td>
                      <td className={cell}>{format(t.monday)}</td>
                      {workers.map(([id]) => (
                        <td key={id} className={cell}>
                          {list.some((e) => e.worker_id === id)
                            ? format(normalOf(list, id))
                            : ""}
                        </td>
                      ))}
                      <td className={`${cell} font-bold`}>{loom}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t-4 border-accent bg-accent/20 text-lg font-extrabold text-primary-dark">
                {" "}
                <tr>
                  <td className={cell}>
                    {format(groupTotal.normal + groupTotal.monday)}
                  </td>
                  <td className={cell}>{format(groupTotal.monday)}</td>
                  {workers.map(([id]) => (
                    <td key={id} className={cell}>
                      {format(normalOf(rows, id))}
                    </td>
                  ))}
                  <td className={cell}>Total</td>
                </tr>
              </tfoot>
            </table>

            {/* Phones: four columns */}
            <table className="w-full table-fixed text-sm md:hidden">
              <thead className="bg-primary-dark text-white">
                <tr>
                  <th className={`${cell} w-12`}>Loom</th>
                  <th className={cell}>Workers</th>
                  <th className={`${cell} w-16`}>Special</th>
                  <th className={`${cell} w-16`}>Total</th>
                </tr>
              </thead>
              <tbody>
                {looms.map((loom) => {
                  const list = rows.filter((e) => e.loom === loom);
                  const t = totals(list);
                  return (
                    <tr key={loom}>
                      <td className={`${cell} font-bold`}>{loom}</td>
                      <td className={cell}>
                        {workersOf(list).map(([id, name]) => (
                          <p key={id}>
                            {name}: <b>{format(normalOf(list, id))}</b>
                          </p>
                        ))}
                      </td>
                      <td className={cell}>{format(t.monday)}</td>
                      <td className={`${cell} font-bold`}>
                        {format(t.normal + t.monday)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t-4 border-accent bg-accent/20 text-base font-extrabold text-primary-dark">
                {" "}
                <tr>
                  <td className={cell}>Total</td>
                  <td className={cell}>
                    {workers.map(([id, name]) => (
                      <p key={id}>
                        {name}: {format(normalOf(rows, id))}
                      </p>
                    ))}
                  </td>
                  <td className={cell}>{format(groupTotal.monday)}</td>
                  <td className={cell}>
                    {format(groupTotal.normal + groupTotal.monday)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        );
      })}
    </section>
  );
}

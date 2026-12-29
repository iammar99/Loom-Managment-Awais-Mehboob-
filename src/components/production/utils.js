export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
export const format = (v) => Number(v || 0).toLocaleString("en-PK", { maximumFractionDigits: 2 });
export const money = (v) => `Rs. ${format(v)}`;
export const formatDate = (v) => v.split("-").reverse().join("/");
export const addDays = (date, days) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export function totals(entries) {
  const t = { normal: 0, monday: 0, earned: 0 };
  entries.forEach((e) => {
    t.normal += Number(e.normal_meters);
    t.monday += Number(e.monday_meters);
    t.earned += Number(e.earned_amount);
  });
  return t;
}
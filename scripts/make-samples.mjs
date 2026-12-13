// Generates fake sample exports in public/samples. All names and numbers are invented.
import { writeFileSync } from "node:fs";

// Small deterministic random generator so the files are the same every time.
let seed = 20261213;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const cell = (s) => (/[",\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
const csv = (headers, rows) => [headers.join(","), ...rows.map((r) => headers.map((h) => cell(r[h] ?? "")).join(","))].join("\n") + "\n";
const money = (c) => (c / 100).toFixed(2);

const customers = ["Al Noor Trading LLC", "Gulf Fresh Foods", "Desert Rose Interiors", "Blue Harbour Logistics", "Sahara Tech Solutions", "Marina Health Clinic", "Falcon Auto Parts", "Palm Grove Hotels"];
const ddmmyyyy = (d) => `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
const iso = (d) => d.toISOString().slice(0, 10);

// ---------- Open invoices ----------
const inv = [];
for (let i = 1; i <= 60; i++) {
  const date = new Date(Date.UTC(2026, 7, 1 + Math.floor(rnd() * 120)));
  const total = Math.round((200 + rnd() * 18000) * 100);
  const paid = rnd() < 0.3 ? Math.round(total * (0.2 + rnd() * 0.5)) : 0;
  inv.push({ no: `INV-${String(i).padStart(4, "0")}`, customer: pick(customers), date, currency: "AED", total, open: total - paid });
}
const oldInv = inv.map((r) => ({ "Invoice No": r.no, Customer: r.customer, "Invoice Date": ddmmyyyy(r.date), Currency: r.currency, "Total Amount": money(r.total), "Open Balance": money(r.open) }));

// The "new system" export, with typical migration problems injected.
let newInv = inv.map((r) => ({ no: r.no, customer: r.customer, date: r.date, currency: r.currency, total: r.total, open: r.open }));
const drop = new Set(["INV-0007", "INV-0023", "INV-0041"]); // missing in new
newInv = newInv.filter((r) => !drop.has(r.no));
const find = (no) => newInv.find((r) => r.no === no);
find("INV-0045").no = "INV045"; // formatting only, matches after normalising
find("INV-0012").no = "inv-0012"; // case only
find("INV-0030").no = "NI-3030"; // renumbered
find("INV-0052").no = "NI-3052"; // renumbered
find("INV-0003").total += 5000; find("INV-0003").open += 5000; // amount changed
find("INV-0019").open = -find("INV-0019").open; // sign flipped
find("INV-0027").total += 1; find("INV-0027").open += 1; // rounding, 0.01
find("INV-0036").open = find("INV-0036").open - 12000; // big difference
find("INV-0044").customer = "Falcon Auto Spares"; // text changed
find("INV-0050").currency = "USD"; // text changed
find("INV-0015").date = new Date(find("INV-0015").date.getTime() + 86400000); // date moved by a day
newInv.push({ ...find("INV-0058") }); // duplicated in migration
newInv.push({ ...find("INV-0021") }); // duplicated in migration
newInv.push({ no: "OB-0001", customer: "Gulf Fresh Foods", date: new Date(Date.UTC(2026, 11, 1)), currency: "AED", total: 125050, open: 125050 }); // only in new
newInv.push({ no: "OB-0002", customer: "Palm Grove Hotels", date: new Date(Date.UTC(2026, 11, 1)), currency: "AED", total: 88000, open: 88000 }); // only in new
// Shuffle a little so the order differs.
newInv.sort(() => rnd() - 0.5);
const newOut = newInv.map((r) => ({ "Document Number": r.no, "Customer Name": r.customer, "Invoice Date": iso(r.date), Currency: r.currency, "Total Amount": money(r.total).replace(/\B(?=(\d{3})+(?!\d))/g, ","), "Open Balance": money(r.open) }));
// Keys in the old file use a different header name than the new one to show column pairing by hand:
writeFileSync("public/samples/invoices-old.csv", csv(["Invoice No", "Customer", "Invoice Date", "Currency", "Total Amount", "Open Balance"], oldInv));
writeFileSync("public/samples/invoices-new.csv", csv(["Document Number", "Customer Name", "Invoice Date", "Currency", "Total Amount", "Open Balance"], newOut));

// ---------- Trial balance ----------
const accounts = [
  ["1000", "Cash on hand", 1250000, 0], ["1010", "Bank - Emirates NBD", 48562050, 0], ["1100", "Accounts receivable", 21480075, 0], ["1200", "Inventory", 15320000, 0],
  ["1500", "Equipment", 9500000, 0], ["1590", "Accumulated depreciation", 0, 3120000], ["2000", "Accounts payable", 0, 12840030], ["2100", "VAT payable", 0, 1860025],
  ["2200", "Accrued expenses", 0, 2410000], ["3000", "Share capital", 0, 30000000], ["3100", "Retained earnings", 0, 24730000], ["4000", "Sales", 0, 98400000],
  ["5000", "Cost of goods sold", 52100000, 0], ["6000", "Salaries", 24800000, 0], ["6100", "Rent", 7200000, 0], ["6200", "Utilities", 1450040, 0], ["6900", "Depreciation", 1560000, 0],
];
const sumD = accounts.reduce((s, a) => s + a[2], 0), sumC = accounts.reduce((s, a) => s + a[3], 0);
accounts.push(["9999", "Suspense", sumC > sumD ? sumC - sumD : 0, sumD > sumC ? sumD - sumC : 0]);
const tbOld = accounts.map(([a, n, d, c]) => ({ "Account Code": a, "Account Name": n, Debit: money(d), Credit: money(c) }));
const tbNew = accounts.filter((a) => a[0] !== "6200").map(([a, n, d, c]) => ({ "Account Code": a, "Account Name": n, Debit: money(d), Credit: money(c) }));
const row = (code) => tbNew.find((r) => r["Account Code"] === code);
row("1100").Debit = money(21480075 + 5000); // changed
row("2100")["Account Name"] = "VAT output payable"; // renamed account, text diff
tbNew.push({ "Account Code": "1105", "Account Name": "Accounts receivable - migrated", Debit: "250.00", Credit: "0.00" });
writeFileSync("public/samples/trial-balance-old.csv", csv(["Account Code", "Account Name", "Debit", "Credit"], tbOld));
writeFileSync("public/samples/trial-balance-new.csv", csv(["Account Code", "Account Name", "Debit", "Credit"], tbNew));
console.log("invoices old/new:", oldInv.length, newOut.length, "| trial balance old/new:", tbOld.length, tbNew.length);

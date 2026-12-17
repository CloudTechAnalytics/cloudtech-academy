import type { PaymentAccount } from "@/lib/backend";
import { SITE } from "@/lib/site";

/** Everything printed on a programme invoice. Amounts are in `currency`. */
export type InvoiceData = {
  /** The application reference: the invoice number and the transfer reference. */
  reference: string;
  issuedOn: Date;
  name: string;
  email: string;
  whatsapp: string;
  programme: string;
  /** e.g. "January 2027 batch · starts 12 Jan" */
  batch: string | null;
  duration: string | null;
  currency: string;
  /** The programme's normal price. */
  listAmount: number;
  /** What this learner owes in total, after any discount. */
  amountDue: number;
  discountLabel: string;
  paid: number;
  /** Set for a two-part plan: the first part and when the rest is due. */
  twoPart: { first: number; secondDueDays: number } | null;
  accounts: Pick<PaymentAccount, "label" | "bankName" | "accountName" | "accountNumber" | "instructions">[];
};

/** The PDF's standard fonts have no ₦ sign, so amounts read "NGN 200,000". */
const money = (n: number, currency: string) =>
  `${currency} ${n.toLocaleString("en-NG", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

const INK: [number, number, number] = [23, 23, 23];
const MUTED: [number, number, number] = [94, 90, 82];
const BRASS: [number, number, number] = [140, 106, 44];
const GOLD: [number, number, number] = [201, 164, 92];
const LINE: [number, number, number] = [224, 218, 206];
const PALE: [number, number, number] = [239, 228, 204];

/** Builds the invoice as an A4 PDF and downloads it. */
export async function downloadInvoice(d: InvoiceData) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210;
  const L = 18;
  const R = W - 18;
  const balance = Math.max(0, d.amountDue - d.paid);
  const discount = Math.max(0, d.listAmount - d.amountDue);
  const status = balance === 0 ? "PAID" : d.paid > 0 ? "PART PAID" : "DUE";
  const due = new Date(d.issuedOn.getTime() + 7 * 864e5);

  const text = (s: string | string[], x: number, y: number, o: { size?: number; bold?: boolean; color?: [number, number, number]; align?: "left" | "right" | "center" } = {}) => {
    pdf.setFont("helvetica", o.bold ? "bold" : "normal");
    pdf.setFontSize(o.size ?? 10);
    pdf.setTextColor(...(o.color ?? INK));
    pdf.text(s, x, y, { align: o.align ?? "left" });
  };
  const rule = (y: number, color = LINE) => {
    pdf.setDrawColor(...color);
    pdf.setLineWidth(0.3);
    pdf.line(L, y, R, y);
  };

  // Brand band and the CloudTech mark.
  pdf.setFillColor(...GOLD);
  pdf.rect(0, 0, W, 3, "F");
  const m = 12 / 682;
  const mx = L;
  const my = 14;
  const tile = (x: number, y: number, w: number, h: number, r: number) => pdf.roundedRect(mx + x * m, my + y * m, w * m, h * m, r * m, r * m, "F");
  pdf.setFillColor(...GOLD);
  tile(0, 0, 170, 170, 30);
  pdf.setFillColor(...INK);
  tile(256, 0, 170, 170, 30);
  tile(512, 0, 170, 170, 30);
  tile(0, 256, 170, 170, 30);
  tile(0, 512, 170, 170, 30);
  tile(256, 256, 426, 426, 44);
  text("CloudTech", L + 15, 20, { size: 15, bold: true });
  text("ACADEMY", L + 15.2, 24.5, { size: 6.5, bold: true, color: BRASS });

  text("INVOICE", R, 20, { size: 20, bold: true, align: "right" });
  text(`No. INV-${d.reference}`, R, 26, { size: 9.5, color: MUTED, align: "right" });

  // From and bill-to.
  let y = 40;
  rule(y - 4);
  text("FROM", L, y, { size: 7.5, bold: true, color: BRASS });
  text("BILL TO", 88, y, { size: 7.5, bold: true, color: BRASS });
  text("DETAILS", 142, y, { size: 7.5, bold: true, color: BRASS });
  y += 5.5;
  text([SITE.name, `A ${SITE.parent} company`, SITE.email, `+${SITE.whatsapp}`], L, y, { size: 9 });
  text([d.name, d.email, d.whatsapp].filter(Boolean), 88, y, { size: 9 });
  text(["Issued", "Pay by", "Status"], 142, y, { size: 9, color: MUTED });
  text([day(d.issuedOn), balance === 0 ? "—" : day(due), status], R, y, { size: 9, align: "right" });

  // Items.
  y = 75;
  pdf.setFillColor(...PALE);
  pdf.rect(L, y - 5, R - L, 8, "F");
  text("DESCRIPTION", L + 3, y, { size: 7.5, bold: true, color: BRASS });
  text("AMOUNT", R - 3, y, { size: 7.5, bold: true, color: BRASS, align: "right" });
  y += 10;
  text(d.programme, L + 3, y, { size: 10.5, bold: true });
  text(money(d.listAmount, d.currency), R - 3, y, { size: 10.5, align: "right" });
  const sub = [d.batch, d.duration ? `${d.duration}, live classes and projects with instructor feedback` : null].filter(Boolean) as string[];
  if (sub.length) {
    text(sub, L + 3, y + 5, { size: 8.5, color: MUTED });
    y += 5 * sub.length;
  }
  y += 5;
  if (discount > 0) {
    y += 3;
    rule(y - 4);
    text(d.discountLabel, L + 3, y + 1, { size: 10 });
    text(`- ${money(discount, d.currency)}`, R - 3, y + 1, { size: 10, align: "right" });
    y += 7;
  }
  rule(y - 2, INK);

  // Totals.
  y += 6;
  const total = (label: string, value: string, bold = false, color = INK) => {
    text(label, 140, y, { size: bold ? 11 : 9.5, bold, color: bold ? INK : MUTED, align: "right" });
    text(value, R - 3, y, { size: bold ? 11 : 9.5, bold, color, align: "right" });
    y += bold ? 8 : 6;
  };
  total("Total", money(d.amountDue, d.currency));
  if (d.paid > 0) total("Paid", `- ${money(d.paid, d.currency)}`);
  pdf.setFillColor(...PALE);
  pdf.rect(100, y - 5.5, R - 100, 9, "F");
  total("Balance due", money(balance, d.currency), true, balance === 0 ? [21, 128, 61] : INK);

  if (d.twoPart && balance > 0 && d.paid === 0) {
    text(
      `Payment plan: two parts. ${money(d.twoPart.first, d.currency)} now to start, and ${money(d.amountDue - d.twoPart.first, d.currency)} within ${d.twoPart.secondDueDays} days.`,
      L,
      y + 2,
      { size: 9, color: MUTED },
    );
    y += 8;
  }

  // How to pay.
  if (balance > 0) {
    y += 6;
    text("HOW TO PAY", L, y, { size: 7.5, bold: true, color: BRASS });
    y += 6;
    const accounts = d.accounts.length ? d.accounts : [{ label: "Bank transfer", bankName: null, accountName: null, accountNumber: null, instructions: `Message us on WhatsApp (+${SITE.whatsapp}) for our account details.` }];
    for (const a of accounts) {
      const lines = [
        a.bankName && ["Bank", a.bankName],
        a.accountName && ["Account name", a.accountName],
        a.accountNumber && ["Account number", a.accountNumber],
      ].filter(Boolean) as [string, string][];
      const notes = a.instructions ? (pdf.setFontSize(8.5), pdf.splitTextToSize(a.instructions, R - L - 8) as string[]) : [];
      const h = 8 + lines.length * 5.5 + notes.length * 4.2 + (notes.length ? 2 : 0);
      pdf.setDrawColor(...LINE);
      pdf.roundedRect(L, y - 4.5, R - L, h, 2, 2, "S");
      text(a.label, L + 4, y + 0.5, { size: 10, bold: true });
      let ly = y + 6.5;
      for (const [k, v] of lines) {
        text(k, L + 4, ly, { size: 9, color: MUTED });
        text(v, L + 42, ly, { size: 10, bold: k === "Account number" });
        ly += 5.5;
      }
      if (notes.length) text(notes, L + 4, ly, { size: 8.5, color: MUTED });
      y += h + 4;
    }
    text(`Use ${d.reference} as your transfer reference, then send us your receipt by WhatsApp or email.`, L, y + 1, { size: 9.5, bold: true });
    text("We confirm your payment and open your programme in your CloudTech Academy account.", L, y + 6, { size: 9, color: MUTED });
  } else {
    y += 6;
    text("Thank you. Your payment is received in full and your programme is open in your CloudTech Academy account.", L, y, { size: 9.5 });
  }

  // Footer.
  rule(282);
  text(`${SITE.name} · ${SITE.url.replace(/^https?:\/\//, "")} · ${SITE.email} · WhatsApp +${SITE.whatsapp}`, W / 2, 288, { size: 8, color: MUTED, align: "center" });

  const blob = pdf.output("blob");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `Invoice ${d.reference} - ${d.name}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

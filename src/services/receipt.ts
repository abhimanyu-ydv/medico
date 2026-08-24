import { Sale, SaleReturn, Settings } from '../domain/types';
import { fmtDateTime, fmtExpiry } from '../utils/dates';
import { money } from '../utils/format';

/**
 * Receipt rendering.
 *
 * `text` → WhatsApp / SMS (plain, no markup that breaks on a phone)
 * `html` → thermal-printer & A5 print, works with window.print() on web and
 *          any HTML-to-PDF module you add later on native.
 */

export function receiptText(sale: Sale, s: Settings): string {
  const L: string[] = [];
  L.push(`*${s.storeName}*`);
  if (s.address) L.push(s.address);
  L.push(`Ph: ${s.phone}${s.gstin ? ` | GSTIN: ${s.gstin}` : ''}`);
  L.push('');
  L.push(`*Invoice:* ${sale.invoiceNo}`);
  L.push(`*Date:* ${fmtDateTime(sale.date)}`);
  if (sale.customerName) L.push(`*Patient:* ${sale.customerName} (${sale.patientId ?? '—'})`);
  if (sale.doctorName) L.push(`*Doctor:* ${sale.doctorName}`);
  L.push('');
  L.push('-------------------------------');

  sale.lines.forEach((l, i) => {
    L.push(`${i + 1}. ${l.name}${l.strength ? ` ${l.strength}` : ''}`);
    L.push(
      `   ${l.qty} x ${money(l.rate, s.currency)}${l.discountPct ? ` (-${l.discountPct}%)` : ''} = ${money(
        l.lineTotal,
        s.currency,
      )}`,
    );
    L.push(`   Batch ${l.batchNo} · Exp ${fmtExpiry(l.expiry)}`);
  });

  L.push('-------------------------------');
  L.push(`Sub total      ${money(sale.subtotal, s.currency)}`);
  if (sale.lineDiscountTotal > 0) L.push(`Item discount  -${money(sale.lineDiscountTotal, s.currency)}`);
  if (sale.billDiscountAmount > 0) L.push(`Bill discount  -${money(sale.billDiscountAmount, s.currency)}`);
  L.push(`CGST           ${money(sale.cgst, s.currency)}`);
  L.push(`SGST           ${money(sale.sgst, s.currency)}`);
  if (sale.roundOff !== 0) L.push(`Round off      ${money(sale.roundOff, s.currency)}`);
  L.push(`*TOTAL         ${money(sale.total, s.currency)}*`);
  L.push('');
  L.push(`Paid: ${sale.payments.map((p) => `${p.method.toUpperCase()} ${money(p.amount, s.currency)}`).join(' + ') || '—'}`);
  if (sale.dueAmount > 0) L.push(`*Balance due: ${money(sale.dueAmount, s.currency)}*`);
  L.push('');
  if (s.billFooter) L.push(s.billFooter);
  L.push(`Served by ${sale.userName}`);
  return L.join('\n');
}

export function returnText(doc: SaleReturn, s: Settings): string {
  const L: string[] = [];
  L.push(`*${s.storeName}* — Return / Credit note`);
  L.push(`${doc.returnNo} against invoice ${doc.invoiceNo}`);
  L.push(fmtDateTime(doc.date));
  L.push('-------------------------------');
  doc.lines.forEach((l, i) => {
    L.push(`${i + 1}. ${l.name} — ${l.qty} unit(s) — ${money(l.refundAmount, s.currency)}`);
  });
  L.push('-------------------------------');
  L.push(`*Refund: ${money(doc.refundTotal, s.currency)}* via ${doc.refundMethod ?? doc.kind}`);
  if (doc.balancePayable > 0) L.push(`Balance payable on exchange: ${money(doc.balancePayable, s.currency)}`);
  L.push(`Reason: ${doc.reason}`);
  return L.join('\n');
}

const esc = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/** Print-ready invoice. `width: 'thermal'` renders an 80 mm roll layout. */
export function receiptHtml(sale: Sale, s: Settings, width: 'thermal' | 'a5' = 'a5'): string {
  const thermal = width === 'thermal';
  const rows = sale.lines
    .map(
      (l, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>
          <strong>${esc(l.name)}</strong>${l.strength ? ` <span class="dim">${esc(l.strength)}</span>` : ''}
          <div class="dim">Batch ${esc(l.batchNo)} · Exp ${esc(fmtExpiry(l.expiry))}${
            l.hsn ? ` · HSN ${esc(l.hsn)}` : ''
          }</div>
        </td>
        <td class="r">${l.qty}</td>
        <td class="r">${esc(money(l.mrp, s.currency))}</td>
        <td class="r">${l.discountPct ? `${l.discountPct}%` : '—'}</td>
        <td class="r">${l.gstRate}%</td>
        <td class="r"><strong>${esc(money(l.lineTotal, s.currency))}</strong></td>
      </tr>`,
    )
    .join('');

  const taxRows = Object.entries(
    sale.lines.reduce<Record<string, { taxable: number; tax: number }>>((acc, l) => {
      const k = String(l.gstRate);
      acc[k] = acc[k] ?? { taxable: 0, tax: 0 };
      acc[k].taxable += l.taxableValue;
      acc[k].tax += l.taxAmount;
      return acc;
    }, {}),
  )
    .map(
      ([rate, v]) => `<tr>
        <td>${rate}%</td><td class="r">${esc(money(v.taxable, s.currency))}</td>
        <td class="r">${esc(money(v.tax / 2, s.currency))}</td>
        <td class="r">${esc(money(v.tax / 2, s.currency))}</td>
        <td class="r">${esc(money(v.tax, s.currency))}</td>
      </tr>`,
    )
    .join('');

  return `<!doctype html><html><head><meta charset="utf-8" />
<title>${esc(sale.invoiceNo)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", Roboto, sans-serif; color: #111; margin: 0;
         padding: ${thermal ? '6px' : '24px'}; ${thermal ? 'width:80mm;font-size:11px;' : 'font-size:13px;'} }
  h1 { font-size: ${thermal ? '15px' : '20px'}; margin: 0 0 2px; }
  .dim { color: #666; font-size: ${thermal ? '9px' : '11px'}; }
  .head { text-align: center; border-bottom: 1px dashed #999; padding-bottom: 8px; margin-bottom: 8px; }
  .meta { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 8px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: ${thermal ? '9px' : '11px'}; text-transform: uppercase; color: #555;
       border-bottom: 1px solid #333; padding: 4px 3px; }
  td { padding: 5px 3px; border-bottom: 1px solid #eee; vertical-align: top; }
  .r { text-align: right; }
  .totals { margin-left: auto; width: ${thermal ? '100%' : '300px'}; margin-top: 10px; }
  .totals td { border: none; padding: 2px 3px; }
  .grand td { border-top: 1px solid #333; font-size: ${thermal ? '13px' : '16px'}; font-weight: 700; padding-top: 6px; }
  .foot { margin-top: 14px; border-top: 1px dashed #999; padding-top: 8px; text-align: center; }
  @media print { body { padding: 0; } .noprint { display: none; } }
</style></head><body>
  <div class="head">
    <h1>${esc(s.storeName)}</h1>
    <div class="dim">${esc(s.address)}</div>
    <div class="dim">Ph ${esc(s.phone)}${s.gstin ? ` · GSTIN ${esc(s.gstin)}` : ''}${
      s.drugLicenseNo ? ` · DL ${esc(s.drugLicenseNo)}` : ''
    }</div>
  </div>

  <div class="meta">
    <div>
      <div><strong>Invoice</strong> ${esc(sale.invoiceNo)}</div>
      <div class="dim">${esc(fmtDateTime(sale.date))} · by ${esc(sale.userName)}</div>
    </div>
    <div>
      <div><strong>${esc(sale.customerName ?? 'Walk-in customer')}</strong></div>
      <div class="dim">${esc(sale.patientId ?? '')} ${sale.customerPhone ? `· ${esc(sale.customerPhone)}` : ''}</div>
      ${sale.doctorName ? `<div class="dim">Dr. ${esc(sale.doctorName)}</div>` : ''}
    </div>
  </div>

  <table>
    <thead><tr><th>#</th><th>Item</th><th class="r">Qty</th><th class="r">MRP</th><th class="r">Disc</th><th class="r">GST</th><th class="r">Amount</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>

  <table class="totals">
    <tr><td>Sub total</td><td class="r">${esc(money(sale.subtotal, s.currency))}</td></tr>
    ${sale.lineDiscountTotal ? `<tr><td>Item discount</td><td class="r">-${esc(money(sale.lineDiscountTotal, s.currency))}</td></tr>` : ''}
    ${sale.billDiscountAmount ? `<tr><td>Bill discount</td><td class="r">-${esc(money(sale.billDiscountAmount, s.currency))}</td></tr>` : ''}
    <tr><td>Taxable value</td><td class="r">${esc(money(sale.taxableTotal, s.currency))}</td></tr>
    <tr><td>CGST</td><td class="r">${esc(money(sale.cgst, s.currency))}</td></tr>
    <tr><td>SGST</td><td class="r">${esc(money(sale.sgst, s.currency))}</td></tr>
    ${sale.roundOff ? `<tr><td>Round off</td><td class="r">${esc(money(sale.roundOff, s.currency))}</td></tr>` : ''}
    <tr class="grand"><td>Total</td><td class="r">${esc(money(sale.total, s.currency))}</td></tr>
    <tr><td class="dim">Paid (${esc(sale.payments.map((p) => p.method).join(', ') || '—')})</td><td class="r">${esc(
      money(sale.paidTotal, s.currency),
    )}</td></tr>
    ${sale.dueAmount ? `<tr><td>Balance due</td><td class="r">${esc(money(sale.dueAmount, s.currency))}</td></tr>` : ''}
  </table>

  ${
    taxRows
      ? `<div style="margin-top:14px"><div class="dim">GST summary</div>
         <table><thead><tr><th>Rate</th><th class="r">Taxable</th><th class="r">CGST</th><th class="r">SGST</th><th class="r">Total tax</th></tr></thead>
         <tbody>${taxRows}</tbody></table></div>`
      : ''
  }

  <div class="foot">
    <div>${esc(s.billFooter)}</div>
    ${s.pharmacistName ? `<div class="dim">Pharmacist: ${esc(s.pharmacistName)} ${esc(s.pharmacistRegNo ?? '')}</div>` : ''}
    <div class="dim">This is a computer generated invoice.</div>
  </div>
</body></html>`;
}

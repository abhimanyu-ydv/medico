import { Linking, Platform, Share } from 'react-native';
import { normalisePhone } from './patients';

/**
 * Sending the bill out of the app.
 *
 * WhatsApp: uses the universal wa.me deep link, which opens the installed app
 * on Android/iOS and WhatsApp Web in a browser — no API key, no Business API
 * onboarding, works from day one. (Swap in the Cloud API later by replacing
 * `sendWhatsApp` only.)
 */

export const DEFAULT_COUNTRY_CODE = '91';

export function waLink(phone: string, message: string, countryCode = DEFAULT_COUNTRY_CODE): string {
  const digits = normalisePhone(phone);
  const full = digits.length === 10 ? `${countryCode}${digits}` : phone.replace(/[^0-9]/g, '');
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
}

export async function sendWhatsApp(phone: string, message: string): Promise<{ ok: boolean; message?: string }> {
  const digits = normalisePhone(phone);
  if (digits.length !== 10) return { ok: false, message: 'Patient needs a valid 10-digit mobile number' };
  const url = waLink(phone, message);
  try {
    if (Platform.OS === 'web') {
      window.open(url, '_blank');
      return { ok: true };
    }
    const can = await Linking.canOpenURL(url);
    if (!can) return { ok: false, message: 'WhatsApp is not installed on this device' };
    await Linking.openURL(url);
    return { ok: true };
  } catch {
    return { ok: false, message: 'Could not open WhatsApp' };
  }
}

export async function sendSms(phone: string, message: string): Promise<{ ok: boolean; message?: string }> {
  const digits = normalisePhone(phone);
  if (digits.length !== 10) return { ok: false, message: 'Enter a valid 10-digit mobile number' };
  const sep = Platform.OS === 'ios' ? '&' : '?';
  try {
    await Linking.openURL(`sms:${digits}${sep}body=${encodeURIComponent(message)}`);
    return { ok: true };
  } catch {
    return { ok: false, message: 'Could not open the messaging app' };
  }
}

export async function callNumber(phone: string): Promise<void> {
  const digits = normalisePhone(phone);
  if (digits.length !== 10) return;
  await Linking.openURL(`tel:${digits}`).catch(() => {});
}

export async function shareText(title: string, message: string): Promise<void> {
  if (Platform.OS === 'web') {
    const nav = navigator as Navigator & { share?: (d: { title: string; text: string }) => Promise<void> };
    if (nav.share) {
      await nav.share({ title, text: message }).catch(() => {});
      return;
    }
    await navigator.clipboard?.writeText(message).catch(() => {});
    return;
  }
  await Share.share({ title, message }).catch(() => {});
}

/**
 * Print an HTML document. On web this opens a print window directly; on
 * native it falls back to the share sheet (add `expo-print` for true printing:
 * `Print.printAsync({ html })`).
 */
export async function printHtml(html: string, fallbackText?: string): Promise<{ ok: boolean; message?: string }> {
  if (Platform.OS === 'web') {
    const win = window.open('', '_blank', 'width=420,height=680');
    if (!win) return { ok: false, message: 'Allow pop-ups to print the bill' };
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 350);
    return { ok: true };
  }
  await shareText('Invoice', fallbackText ?? html);
  return { ok: true, message: 'Install expo-print for direct printing on mobile' };
}

/** Download any text payload (JSON backup, CSV export) — web only. */
export function downloadFile(filename: string, content: string, mime = 'application/json'): boolean {
  if (Platform.OS !== 'web') return false;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const cell = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map((r) => headers.map((h) => cell(r[h])).join(','))].join('\n');
}

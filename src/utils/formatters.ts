const MONTHS_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des',
];

const MONTHS_FULL_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function formatRupiah(amount: number, options?: { compact?: boolean; withSign?: boolean }): string {
  const abs = Math.abs(Math.round(amount));
  let formatted = '';

  if (options?.compact && abs >= 1_000_000_000) {
    formatted = `${(abs / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;
  } else if (options?.compact && abs >= 1_000_000) {
    formatted = `${(abs / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  } else {
    formatted = abs.toLocaleString('id-ID');
  }

  const prefix = amount < 0 ? '-Rp ' : options?.withSign && amount > 0 ? '+Rp ' : 'Rp ';
  return `${prefix}${formatted}`;
}

export function formatThousandsInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('id-ID');
}

export function parseRupiahInput(formatted: string): number {
  const digits = formatted.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

export function toLocalDateKey(isoOrDate: string | Date): string {
  if (typeof isoOrDate === 'string') {
    const match = isoOrDate.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function toLocalDateTimeInput(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

export function getMonthKey(isoOrDate: string | Date): string {
  if (typeof isoOrDate === 'string') {
    const match = isoOrDate.match(/^(\d{4}-\d{2})/);
    if (match) return match[1];
  }
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const date = new Date(Number(yStr), Number(mStr) - 1 + deltaMonths, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function getLast6MonthKeys(endMonthKey: string): string[] {
  const result: string[] = [];
  for (let i = 5; i >= 0; i--) {
    result.push(shiftMonthKey(endMonthKey, -i));
  }
  return result;
}

export function formatDateIndo(dateStr: string): string {
  const key = toLocalDateKey(dateStr);
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return `${String(d).padStart(2, '0')} ${MONTHS_SHORT_ID[m - 1]} ${y}`;
}

export function formatTimeIndo(dateStr: string): string {
  const match = dateStr.match(/T(\d{2}):(\d{2})/);
  if (match) return `${match[1]}:${match[2]}`;
  return '00:00';
}

export function formatDateGroupLabel(dateKey: string, referenceDate: Date = new Date()): string {
  const todayKey = toLocalDateKey(referenceDate);
  const yesterday = new Date(referenceDate);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);

  if (dateKey === todayKey) return 'Hari Ini';
  if (dateKey === yesterdayKey) return 'Kemarin';
  return formatDateIndo(dateKey);
}

export function formatMonthYearIndo(monthKey: string, short = false): string {
  const [yStr, mStr] = monthKey.split('-');
  const mIdx = Number(mStr) - 1;
  const monthName = short ? MONTHS_SHORT_ID[mIdx] : MONTHS_FULL_ID[mIdx];
  return `${monthName ?? mStr} ${yStr}`;
}

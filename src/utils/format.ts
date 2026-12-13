const MONTHS_SHORT = [
  'янв', 'фев', 'мар', 'апр', 'мая', 'июн',
  'июл', 'авг', 'сен', 'окт', 'ноя', 'дек',
];

const MONTHS_GENITIVE = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

const WEEKDAYS_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

const pad = (n: number) => String(n).padStart(2, '0');

export function toYmd(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function getTodayYmd(): string {
  return toYmd(new Date());
}

export function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

export interface DayOption {
  ymd: string;
  weekday: string;
  dayNumber: string;
  monthShort: string;
  isToday: boolean;
  labelFull: string;
}

export function buildDaysRange(startOffsetDays: number, count: number): DayOption[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = toYmd(today);

  const result: DayOption[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + startOffsetDays + i);
    const ymd = toYmd(d);
    const isToday = ymd === todayStr;
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const isTomorrow = ymd === toYmd(tomorrow);

    const weekday = WEEKDAYS_SHORT[d.getDay()];
    const dayNum = d.getDate();
    const monthGen = MONTHS_GENITIVE[d.getMonth()];
    const prefix = isToday ? 'Сегодня, ' : isTomorrow ? 'Завтра, ' : `${weekday}, `;

    result.push({
      ymd,
      weekday: isToday ? 'Сегодня' : isTomorrow ? 'Завтра' : weekday,
      dayNumber: String(dayNum),
      monthShort: MONTHS_SHORT[d.getMonth()],
      isToday,
      labelFull: `${prefix}${dayNum} ${monthGen}`,
    });
  }
  return result;
}

export function formatDateRu(isoOrYmd: string): string {
  if (!isoOrYmd) return '—';
  let ymd = isoOrYmd.slice(0, 10);
  // Время в UTC (…Z или со смещением) переводим в местную дату
  if (isoOrYmd.includes('T') && /(Z|[+-]\d{2}:?\d{2})$/.test(isoOrYmd)) {
    const d = new Date(isoOrYmd);
    if (!isNaN(d.getTime())) ymd = toYmd(d);
  }
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoOrYmd;
  const [year, month, day] = parts;
  const currentYear = new Date().getFullYear();
  const base = `${day} ${MONTHS_GENITIVE[(month - 1) % 12] ?? ''}`;
  return year !== currentYear ? `${base} ${year}` : base;
}

export function formatBirthDateRu(ymd: string): string {
  if (!ymd) return 'Не указана';
  const parts = ymd.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return ymd;
  const [year, month, day] = parts;
  return `${pad(day)}.${pad(month)}.${year}`;
}

export function formatTimeFromIso(startsAt: string): string {
  if (!startsAt) return '—';
  const timePart = startsAt.includes('T') ? startsAt.split('T')[1] : '';
  if (timePart && timePart.length >= 5) {
    return timePart.slice(0, 5);
  }
  const d = new Date(startsAt);
  if (isNaN(d.getTime())) return '—';
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatDateTimeRu(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (!isNaN(d.getTime()) && iso.includes('T')) {
    const ymd = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    return `${formatDateRu(ymd)}, ${time}`;
  }
  return formatDateRu(iso);
}

export function formatPriceKzt(price: number): string {
  if (!price || price <= 0) return 'Бесплатно';
  return `${price.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₸`;
}

export function getErrorMessage(err: unknown, fallback = 'Не удалось загрузить данные'): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'string' && err.trim()) return err;
  return fallback;
}

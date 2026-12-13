import { clearCache, getMode, isDemo, request, setMode } from './http';
import { drop, load, save } from './local';
import * as demo from './demo';
import { TEMPLATES } from './templates';
import type {
  Appointment, Clinic, DataMode, Doctor, NewAppointment, NewProtocol, Patient, Protocol, Role, Service, Session, Template,
} from './types';

/* ---------- Утилиты ---------- */

// Пароля в API нет: на тестовом стенде вход проверяется этим паролем локально
const TEST_PASSWORD = '1234';
const DEMO_LOGINS: Record<Role, Record<string, string>> = {
  patient: { '+77010000001': 'p1', '+77010000003': 'p2', '+77010000004': 'p3', '+77010000005': 'p4' },
  doctor: { '+77010000002': 'd1' },
};

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const digits = (s: string) => s.replace(/\D/g, '');
const byTime = (a: Appointment, b: Appointment) => a.startsAt.localeCompare(b.startsAt);
const toArray = (d: any): any[] => (Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : Array.isArray(d?.Items) ? d.Items : []);

/** Дата из API: unix-время, YYYY-MM-DD или DD.MM.YYYY */
function normDate(v: any): string {
  if (v === null || v === undefined || v === '') return '';
  const n = Number(v);
  if (!Number.isNaN(n) && n > 1e9) return ymd(new Date(n > 1e12 ? n : n * 1000));
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (m) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  return '';
}

/** Время из API: H:mm, HH:mm:ss, unix-время или минуты/секунды от начала суток */
function normTime(v: any): string {
  if (v === null || v === undefined || v === '') return '00:00';
  const s = String(v).trim();
  const m = s.match(/(\d{1,2}):(\d{2})/);
  if (m) return `${pad(+m[1])}:${m[2]}`;
  const n = Number(s);
  if (Number.isNaN(n)) return '00:00';
  if (n > 1e9) {
    const d = new Date(n > 1e12 ? n : n * 1000);
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  const min = n >= 1440 ? Math.floor(n / 60) : n;
  return `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;
}

function stripHtml(v: any): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    return Object.entries(v).map(([k, x]) => `${k}: ${stripHtml(x)}`).join('\n');
  }
  return String(v)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Приём, время которого прошло, считается завершённым */
function withStatus(a: Appointment): Appointment {
  if (a.status === 'planned' && new Date(a.startsAt).getTime() + 30 * 60_000 < Date.now()) {
    return { ...a, status: 'done' };
  }
  return a;
}

/* ---------- Демо-хранилище ---------- */

type DemoState = { day: string; appointments: Appointment[]; protocols: Protocol[] };
const DEMO_KEY = 'demo-v2';

// Демо-данные пересоздаются каждый новый день, чтобы «сегодня» всегда было заполнено
async function demoState(): Promise<DemoState> {
  const today = ymd(new Date());
  const st = await load<DemoState | null>(DEMO_KEY, null);
  if (st && st.day === today && Array.isArray(st.appointments)) return st;
  const fresh: DemoState = { day: today, ...demo.seed() };
  await save(DEMO_KEY, fresh);
  return fresh;
}
async function saveDemo(patch: Partial<DemoState>) {
  await save(DEMO_KEY, { ...(await demoState()), ...patch });
}
export async function resetDemo(): Promise<void> {
  await Promise.all([drop(DEMO_KEY), drop('demo:seen'), drop('demo:confirmed'), drop('demo:treatment')]);
}

/* ---------- Справочники живого API (кэшируются в http.ts) ---------- */

async function serviceNames(clinicId: string): Promise<Map<string, string>> {
  const rows = toArray(await request('GET', '/services', { branch_id: clinicId, limit: 100 }).catch(() => []));
  return new Map(rows.map((s) => [String(s.id), String(s.onlinename || s.name)]));
}
async function staffNames(clinicId?: string): Promise<Map<string, string>> {
  const rows = toArray(await request('GET', '/users', { branch_id: clinicId, limit: 100 }).catch(() => []));
  return new Map(rows.map((u) => [String(u.id), String(u.fullname || u.username)]));
}
const localKey = (name: string) => `${getMode()}:${name}`;

/* ---------- Клиники, услуги, врачи, слоты ---------- */

export async function getClinics(session?: Session): Promise<Clinic[]> {
  const all: Clinic[] = isDemo()
    ? demo.clinics
    : toArray(await request('GET', '/branches', { limit: 50 })).map((b) => ({
        id: String(b.id),
        name: String(b.name || b.short_name || `Филиал ${b.id}`),
        address: String(b.address ?? ''),
      }));
  return session?.clinicIds.length ? all.filter((c) => session.clinicIds.includes(c.id)) : all;
}

export async function getServices(clinicId: string): Promise<Service[]> {
  if (isDemo()) return (demo.services[clinicId] ?? []).map(({ doctorIds, ...s }) => s);
  const data = await request<any>('GET', '/bookingservices', { branch_id: clinicId });
  return toArray(data?.services ?? data).map((s) => ({
    id: String(s.id),
    name: String(s.name),
    price: Number(s.cost ?? s.minCost) || 0,
    durationMin: Number(s.duration) || 30,
  }));
}

export async function getDoctors(clinicId: string, serviceId?: string): Promise<Doctor[]> {
  if (isDemo()) return demo.doctors(clinicId, serviceId);
  const data = await request('GET', '/bookingstaff', { branch_id: clinicId, service_ids: serviceId });
  return toArray(data).map((d) => ({ id: String(d.id), name: String(d.fullname), specialty: String(d.position ?? '') }));
}

export async function getSlots(clinicId: string, doctorId: string, date: string, serviceId?: string): Promise<string[]> {
  if (isDemo()) {
    const { appointments } = await demoState();
    const busy = new Set(
      appointments
        .filter((a) => a.clinicId === clinicId && a.doctorId === doctorId && a.status !== 'cancelled' && a.startsAt.startsWith(date))
        .map((a) => a.startsAt.slice(11, 16)),
    );
    const now = new Date();
    const nowTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    return demo.DEMO_SLOTS.filter((t) => !busy.has(t) && (date !== ymd(now) || t > nowTime));
  }
  if (!serviceId) throw new Error('Сначала выберите услугу');
  const data = await request<any>('GET', '/bookingavailability', {
    branch_id: clinicId, staff_id: doctorId, service_ids: serviceId, datetime: date,
  });
  if (data?.date && normDate(data.date) !== date) return []; // сервер вернул ближайший другой день
  return toArray(data?.slots).map((s) => normTime(s.from_time ?? s.from));
}

/* ---------- Пациенты и записи ---------- */

const mapPatient = (p: any): Patient => ({
  id: String(p.id), fullName: String(p.fio ?? ''), iin: String(p.iin ?? ''), phone: String(p.phone ?? ''), birthDate: normDate(p.dob),
});

export async function getPatient(patientId: string): Promise<Patient> {
  if (isDemo()) {
    const p = demo.patients[patientId];
    if (!p) throw new Error('Пациент не найден');
    return p;
  }
  const p = toArray(await request('GET', '/patients', { id: patientId }))[0];
  if (!p) throw new Error('Пациент не найден');
  return mapPatient(p);
}

/** Карточка пациента в выбранной клинике */
export const patientIdFor = (session: Session, clinicId?: string) =>
  (clinicId && session.patientIds?.[clinicId]) || session.userId;

async function journal(query: Record<string, string>, clinicId: string, fallbackDate = ''): Promise<Appointment[]> {
  const rows = toArray(await request('GET', '/journal', { ...query, branch_id: clinicId }));
  if (!rows.length) return [];
  // Справочники грузим один раз на весь список, пациентов без повторов
  const services = await serviceNames(clinicId);
  const staff = await staffNames(clinicId);
  const names = new Map<string, string>();
  for (const pid of new Set(rows.map((r) => String(r.patient_id)))) {
    names.set(pid, (await getPatient(pid).catch(() => undefined))?.fullName || `Пациент №${pid}`);
  }
  const complaints = await load<Record<string, string>>(localKey('complaints'), {});
  const confirmed = await load<Record<string, true>>(localKey('confirmed'), {});
  return rows.map((r) => {
    const date = normDate(r.day) || normDate(r.dateadd) || fallbackDate;
    const serviceId = String(r.details?.[0]?.service_id ?? '');
    const id = String(r.id);
    return withStatus({
      id,
      clinicId,
      doctorId: String(r.master_id),
      doctorName: staff.get(String(r.master_id)) ?? 'Врач',
      patientId: String(r.patient_id),
      patientName: names.get(String(r.patient_id)) ?? 'Пациент',
      serviceName: services.get(serviceId) ?? 'Приём',
      startsAt: `${date}T${normTime(r.timefrom)}:00`,
      status: Number(r.status) === 0 ? 'cancelled' : 'planned',
      complaints: complaints[id],
      confirmed: Boolean(confirmed[id]),
    });
  });
}

export async function getPatientAppointments(patientId: string, clinicId: string): Promise<Appointment[]> {
  let list: Appointment[];
  if (isDemo()) {
    const confirmed = await load<Record<string, true>>(localKey('confirmed'), {});
    list = (await demoState()).appointments
      .filter((a) => a.patientId === patientId && a.clinicId === clinicId)
      .map((a) => withStatus({ ...a, confirmed: Boolean(confirmed[a.id]) }));
  } else {
    list = await journal({ patient_id: patientId }, clinicId);
  }
  return list.sort(byTime);
}

export async function getDoctorSchedule(doctorId: string, clinicId: string, date: string): Promise<Appointment[]> {
  let list: Appointment[];
  if (isDemo()) {
    const confirmed = await load<Record<string, true>>(localKey('confirmed'), {});
    list = (await demoState()).appointments
      .filter((a) => a.doctorId === doctorId && a.clinicId === clinicId && a.startsAt.startsWith(date))
      .map((a) => withStatus({ ...a, confirmed: Boolean(confirmed[a.id]) }));
  } else {
    list = (await journal({ master_id: doctorId, day: date }, clinicId, date)).filter((a) => a.startsAt.startsWith(date));
  }
  const result = list.filter((a) => a.status !== 'cancelled').sort(byTime);
  await remember(...result);
  return result;
}

let creating = false; // защита от двойного нажатия и повторной записи
export async function createAppointment(input: NewAppointment): Promise<Appointment> {
  if (creating) throw new Error('Запись уже создаётся');
  creating = true;
  try {
    const service = (await getServices(input.clinicId)).find((s) => s.id === input.serviceId);
    const doctor = (await getDoctors(input.clinicId, input.serviceId)).find((d) => d.id === input.doctorId);
    const patient = await getPatient(input.patientId);
    const complaints = input.complaints?.trim() || undefined;
    let id = `local-${Date.now()}`;
    if (!isDemo()) {
      const country =
        toArray(await request('GET', '/countries', { code: 'KZ' }).catch(() => []))[0] ??
        toArray(await request('GET', '/countries', { name: 'Казахстан' }).catch(() => []))[0];
      const source = toArray(await request('GET', '/patientsources', { limit: 10 }).catch(() => []))[0];
      const data = await request<any>('POST', '/appointments', {}, {
        branch_id: Number(input.clinicId),
        master_id: Number(input.doctorId),
        service_ids: input.serviceId,
        day: input.date,
        time_from: input.time,
        cl_id: Number(input.patientId),
        country_id: country?.id,
        source: source?.id,
      });
      id = String(data?.id ?? id);
      if (complaints) {
        const all = await load<Record<string, string>>(localKey('complaints'), {});
        await save(localKey('complaints'), { ...all, [id]: complaints });
      }
    }
    const created: Appointment = {
      id, clinicId: input.clinicId, doctorId: input.doctorId, doctorName: doctor?.name ?? 'Врач',
      patientId: patient.id, patientName: patient.fullName, serviceName: service?.name ?? 'Приём',
      startsAt: `${input.date}T${input.time}:00`, status: 'planned', complaints,
    };
    if (isDemo()) await saveDemo({ appointments: [...(await demoState()).appointments, created] });
    await remember(created);
    return created;
  } finally {
    creating = false;
  }
}

export async function cancelAppointment(id: string, clinicId?: string): Promise<void> {
  if (!isDemo()) {
    await request('DELETE', `/appointments/${id}`, { branch_id: clinicId, comment: 'Отменено пациентом в мобильном приложении' });
    return;
  }
  const { appointments } = await demoState();
  await saveDemo({ appointments: appointments.map((a) => (a.id === id ? { ...a, status: 'cancelled' as const } : a)) });
}

export async function confirmAppointment(id: string): Promise<void> {
  const all = await load<Record<string, true>>(localKey('confirmed'), {});
  await save(localKey('confirmed'), { ...all, [id]: true });
}

// Приёмы, которые видело это устройство: нужны, чтобы привязать протокол к приёму
async function remember(...items: Appointment[]) {
  if (!items.length) return;
  const seen = await load<Record<string, Appointment>>(localKey('seen'), {});
  items.forEach((a) => (seen[a.id] = a));
  await save(localKey('seen'), seen);
}

/* ---------- Протоколы ---------- */

export async function getTemplates(_clinicId: string): Promise<Template[]> {
  return TEMPLATES;
}

async function localProtocols(): Promise<Protocol[]> {
  return isDemo() ? (await demoState()).protocols : load<Protocol[]>(localKey('protocols'), []);
}
async function saveLocalProtocols(list: Protocol[]) {
  if (isDemo()) await saveDemo({ protocols: list });
  else await save(localKey('protocols'), list);
}

export async function saveProtocol(input: NewProtocol): Promise<Protocol> {
  const template = TEMPLATES.find((t) => t.id === input.templateId);
  if (!template) throw new Error('Шаблон не найден');
  const missing = template.fields.filter((f) => f.required && !input.values[f.key]?.trim());
  if (missing.length) throw new Error(`Заполните: ${missing.map((f) => f.label).join(', ')}`);
  const seen = await load<Record<string, Appointment>>(localKey('seen'), {});
  const appt =
    seen[input.appointmentId] ??
    (isDemo() ? (await demoState()).appointments.find((a) => a.id === input.appointmentId) : undefined);
  if (!appt) throw new Error('Приём не найден, обновите расписание');
  // Один протокол на приём: при смене шаблона старый заменяется
  const protocol: Protocol = {
    id: `p-${appt.id}`, appointmentId: appt.id, patientId: appt.patientId, clinicId: appt.clinicId,
    title: template.title, doctorName: appt.doctorName, createdAt: new Date().toISOString(),
    values: template.fields
      .map((f) => ({ label: f.label, value: input.values[f.key]?.trim() ?? '' }))
      .filter((v) => v.value),
  };
  const all = await localProtocols();
  await saveLocalProtocols([...all.filter((p) => p.appointmentId !== appt.id), protocol]);
  return protocol;
}

export async function getPatientProtocols(patientId: string, clinicId: string): Promise<Protocol[]> {
  const local = (await localProtocols()).filter((p) => p.patientId === patientId && p.clinicId === clinicId);
  let remote: Protocol[] = [];
  if (!isDemo()) {
    // По указанию организатора берём только осмотры со status = 1
    const rows = toArray(await request('GET', '/patient-seeing', { patient_id: patientId, branch_id: clinicId, status: 1 }));
    const staff = rows.length ? await staffNames(clinicId) : new Map<string, string>();
    remote = rows.map((r) => {
      const created = Number(r.create_date) > 1e9 ? new Date(Number(r.create_date) * 1000).toISOString() : `${normDate(r.create_date)}T00:00:00`;
      return {
        id: `mis-${r.id}`,
        appointmentId: '',
        patientId,
        clinicId,
        title: 'Осмотр (МИС MyDoc)',
        doctorName: staff.get(String(r.user_id)) ?? '',
        createdAt: created,
        values: toArray(r.details)
          .map((d) => ({ label: String(d.group_name || 'Раздел'), value: stripHtml(d.data) }))
          .filter((v) => v.value),
      };
    });
  }
  return [...local, ...remote].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* ---------- План лечения (чеклист на сегодня) ---------- */

const treatmentKey = (protocolId: string) => `${ymd(new Date())}:${protocolId}`;

export async function getTreatmentDone(protocolId: string): Promise<string[]> {
  const all = await load<Record<string, string[]>>(localKey('treatment'), {});
  return all[treatmentKey(protocolId)] ?? [];
}

export async function toggleTreatmentDone(protocolId: string, itemKey: string): Promise<string[]> {
  const all = await load<Record<string, string[]>>(localKey('treatment'), {});
  const k = treatmentKey(protocolId);
  const current = all[k] ?? [];
  const next = current.includes(itemKey) ? current.filter((x) => x !== itemKey) : [...current, itemKey];
  await save(localKey('treatment'), { ...all, [k]: next });
  return next;
}

/* ---------- Вход и сессия ---------- */

async function findLive(path: '/patients' | '/users', field: string, phone: string): Promise<any[]> {
  const d = digits(phone).replace(/^8(?=\d{10}$)/, '7');
  if (d.length < 10) return [];
  for (const v of [d, `+${d}`, `8${d.slice(1)}`]) {
    const rows = toArray(await request('GET', path, { [field]: v, limit: 50 }));
    if (rows.length) return rows;
  }
  return [];
}

export async function login(role: Role, phone: string, password: string, mode: DataMode): Promise<Session> {
  setMode(mode);
  const clean = `+${digits(phone).replace(/^8(?=\d{10}$)/, '7')}`;
  if (password !== TEST_PASSWORD) throw new Error('Неверный телефон или пароль');
  let session: Session;
  if (isDemo()) {
    const id = DEMO_LOGINS[role][clean];
    if (!id) throw new Error('Неверный телефон или пароль');
    session =
      role === 'patient'
        ? { role, mode: 'demo', userId: id, name: demo.patients[id].fullName, clinicIds: ['1', '2'] }
        : { role, mode: 'demo', userId: id, name: demo.doctorName(id), clinicIds: ['1', '2'] };
  } else if (role === 'patient') {
    // В каждой клинике у пациента своя карточка; ищем все по номеру телефона
    const rows = await findLive('/patients', 'phone', clean);
    if (!rows.length) throw new Error('Пациент с таким номером не найден в MyDoc');
    const patientIds: Record<string, string> = {};
    rows.forEach((p) => {
      const b = String(p.branch_id);
      if (!patientIds[b]) patientIds[b] = String(p.id);
    });
    session = { role, mode: 'live', userId: String(rows[0].id), name: String(rows[0].fio), clinicIds: Object.keys(patientIds), patientIds };
  } else {
    const u = (await findLive('/users', 'username', clean))[0];
    if (!u) throw new Error('Врач с таким номером не найден в MyDoc');
    // Права на филиалы: по графику работы, иначе по списку сотрудников филиала
    const work = toArray(await request('GET', '/worktime', { user_id: u.id, limit: 100 }).catch(() => []));
    let clinicIds = [...new Set(work.map((w) => String(w.branch_id)))];
    if (!clinicIds.length) {
      for (const c of (await getClinics()).slice(0, 6)) {
        const staff = toArray(await request('GET', '/users', { branch_id: c.id, id: u.id }).catch(() => []));
        if (staff.length) clinicIds.push(c.id);
      }
    }
    if (!clinicIds.length) throw new Error('У врача нет доступных филиалов');
    session = { role, mode: 'live', userId: String(u.id), name: String(u.fullname || u.username), clinicIds };
  }
  await save('session', session);
  return session;
}

export async function restoreSession(): Promise<Session | null> {
  const s = await load<Session | null>('session', null);
  if (!s || !s.mode) {
    if (s) await drop('session'); // сессия старой версии приложения
    return null;
  }
  setMode(s.mode);
  return s;
}

export async function logout() {
  await drop('session');
  clearCache();
}

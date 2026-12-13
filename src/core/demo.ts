// Демо-режим: работает без токена, все данные вымышленные
import type { Appointment, Clinic, Doctor, Patient, Protocol, Service } from './types';

export const clinics: Clinic[] = [
  { id: '1', name: 'Тестовый медцентр «Север»', address: 'Петропавловск, ул. Демонстрационная, 1' },
  { id: '2', name: 'Тестовый медцентр «Центр»', address: 'Петропавловск, пр. Тестовый, 25' },
];

const doctorsById: Record<string, Doctor> = {
  d1: { id: 'd1', name: 'Касымов Ерлан Маратович', specialty: 'Терапевт' },
  d2: { id: 'd2', name: 'Сейткали Дана Нурлановна', specialty: 'Кардиолог' },
  d3: { id: 'd3', name: 'Иванова Анна Сергеевна', specialty: 'Врач УЗИ-диагностики' },
};
export const doctorName = (id: string) => doctorsById[id]?.name ?? 'Врач';

type DemoService = Service & { doctorIds: string[] };
export const services: Record<string, DemoService[]> = {
  '1': [
    { id: '11', name: 'Приём терапевта', price: 6000, durationMin: 30, doctorIds: ['d1'] },
    { id: '12', name: 'УЗИ органов брюшной полости', price: 8000, durationMin: 30, doctorIds: ['d3'] },
    { id: '13', name: 'УЗИ щитовидной железы', price: 7000, durationMin: 20, doctorIds: ['d3'] },
  ],
  '2': [
    { id: '21', name: 'Приём терапевта', price: 7000, durationMin: 30, doctorIds: ['d1'] },
    { id: '22', name: 'Консультация кардиолога', price: 9000, durationMin: 30, doctorIds: ['d2'] },
    { id: '23', name: 'ЭКГ с расшифровкой', price: 5000, durationMin: 20, doctorIds: ['d2'] },
  ],
};

export function doctors(clinicId: string, serviceId?: string): Doctor[] {
  const list = services[clinicId] ?? [];
  const ids = new Set(list.filter((s) => !serviceId || s.id === serviceId).flatMap((s) => s.doctorIds));
  return [...ids].map((id) => doctorsById[id]);
}

export const patients: Record<string, Patient> = {
  p1: { id: 'p1', fullName: 'Сапаров Арман Бекович', iin: '950315350001', phone: '+77010000001', birthDate: '1995-03-15', allergies: ['Пенициллин', 'Аспирин'] },
  p2: { id: 'p2', fullName: 'Нурланова Айгерим Ериковна', iin: '880702450002', phone: '+77010000003', birthDate: '1988-07-02', allergies: ['Лидокаин'] },
  p3: { id: 'p3', fullName: 'Петров Дмитрий Олегович', iin: '010923350003', phone: '+77010000004', birthDate: '2001-09-23' },
  p4: { id: 'p4', fullName: 'Жумабекова Сауле Каиратовна', iin: '760130450004', phone: '+77010000005', birthDate: '1976-01-30' },
};

export const DEMO_SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '14:00', '14:30', '15:00', '16:00', '16:30', '17:00'];

const pad = (n: number) => String(n).padStart(2, '0');
function dayAt(offset: number, time: string) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${time}:00`;
}

/** Данные строятся относительно сегодняшнего дня, чтобы у жюри всегда были прошлые и будущие приёмы */
export function seed(): { appointments: Appointment[]; protocols: Protocol[] } {
  const a = (id: string, clinicId: string, doctorId: string, patientId: string, serviceName: string, offset: number, time: string, complaints?: string): Appointment => ({
    id, clinicId, doctorId, doctorName: doctorName(doctorId), patientId, patientName: patients[patientId].fullName,
    serviceName, startsAt: dayAt(offset, time), status: 'planned', complaints,
  });
  const appointments: Appointment[] = [
    // Пациент p1: история и будущие визиты в двух клиниках
    a('a1', '1', 'd1', 'p1', 'Приём терапевта', -21, '10:00'),
    a('a2', '1', 'd3', 'p1', 'УЗИ органов брюшной полости', -20, '11:30'),
    a('a3', '1', 'd1', 'p1', 'Приём терапевта', 2, '10:30', 'Повторный приём, контроль после лечения'),
    a('a4', '2', 'd2', 'p1', 'Консультация кардиолога', -45, '14:00'),
    a('a5', '2', 'd1', 'p1', 'Приём терапевта', 5, '15:00'),
    // Расписание врача d1 на сегодня и завтра
    a('a6', '1', 'd1', 'p2', 'Приём терапевта', 0, '09:00', 'Головная боль по утрам, слабость'),
    a('a7', '1', 'd1', 'p3', 'Приём терапевта', 0, '11:00'),
    a('a8', '1', 'd1', 'p4', 'Приём терапевта', 0, '16:30', 'Кашель около недели, температуры нет'),
    a('a9', '1', 'd1', 'p1', 'Приём терапевта', 0, '18:00'),
    a('a10', '2', 'd1', 'p4', 'Приём терапевта', 0, '10:00'),
    a('a11', '2', 'd1', 'p2', 'Приём терапевта', 0, '14:30'),
    a('a12', '2', 'd1', 'p3', 'Приём терапевта', 1, '12:00', 'Нужна справка для работы'),
  ];
  const created = (offset: number, time: string) => new Date(dayAt(offset, time)).toISOString();
  const protocols: Protocol[] = [
    {
      id: 'p-a1', appointmentId: 'a1', patientId: 'p1', clinicId: '1', title: 'Консультативный приём',
      doctorName: doctorName('d1'), createdAt: created(-21, '10:25'),
      values: [
        { label: 'Жалобы', value: 'Боль в горле, заложенность носа, температура до 37,8 °C' },
        { label: 'Объективный статус', value: 'Зев гиперемирован, миндалины не увеличены. Дыхание везикулярное' },
        { label: 'Диагноз', value: 'J06.9 Острая инфекция верхних дыхательных путей' },
        { label: 'Назначения и рекомендации', value: 'Обильное тёплое питьё до 2 л в день\nПолоскание горла 3 раза в день\nДомашний режим 5 дней\nКонтрольный приём через 3 недели' },
      ],
    },
    {
      id: 'p-a2', appointmentId: 'a2', patientId: 'p1', clinicId: '1', title: 'УЗИ-диагностика',
      doctorName: doctorName('d3'), createdAt: created(-20, '11:50'),
      values: [
        { label: 'Область исследования', value: 'Органы брюшной полости' },
        { label: 'Описание', value: 'Печень не увеличена, эхоструктура однородная. Желчный пузырь без конкрементов' },
        { label: 'Заключение', value: 'Эхопризнаков патологии не выявлено' },
      ],
    },
    {
      id: 'p-a4', appointmentId: 'a4', patientId: 'p1', clinicId: '2', title: 'Консультативный приём',
      doctorName: doctorName('d2'), createdAt: created(-45, '14:30'),
      values: [
        { label: 'Жалобы', value: 'Периодическое учащённое сердцебиение при нагрузке' },
        { label: 'Диагноз', value: 'Z01.8 Обследование, патологии не выявлено' },
        { label: 'Назначения и рекомендации', value: 'ЭКГ в динамике через 6 месяцев' },
      ],
    },
  ];
  return { appointments, protocols };
}

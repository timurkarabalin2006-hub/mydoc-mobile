export type Role = 'patient' | 'doctor';
export type DataMode = 'demo' | 'live';

export interface Session {
  role: Role;
  userId: string;
  name: string;
  clinicIds: string[];
  mode: DataMode;
  /** У пациента в каждой клинике своя карточка: clinicId -> id карточки */
  patientIds?: Record<string, string>;
}
export interface Clinic { id: string; name: string; address: string }
export interface Service { id: string; name: string; price: number; durationMin: number }
export interface Doctor { id: string; name: string; specialty: string }
export interface Patient { id: string; fullName: string; iin: string; phone: string; birthDate: string; allergies?: string[] }
export interface Appointment {
  id: string; clinicId: string; doctorId: string; doctorName: string;
  patientId: string; patientName: string; serviceName: string;
  startsAt: string; status: 'planned' | 'done' | 'cancelled';
  /** Жалобы, которые пациент указал при записи (доп. функция) */
  complaints?: string;
  /** Пациент подтвердил, что придёт на приём (анти-no-show) */
  confirmed?: boolean;
}
export interface TemplateField { key: string; label: string; required: boolean }
export interface TemplatePreset { label: string; values: Record<string, string> }
export interface Template { id: string; title: string; fields: TemplateField[]; presets?: TemplatePreset[] }
export interface Protocol {
  id: string; appointmentId: string; patientId: string; clinicId: string; title: string;
  doctorName: string; createdAt: string; values: { label: string; value: string }[];
}
export interface NewAppointment {
  clinicId: string; doctorId: string; serviceId: string; patientId: string; date: string; time: string;
  complaints?: string;
}
export interface NewProtocol { appointmentId: string; templateId: string; values: Record<string, string> }

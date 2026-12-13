import { Appointment } from '../core';

export type PatientTabParamList = {
  PatientClinics: undefined;
  PatientBooking: { presetKeyword?: string; presetComplaint?: string; presetId?: number } | undefined;
  PatientAppointments: undefined;
  PatientProtocols: undefined;
  PatientProfile: undefined;
};

export type DoctorTabParamList = {
  DoctorSchedule: undefined;
  DoctorClinics: undefined;
};

export type DoctorStackParamList = {
  DoctorHome: undefined;
  DoctorPatientCard: {
    appointment: Appointment;
  };
  DoctorProtocolForm: {
    appointment: Appointment;
  };
};

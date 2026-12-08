import { api } from './api.js';

const base = (id) => `/communities/${id}/meetings`;
export const getMeetings = (id) => api.get(base(id));
export const createMeeting = (id, body) => api.post(base(id), body);
export const updateMeeting = (id, idReunion, body) => api.patch(`${base(id)}/${idReunion}`, body);
export const cancelMeeting = (id, idReunion) => api.delete(`${base(id)}/${idReunion}`);
export const setMeetingAttendance = (id, idReunion, asiste) => api.put(`${base(id)}/${idReunion}/attendance`, { asiste });
export const suggestMeeting = (id, descripcion) => api.post(`${base(id)}/suggestion`, { descripcion });

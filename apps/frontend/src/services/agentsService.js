import { API_URL } from '../constants/api.js';
import { api } from './api.js';

export const listAgents = () => api.get('/users/me/agentes').then((r) => r.agentes);
export const createAgent = (datos) => api.post('/users/me/agentes', datos);
export const revokeAgent = (id) => api.delete(`/users/me/agentes/${id}`);

export function mcpUrl() {
  return `${new URL(API_URL, window.location.origin).href.replace(/\/$/, '')}/mcp`;
}

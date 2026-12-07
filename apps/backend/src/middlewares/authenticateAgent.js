import { AppError } from '../utils/AppError.js';
import { findAgentByToken } from '../services/agentTokensService.js';
import { requireAgentQuota } from '../utils/rateLimit.js';

export async function authenticateAgent(req, res, next) {
  const [esquema, token] = (req.get('authorization') ?? '').split(' ');
  const agente = esquema === 'Bearer' ? await findAgentByToken(token) : null;
  if (!agente) {
    res.set('WWW-Authenticate', 'Bearer');
    throw new AppError(401, 'INVALID_AGENT_TOKEN', 'El token del agente no es válido, venció o fue revocado');
  }
  requireAgentQuota(agente.id);
  req.user = agente.usuario;
  req.agente = { id: agente.id, puedeEnviar: agente.puedeEnviar, incluyePrivados: agente.incluyePrivados };
  next();
}

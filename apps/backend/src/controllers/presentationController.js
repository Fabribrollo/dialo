import { compareWithDecisions, compareWithResponses } from '../services/presentationService.js';

export async function decisions(req, res) {
  res.json(await compareWithDecisions(req.validated.body.mensaje, req.validated.body.clave, req.ip));
}

export async function responses(req, res) {
  res.json(await compareWithResponses(req.validated.body.mensaje, req.validated.body.clave, req.ip));
}

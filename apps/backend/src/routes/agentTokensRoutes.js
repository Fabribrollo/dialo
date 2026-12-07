import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { validate } from '../middlewares/validate.js';
import * as agentes from '../services/agentTokensService.js';
import { agentTokenParamsSchema, createAgentTokenSchema } from '../validations/agentTokensValidation.js';

const router = Router();

router.use(authenticate);

router.get('/', async (req, res) => res.json({ agentes: await agentes.listAgentTokens(req.user.id) }));
router.post('/', validate({ body: createAgentTokenSchema }), async (req, res) => {
  res.status(201).json(await agentes.createAgentToken(req.user.id, req.validated.body));
});
router.delete('/:id', validate({ params: agentTokenParamsSchema }), async (req, res) => {
  await agentes.revokeAgentToken(req.user.id, req.validated.params.id);
  res.status(204).end();
});

export default router;

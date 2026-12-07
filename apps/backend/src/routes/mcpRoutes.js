import { Router } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { authenticateAgent } from '../middlewares/authenticateAgent.js';
import { createMcpServer } from '../mcp/mcpServer.js';

const router = Router();

router.post('/', authenticateAgent, async (req, res) => {
  const server = createMcpServer({ usuario: req.user, agente: req.agente });
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on('close', () => {
    transport.close();
    server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

router.all('/', (req, res) => {
  res.set('Allow', 'POST').status(405).json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'Usá POST' } });
});

export default router;

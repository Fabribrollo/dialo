import { useCallback, useEffect, useState } from 'react';
import { createAgent, listAgents, revokeAgent } from '../services/agentsService.js';

export function useAgents() {
  const [agentes, setAgentes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    listAgents()
      .then((items) => { if (alive) setAgentes(items); })
      .catch((e) => { if (alive) setError(e.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const crear = useCallback(async (datos) => {
    const creado = await createAgent(datos);
    setAgentes((actuales) => [creado.agente, ...actuales]);
    return creado.token;
  }, []);

  const revocar = useCallback(async (id) => {
    await revokeAgent(id);
    setAgentes((actuales) => actuales.filter((a) => a.id !== id));
  }, []);

  return { agentes, loading, error, crear, revocar };
}

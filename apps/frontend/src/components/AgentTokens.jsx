import { useState } from 'react';
import { BentoCard } from './ui/Bento.jsx';
import Button from './ui/Button.jsx';
import Dialog, { ConfirmDialog } from './ui/Dialog.jsx';
import Field from './ui/Field.jsx';
import Icon from './ui/Icon.jsx';
import Notice from './ui/Notice.jsx';
import Segmented from './ui/Segmented.jsx';
import { SkeletonRows } from './ui/Skeleton.jsx';
import { avisar } from './shell/systemToastsStore.js';
import { useAgents } from '../hooks/useAgents.js';
import { mcpUrl } from '../services/agentsService.js';
import './agentTokens.css';

const PERMISOS = [{ value: 'leer', label: 'Leer' }, { value: 'enviar', label: 'Leer y enviar' }];
const DURACIONES = [{ value: 7, label: '7 días' }, { value: 30, label: '30 días' }, { value: 90, label: '90 días' }, { value: null, label: 'Sin vencimiento' }];
const CLIENTES = [{ value: 'code', label: 'Claude Code' }, { value: 'desktop', label: 'Claude Desktop' }];
const ESTADOS = { vencido: 'Vencido', inactivo: 'Sin uso hace 60 días' };

const fecha = (valor) => new Date(valor).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });

function detalle(agente) {
  const partes = [agente.permiso === 'enviar' ? 'Lee y envía' : 'Solo lee'];
  if (agente.privados) partes.push('Con privados');
  partes.push(ESTADOS[agente.estado] ?? (agente.fechaExpiracion ? `Vence el ${fecha(agente.fechaExpiracion)}` : 'Sin vencimiento'));
  partes.push(agente.fechaUltimoUso ? `Último uso ${fecha(agente.fechaUltimoUso)}` : 'Sin usar');
  return partes.join(' · ');
}

function configuracion(cliente, token) {
  const url = mcpUrl();
  if (cliente === 'code') return `claude mcp add --transport http dialo ${url} --header "Authorization: Bearer ${token}"`;
  return JSON.stringify({ mcpServers: { dialo: { command: 'npx', args: ['mcp-remote', url, '--header', 'Authorization:${DIALO_AUTH}'], env: { DIALO_AUTH: `Bearer ${token}` } } } }, null, 2);
}

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    avisar({ tipo: 'ok', texto: 'Copiado.' });
  } catch {
    avisar({ tipo: 'error', texto: 'No se pudo copiar.' });
  }
}

function Copiable({ texto, label }) {
  return (
    <div className="agt-code">
      <pre aria-label={label}>{texto}</pre>
      <button type="button" className="agt-copy pr" aria-label={`Copiar ${label}`} onClick={() => copiar(texto)}><Icon name="copiar" size={17} stroke={2} /></button>
    </div>
  );
}

function NuevoAgente({ open, onClose, crear }) {
  const [nombre, setNombre] = useState('');
  const [permiso, setPermiso] = useState('leer');
  const [dias, setDias] = useState(30);
  const [privados, setPrivados] = useState(false);
  const [cliente, setCliente] = useState('code');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function cerrar() {
    if (busy) return;
    setNombre(''); setPermiso('leer'); setDias(30); setPrivados(false); setToken(''); setError('');
    onClose();
  }

  async function enviar(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      setToken(await crear({ nombre: nombre.trim(), permiso, privados, dias }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={cerrar} label="Conectar agente" className="dlg-confirm agt-dialog">
      <h3>{token ? 'Agente conectado' : 'Conectar agente'}</h3>
      {token ? (
        <>
          <span className="dlg-sub">Copiá el token ahora. No se vuelve a mostrar.</span>
          <Copiable texto={token} label="token" />
          <Segmented options={CLIENTES} value={cliente} onChange={setCliente} label="Cliente" />
          <Copiable texto={configuracion(cliente, token)} label="configuración" />
          <div className="dlg-actions"><Button size="sm" onClick={cerrar}>Listo</Button></div>
        </>
      ) : (
        <form className="dlg-form" onSubmit={enviar}>
          <Field label="Nombre" value={nombre} maxLength={40} placeholder="Claude" onChange={(e) => setNombre(e.target.value)} autoFocus />
          <fieldset className="dlg-fieldset"><span className="fl">Permisos</span><Segmented options={PERMISOS} value={permiso} onChange={setPermiso} label="Permisos" /></fieldset>
          <button type="button" className="setting-toggle" role="switch" aria-checked={privados} onClick={() => setPrivados((v) => !v)}>
            <span><strong>Incluir chats privados</strong></span>
            <span className={`act-toggle ${privados ? 'on' : ''}`} aria-hidden="true" />
          </button>
          <fieldset className="dlg-fieldset">
            <span className="fl">Vencimiento</span>
            <Segmented options={DURACIONES} value={dias} onChange={setDias} label="Vencimiento" />
            {dias === null && <p>Un token sin vencimiento es menos seguro.</p>}
          </fieldset>
          {error && <Notice title={error} />}
          <div className="dlg-actions">
            <Button variant="secundario" size="sm" onClick={cerrar} disabled={busy}>Cancelar</Button>
            <Button type="submit" size="sm" loading={busy} disabled={!nombre.trim()}>Crear token</Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

export default function AgentTokens() {
  const { agentes, loading, error, crear, revocar } = useAgents();
  const [creando, setCreando] = useState(false);
  const [objetivo, setObjetivo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errorRevocar, setErrorRevocar] = useState('');

  async function confirmarRevocar() {
    setBusy(true); setErrorRevocar('');
    try {
      await revocar(objetivo.id);
      setObjetivo(null);
    } catch (e) {
      setErrorRevocar(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <BentoCard span="full" className="agent-tokens" aria-labelledby="agentes-titulo">
      <div className="set-head-row">
        <header className="set-head"><h2 id="agentes-titulo">Agentes conectados</h2></header>
        <Button size="sm" variant="secundario" onClick={() => setCreando(true)}><Icon name="mas" size={16} stroke={2} />Conectar agente</Button>
      </div>
      {loading && <SkeletonRows rows={2} action label="Cargando agentes…" />}
      {error && <Notice title={error} />}
      {!loading && !error && !agentes.length && <p className="set-empty">No tenés agentes conectados.</p>}
      {agentes.length > 0 && (
        <ul className="agt-list">
          {agentes.map((a) => (
            <li key={a.id} className={a.estado === 'activo' ? '' : 'agt-off'}>
              <span className="agt-who"><b>{a.nombre}</b><small>{detalle(a)}</small></span>
              <Button size="sm" variant="secundario" onClick={() => setObjetivo(a)}>{a.estado === 'activo' ? 'Revocar' : 'Quitar'}</Button>
            </li>
          ))}
        </ul>
      )}
      <NuevoAgente open={creando} onClose={() => setCreando(false)} crear={crear} />
      <ConfirmDialog open={Boolean(objetivo)} title={`¿Revocar a ${objetivo?.nombre ?? ''}?`} confirmLabel="Revocar" loading={busy} error={errorRevocar} onCancel={() => { setObjetivo(null); setErrorRevocar(''); }} onConfirm={confirmarRevocar}>
        El agente deja de tener acceso a tu cuenta.
      </ConfirmDialog>
    </BentoCard>
  );
}

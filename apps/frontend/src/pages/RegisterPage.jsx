import MobileStepCaption from '../components/ui/MobileStepCaption.jsx';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useOutletContext } from 'react-router';
import { api } from '../services/api.js';
import { updateMe, uploadAvatar } from '../services/usersService.js';
import Field, { PasswordField } from '../components/ui/Field.jsx';
import Button from '../components/ui/Button.jsx';
import Icon from '../components/ui/Icon.jsx';
import AuthError from '../components/AuthError.jsx';
import { initials, textoSobre } from '../components/ui/Avatar.jsx';
import { COLORES_AVATAR } from '../components/ProfileForm.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { invitationReturnPath, pendingInvitation } from '../utils/invitations.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import ImageCropper from '../components/ui/ImageCropper.jsx';
import './registerGuided.css';

const correoValido = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c);
const usuarioValido = (u) => /^[a-z0-9_.]{3,32}$/.test(u);
const limpiarUsuario = (v) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 32);
const PASOS = ['nombre', 'usuario', 'bio', 'foto'];
const etiquetas = { nombre: 'Nombre visible', usuario: 'Nombre de usuario', bio: 'Descripción', foto: 'Foto de perfil' };

function sugerencias(nombre, correo) {
  const partes = limpiarUsuario(nombre.replace(/\s+/g, '.')).split('.').filter(Boolean);
  const local = limpiarUsuario(correo.split('@')[0] ?? '');
  const ideas = [partes.join('.'), partes.join(''), partes[0] && partes[1] ? `${partes[0]}.${partes[1][0]}` : '', local];
  return [...new Set(ideas.filter(usuarioValido))].slice(0, 3);
}

// Disponibilidad del nombre de usuario mientras se escribe.
function useDisponibilidad(usuario) {
  const [estado, setEstado] = useState({ para: '', valor: 'vacio' });
  useEffect(() => {
    if (!usuarioValido(usuario)) return undefined;
    let vivo = true;
    const id = setTimeout(() => {
      api.post('/auth/username-availability', { nombreUsuario: usuario })
        .then((r) => { if (vivo) setEstado({ para: usuario, valor: r.disponible ? 'libre' : 'ocupado' }); })
        .catch(() => { if (vivo) setEstado({ para: usuario, valor: 'error' }); });
    }, 400);
    return () => { vivo = false; clearTimeout(id); };
  }, [usuario]);
  if (!usuario) return 'vacio';
  if (!usuarioValido(usuario)) return 'invalido';
  return estado.para === usuario ? estado.valor : 'comprobando';
}

function Vista({ nombre, usuario, bio, color, foto }) {
  const ini = initials(nombre || 'Tu nombre');
  return (
    <aside className="rg-vista" aria-label="Así te van a ver">
      <span className="rg-vista-tit"><Icon name="perfil" size={16} stroke={2} />Así te van a ver</span>
      <div className="rg-perfil">
        <div className="rg-portada" style={{ '--c': color }} />
        <div className="rg-perfil-in">
          <span className="rg-av" style={foto ? { backgroundImage: `url(${foto})` } : { background: color, color: textoSobre(color) }}>{!foto && ini}</span>
          <span className="dsp rg-nombre">{nombre.trim() || 'Tu nombre'}</span>
          <span className="rg-user">@{usuario || 'usuario'}</span>
          {bio.trim() ? <p className="rg-bio">{bio}</p> : <span className="rg-bio-vacia" aria-hidden="true"><i /><i /></span>}
        </div>
      </div>
    </aside>
  );
}

export default function RegisterPage() {
  usePageTitle('Crear cuenta');
  const { crearCuenta, entrar } = useAuth();
  const { setGuiado } = useOutletContext() ?? {};
  const location = useLocation();
  const from = invitationReturnPath(location.state?.from) || pendingInvitation();

  const [paso, setPaso] = useState('cuenta');
  const [atras, setAtras] = useState(false);
  const [datos, setDatos] = useState({ correo: '', contrasena: '', repetir: '', nombreVisible: '', nombreUsuario: '', bio: '' });
  const [color, setColor] = useState(COLORES_AVATAR[1][0]);
  const [foto, setFoto] = useState(null);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [comprobando, setComprobando] = useState(false);
  const [usuarioFinal, setUsuarioFinal] = useState(null);
  const [avisoFoto, setAvisoFoto] = useState('');
  const comprobandoRef = useRef(false);
  const archivo = useRef(null);
  const disponibilidad = useDisponibilidad(datos.nombreUsuario);
  const guiado = paso !== 'cuenta';
  const indice = PASOS.indexOf(paso);

  useEffect(() => { setGuiado?.(guiado); }, [guiado, setGuiado]);
  useEffect(() => () => setGuiado?.(false), [setGuiado]);
  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto.url); }, [foto]);

  const cambiar = (campo, f = (v) => v) => (e) => { setDatos((d) => ({ ...d, [campo]: f(e.target.value) })); setErrores((x) => ({ ...x, [campo]: '' })); };
  const ir = (destino) => { setAtras(PASOS.indexOf(destino) < indice); setPaso(destino); };

  async function crear(conFoto = foto) {
    setPaso('creando'); setErrorGeneral(null);
    let usuario;
    try {
      ({ usuario } = await crearCuenta({ correo: datos.correo.trim().toLowerCase(), contrasena: datos.contrasena, nombreUsuario: datos.nombreUsuario, nombreVisible: datos.nombreVisible.trim() }));
    } catch (error) {
      if (error?.code === 'EMAIL_TAKEN') { setErrores({ correo: 'Ese correo ya tiene cuenta.' }); setAtras(true); setPaso('cuenta'); return; }
      if (error?.code === 'USERNAME_TAKEN') { setErrores({ nombreUsuario: 'Ese usuario ya está en uso.' }); setAtras(true); setPaso('usuario'); return; }
      setErrorGeneral(error); setAtras(true); setPaso('foto'); return;
    }
    try { usuario = (await updateMe({ colorAvatar: color, ...(datos.bio.trim() ? { informacionPersonal: datos.bio.trim() } : {}) })).usuario ?? usuario; } catch { /* la cuenta ya existe: se puede completar en Perfil */ }
    if (conFoto) {
      try { usuario = (await uploadAvatar(conFoto.archivo)).usuario ?? usuario; } catch { setAvisoFoto('No se pudo subir la foto. Podés cargarla desde tu perfil.'); }
    }
    setUsuarioFinal(usuario); setPaso('listo');
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (paso === 'cuenta') {
      const x = {
        correo: correoValido(datos.correo.trim()) ? '' : 'Ingresá un correo válido.',
        contrasena: datos.contrasena.length >= 8 ? '' : 'Tiene que tener al menos 8 caracteres.',
        repetir: datos.repetir === datos.contrasena ? '' : 'Las contraseñas no coinciden.',
      };
      setErrores(x); setErrorGeneral(null);
      if (x.correo || x.contrasena || x.repetir || comprobandoRef.current) return;
      comprobandoRef.current = true; setComprobando(true);
      try {
        const r = await api.post('/auth/email-availability', { correo: datos.correo.trim().toLowerCase() });
        if (r.disponible) ir('nombre');
        else setErrores({ correo: 'Ese correo ya tiene cuenta.' });
      } catch (error) { setErrorGeneral(error); }
      finally { comprobandoRef.current = false; setComprobando(false); }
      return;
    }
    if (paso === 'nombre') {
      const n = datos.nombreVisible.trim();
      if (n.length < 2 || n.length > 40) { setErrores({ nombreVisible: 'Tiene que tener entre 2 y 40 caracteres.' }); return; }
      if (!datos.nombreUsuario) setDatos((d) => ({ ...d, nombreUsuario: sugerencias(n, d.correo)[0] ?? '' }));
      ir('usuario'); return;
    }
    if (paso === 'usuario') {
      if (disponibilidad === 'libre' || disponibilidad === 'error') ir('bio');
      else if (disponibilidad === 'invalido' || disponibilidad === 'vacio') setErrores({ nombreUsuario: 'De 3 a 32 caracteres: minúsculas, números, "_" y ".".' });
      return;
    }
    if (paso === 'bio') { ir('foto'); return; }
    if (paso === 'foto') crear();
  }

  function elegirFoto(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) { setAvisoFoto('Elegí una imagen.'); return; }
    setAvisoFoto(''); setRecorte(f);
  }
  const [recorte, setRecorte] = useState(null);
  const ajustar = recorte && <ImageCropper file={recorte} titulo="Ajustar foto de perfil" redondo
    onCancel={() => setRecorte(null)} onConfirm={(f) => { setRecorte(null); setFoto({ archivo: f, url: URL.createObjectURL(f) }); }} />;

  if (paso === 'cuenta') {
    return (
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <div className="auth-head">
          <h1>Creá tu cuenta</h1>
          {from && <span className="auth-sub">Creá tu cuenta para consultar la invitación.</span>}
        </div>
        <AuthError error={errorGeneral} />
        <div key="cuenta" className={`auth-fields auth-paso${atras ? ' atras' : ''}`}>
          <Field className="fld-lg" label="Correo" disabled={comprobando} type="email" autoComplete="email" value={datos.correo} onChange={cambiar('correo')} error={errores.correo} />
          <PasswordField className="fld-lg" label="Contraseña" disabled={comprobando} autoComplete="new-password" value={datos.contrasena} onChange={cambiar('contrasena')} error={errores.contrasena} />
          <PasswordField className="fld-lg" label="Confirmar contraseña" disabled={comprobando} autoComplete="new-password" value={datos.repetir} onChange={cambiar('repetir')} error={errores.repetir} />
        </div>
        <Button type="submit" className="auth-submit" loading={comprobando}>Siguiente</Button>
      </form>
    );
  }

  const ideas = sugerencias(datos.nombreVisible, datos.correo).filter((u) => u !== datos.nombreUsuario);
  const estadoUsuario = { comprobando: 'Comprobando…', libre: 'Disponible', ocupado: 'Ese usuario ya está en uso', invalido: 'Solo minúsculas, números, "_" y "."', error: 'No se pudo comprobar', vacio: '' }[disponibilidad];
  const textoBoton = paso === 'foto' ? 'Crear cuenta' : 'Siguiente';

  return (
    <div className="rg">
      <form className="rg-form" onSubmit={onSubmit} noValidate>
        {indice >= 0 && (<>
          <div className="rg-puntos" role="progressbar" aria-label="Avance" aria-valuemin={1} aria-valuemax={4} aria-valuenow={indice + 1} aria-valuetext={'Paso ' + (indice + 1) + ' de ' + PASOS.length + ': ' + etiquetas[paso]}>
            {PASOS.map((p, i) => <i key={p} className={i === indice ? 'actual' : i < indice ? 'hecho' : ''} />)}
          </div>
          <MobileStepCaption current={indice + 1} total={PASOS.length} label={etiquetas[paso]} />
        </>)}
        <div key={paso} className={`rg-paso${atras ? ' atras' : ''}`}>
          {paso === 'nombre' && <>
            <h1 className="dsp rg-h">¿Cómo querés<br />que te llamen?</h1>
            <Field className="fld-lg rg-grande" label="Nombre visible" autoComplete="name" autoFocus maxLength={40} value={datos.nombreVisible} onChange={cambiar('nombreVisible')} error={errores.nombreVisible} />
          </>}
          {paso === 'usuario' && <>
            <h1 className="dsp rg-h">Elegí tu nombre<br />de usuario</h1>
            <Field className={`fld-lg rg-grande rg-u-${disponibilidad}`} label="Nombre de usuario" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoFocus maxLength={32}
              value={datos.nombreUsuario} onChange={cambiar('nombreUsuario', limpiarUsuario)} error={errores.nombreUsuario || (disponibilidad === 'ocupado' ? 'Ese usuario ya está en uso.' : '')} />
            {estadoUsuario && disponibilidad !== 'ocupado' && <span className={`rg-estado rg-estado-${disponibilidad}`} role="status">{disponibilidad === 'libre' && <Icon name="check" size={15} stroke={2.6} />}{estadoUsuario}</span>}
            {ideas.length > 0 && <div className="rg-ideas"><span>Otras ideas</span>{ideas.map((u) => <button key={u} type="button" className="rg-idea" onClick={() => { setDatos((d) => ({ ...d, nombreUsuario: u })); setErrores({}); }}>{u}</button>)}</div>}
          </>}
          {paso === 'bio' && <>
            <h1 className="dsp rg-h">Contá algo<br />sobre vos</h1>
            <Field as="textarea" className="rg-bio-campo" label="Descripción" rows={3} maxLength={190} autoFocus value={datos.bio} onChange={cambiar('bio')} placeholder="Qué estudiás, qué te gusta, qué escuchás…" />
          </>}
          {paso === 'foto' && <>
            <h1 className="dsp rg-h">Sumá una foto</h1>
            <AuthError error={errorGeneral} />
            <div className="rg-foto">
              <button type="button" className="rg-subir" onClick={() => archivo.current?.click()} style={foto ? { backgroundImage: `url(${foto.url})` } : undefined}>
                {!foto && <><Icon name="subir" size={24} stroke={2} />Subir foto</>}
              </button>
              <input ref={archivo} type="file" accept="image/*" hidden onChange={elegirFoto} aria-label="Foto de perfil" />
              {ajustar}
              <div className="rg-colores">
                <span className="fl" id="rg-color">{foto ? 'Foto elegida' : 'O elegí el color de tus iniciales'}</span>
                {foto ? <Button size="sm" variant="secundario" onClick={() => setFoto(null)}>Quitar foto</Button> : (
                  <div className="rg-chips" role="radiogroup" aria-labelledby="rg-color">
                    {COLORES_AVATAR.map(([valor, texto]) => (
                      <button key={valor} type="button" role="radio" aria-checked={color === valor} aria-label={texto} className="rg-chip" style={{ background: valor, color: textoSobre(valor) }} onClick={() => setColor(valor)}>
                        {initials(datos.nombreVisible)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            {avisoFoto && <p className="rg-aviso" role="alert">{avisoFoto}</p>}
          </>}
          {paso === 'creando' && <div className="rg-fin" role="status">
            <span className="rg-orbe"><span className="rg-spin" /></span>
            <h1 className="dsp rg-h">Creando<br />tu cuenta…</h1>
          </div>}
          {paso === 'listo' && <div className="rg-fin">
            <span className="rg-orbe"><Icon name="check" size={34} stroke={2.6} /></span>
            <h1 className="dsp rg-h">Todo listo,<br />{datos.nombreVisible.trim().split(/\s+/)[0]}</h1>
            {avisoFoto && <p className="rg-aviso" role="status">{avisoFoto}</p>}
            <Button className="rg-entrar" onClick={() => entrar(usuarioFinal)}>Entrar a Dialo</Button>
          </div>}
        </div>
        {indice >= 0 && (
          <div className="rg-acciones">
            <Button variant="secundario" onClick={() => ir(indice === 0 ? 'cuenta' : PASOS[indice - 1])}>Atrás</Button>
            <span className="rg-esp" />
            {(paso === 'bio' || paso === 'foto') && <button type="button" className="rg-omitir" onClick={() => {
              if (paso === 'bio') { setDatos((d) => ({ ...d, bio: '' })); ir('foto'); } else { setFoto(null); crear(null); }
            }}>Omitir</button>}
            <Button type="submit" disabled={paso === 'usuario' && ['comprobando', 'ocupado'].includes(disponibilidad)}>{textoBoton}</Button>
          </div>
        )}
      </form>
      <Vista nombre={datos.nombreVisible} usuario={datos.nombreUsuario} bio={datos.bio} color={color} foto={foto?.url} />
    </div>
  );
}

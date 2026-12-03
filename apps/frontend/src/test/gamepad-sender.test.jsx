import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { REPOSO, TAMANO_PAQUETE, decode, encode, estadoDeGamepad } from '../utils/gamepadPacket.js';
import { useGamepadSender } from '../hooks/useGamepadSender.js';

describe('gamepadPacket', () => {
  test('ida y vuelta conserva secuencia, botones, ejes y gatillos', () => {
    const bytes = encode({ botones: 0b1_0000_0000_0000_0001, ejes: [1, -1, 0.5, -0.25], gatillos: [1, 0.5] }, 42);
    expect(bytes).toHaveLength(TAMANO_PAQUETE);
    const estado = decode(bytes);
    expect(estado.secuencia).toBe(42);
    expect(estado.botones).toBe(0b1_0000_0000_0000_0001);
    expect(estado.ejes[0]).toBe(1);
    expect(estado.ejes[1]).toBe(-1);
    expect(estado.ejes[2]).toBeCloseTo(0.5, 3);
    expect(estado.ejes[3]).toBeCloseTo(-0.25, 3);
    expect(estado.gatillos[0]).toBe(1);
    expect(estado.gatillos[1]).toBeCloseTo(0.5, 2);
  });

  test('la zona muerta anula el ruido del stick en reposo', () => {
    const estado = decode(encode({ botones: 0, ejes: [0.07, -0.079, 0.08, -0.5], gatillos: [0, 0] }, 1));
    expect(estado.ejes[0]).toBe(0);
    expect(estado.ejes[1]).toBe(0);
    expect(estado.ejes[2]).toBeCloseTo(0.08, 3);
    expect(estado.ejes[3]).toBeCloseTo(-0.5, 3);
  });

  test('acota rangos, ignora botones de más y valores no numéricos', () => {
    const estado = decode(encode({ botones: 0xffffffff, ejes: [5, -5, Number.NaN, undefined], gatillos: [2, -1] }, 2 ** 32 + 3));
    expect(estado.secuencia).toBe(3);
    expect(estado.botones).toBe((1 << 17) - 1);
    expect(estado.ejes).toEqual([1, -1, 0, 0]);
    expect(estado.gatillos).toEqual([1, 0]);
  });

  test('rechaza largos inválidos y contenido imposible', () => {
    expect(decode(new Uint8Array(17))).toBeNull();
    expect(decode(new Uint8Array(19))).toBeNull();
    expect(decode('hola')).toBeNull();
    const botonDeMas = encode(REPOSO, 1);
    new DataView(botonDeMas.buffer).setUint32(4, 1 << 17, true);
    expect(decode(botonDeMas)).toBeNull();
    const ejeFuera = encode(REPOSO, 1);
    new DataView(ejeFuera.buffer).setInt16(8, -32768, true);
    expect(decode(ejeFuera)).toBeNull();
    expect(decode(encode(REPOSO, 1).buffer)).not.toBeNull();
  });

  test('arma el estado desde un gamepad estándar', () => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    buttons[0] = { pressed: true, value: 1 };
    buttons[7] = { pressed: true, value: 0.6 };
    buttons[16] = { pressed: true, value: 1 };
    expect(estadoDeGamepad({ buttons, axes: [0.1, 0.2, 0.3, 0.4] })).toEqual({
      botones: (1 << 0) | (1 << 7) | (1 << 16),
      ejes: [0.1, 0.2, 0.3, 0.4],
      gatillos: [0, 0.6],
    });
  });
});

describe('useGamepadSender', () => {
  let lectura;
  let reloj;
  let pad;
  let room;

  const crearPad = () => ({
    id: 'Joystick de prueba',
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
  });
  const cuadro = (ahora) => act(() => {
    reloj = ahora;
    lectura();
  });
  const enviados = () => room.localParticipant.publishData.mock.calls.map(([bytes, opciones]) => ({ estado: decode(bytes), opciones }));

  beforeEach(() => {
    lectura = undefined;
    reloj = 0;
    pad = crearPad();
    room = { localParticipant: { publishData: vi.fn(async () => {}) } };
    vi.spyOn(performance, 'now').mockImplementation(() => reloj);
    vi.stubGlobal('setInterval', (callback) => {
      lectura = callback;
      return 1;
    });
    vi.stubGlobal('clearInterval', vi.fn());
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [null, pad] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete navigator.getGamepads;
  });

  test('manda solo al host, sin confirmación y con el tópico gamepad', () => {
    pad.buttons[0] = { pressed: true, value: 1 };
    const { result } = renderHook(() => useGamepadSender({ room, identidadHost: 'usuario-1', activo: true }));
    expect(result.current.gamepad).toBe('Joystick de prueba');
    const [{ estado, opciones }] = enviados();
    expect(opciones).toEqual({ reliable: false, topic: 'gamepad', destinationIdentities: ['usuario-1'] });
    expect(estado.botones).toBe(1);
    expect(estado.secuencia).toBe(1);
  });

  test('manda el cambio en la misma lectura sin esperar al próximo cuadro', () => {
    renderHook(() => useGamepadSender({ room, identidadHost: 'usuario-1', activo: true }));
    cuadro(20);
    pad.buttons[0] = { pressed: true, value: 1 };
    cuadro(24);
    expect(enviados().at(-1).estado.botones).toBe(1);
  });

  test('no supera el tope del receptor aunque cambie en cada lectura', () => {
    renderHook(() => useGamepadSender({ room, identidadHost: 'usuario-1', activo: true }));
    for (let ahora = 4; ahora < 1000; ahora += 4) {
      pad.axes[0] = pad.axes[0] === 1 ? -1 : 1;
      cuadro(ahora);
    }
    const cantidad = enviados().length;
    expect(cantidad).toBeGreaterThan(100);
    expect(cantidad).toBeLessThan(120);
  });

  test('sin cambios solo manda el keepalive cada 100 ms', () => {
    renderHook(() => useGamepadSender({ room, identidadHost: 'usuario-1', activo: true }));
    for (let ahora = 10; ahora <= 1000; ahora += 10) cuadro(ahora);
    expect(enviados()).toHaveLength(11);
    expect(enviados().map(({ estado }) => estado.secuencia)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  test('al desactivarse manda un último paquete en reposo', () => {
    const { rerender } = renderHook((props) => useGamepadSender(props), { initialProps: { room, identidadHost: 'usuario-1', activo: true } });
    pad.buttons[1] = { pressed: true, value: 1 };
    pad.axes[0] = 0.9;
    cuadro(20);
    rerender({ room, identidadHost: 'usuario-1', activo: false });
    const ultimo = enviados().at(-1).estado;
    expect(ultimo).toMatchObject({ botones: 0, ejes: [0, 0, 0, 0], gatillos: [0, 0] });
    expect(ultimo.secuencia).toBe(3);
  });

  test('sin host o inactivo no lee ni manda nada', () => {
    renderHook(() => useGamepadSender({ room, identidadHost: null, activo: true }));
    expect(lectura).toBeUndefined();
    expect(room.localParticipant.publishData).not.toHaveBeenCalled();
  });

  test('avisa cuando la pestaña queda oculta', () => {
    const { result } = renderHook(() => useGamepadSender({ room, identidadHost: 'usuario-1', activo: false }));
    expect(result.current.oculto).toBe(false);
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(result.current.oculto).toBe(true);
    delete document.hidden;
  });
});

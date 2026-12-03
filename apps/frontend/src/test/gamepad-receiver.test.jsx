import { EventEmitter } from 'node:events';
import { act, renderHook } from '@testing-library/react';
import { RoomEvent } from 'livekit-client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { encode } from '../utils/gamepadPacket.js';
import { MS_RECIBIENDO, esMasNueva, useGamepadReceiver } from '../hooks/useGamepadReceiver.js';

const INVITADO = { identity: 'usuario-2' };
const OTRO = { identity: 'usuario-3' };
const estadoCon = (botones) => ({ botones, ejes: [0.5, -0.5, 0, 0], gatillos: [1, 0] });

describe('useGamepadReceiver', () => {
  let room;
  let actualizar;
  let ahora;

  const llegar = (bytes, participante = INVITADO, topic = 'gamepad') => act(() => {
    room.emit(RoomEvent.DataReceived, bytes, participante, 1, topic);
  });
  const montar = (props = {}) => renderHook((p) => useGamepadReceiver(p), {
    initialProps: { room, identidadInvitado: 'usuario-2', activo: true, ...props },
  });

  beforeEach(() => {
    vi.useFakeTimers();
    room = new EventEmitter();
    actualizar = vi.fn();
    ahora = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => ahora);
    window.dialoDesktop = { puedeHostear: true, pad: { actualizar } };
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete window.dialoDesktop;
  });

  test('pasa al pad solo lo del invitado con el tópico gamepad', () => {
    const { result } = montar();
    llegar(encode(estadoCon(1), 1));
    llegar(encode(estadoCon(2), 2), OTRO);
    llegar(encode(estadoCon(4), 3), INVITADO, 'chat');
    expect(actualizar).toHaveBeenCalledTimes(1);
    const [estado] = actualizar.mock.calls[0];
    expect(estado.botones).toBe(1);
    expect(estado.ejes[0]).toBeCloseTo(0.5, 3);
    expect(estado.ejes[1]).toBeCloseTo(-0.5, 3);
    expect(estado.gatillos).toEqual([1, 0]);
    expect(result.current.recibiendo).toBe(true);
    act(() => vi.advanceTimersByTime(MS_RECIBIENDO));
    expect(result.current.recibiendo).toBe(false);
  });

  test('con activo en false no escucha', () => {
    montar({ activo: false });
    llegar(encode(estadoCon(1), 1));
    expect(actualizar).not.toHaveBeenCalled();
    expect(room.listenerCount(RoomEvent.DataReceived)).toBe(0);
  });

  test('descarta secuencias viejas, repetidas y paquetes inválidos', () => {
    const { result } = montar();
    llegar(encode(estadoCon(1), 5));
    llegar(encode(estadoCon(2), 4));
    llegar(encode(estadoCon(2), 5));
    llegar(new Uint8Array(7));
    llegar(encode(estadoCon(8), 6));
    expect(actualizar.mock.calls.map(([estado]) => estado.botones)).toEqual([1, 8]);
    expect(result.current.descartados).toBe(3);
  });

  test('la secuencia sigue valiendo después del desborde de uint32', () => {
    expect(esMasNueva(0, 0xffffffff)).toBe(true);
    expect(esMasNueva(3, 0xfffffffe)).toBe(true);
    expect(esMasNueva(0xfffffffe, 3)).toBe(false);
    expect(esMasNueva(7, 7)).toBe(false);
    expect(esMasNueva(1, null)).toBe(true);
  });

  test('acepta como mucho 120 paquetes por segundo y cuenta el resto', () => {
    const { result } = montar();
    for (let secuencia = 1; secuencia <= 150; secuencia += 1) {
      ahora = secuencia * 2;
      llegar(encode(estadoCon(1), secuencia));
    }
    expect(actualizar).toHaveBeenCalledTimes(120);
    expect(result.current.descartados).toBe(30);
    ahora = 1002;
    llegar(encode(estadoCon(1), 151));
    expect(actualizar).toHaveBeenCalledTimes(121);
  });

  test('al desactivarse o cambiar de invitado manda reposo una vez', () => {
    const { rerender } = montar();
    llegar(encode(estadoCon(1), 1));
    rerender({ room, identidadInvitado: 'usuario-3', activo: true });
    expect(actualizar).toHaveBeenLastCalledWith({ botones: 0, ejes: [0, 0, 0, 0], gatillos: [0, 0] });
    rerender({ room, identidadInvitado: 'usuario-3', activo: false });
    expect(actualizar).toHaveBeenCalledTimes(3);
    rerender({ room, identidadInvitado: 'usuario-3', activo: false });
    expect(actualizar).toHaveBeenCalledTimes(3);
  });

  test('sin dialoDesktop o sin poder hostear no hace nada', () => {
    delete window.dialoDesktop;
    montar();
    llegar(encode(estadoCon(1), 1));
    expect(room.listenerCount(RoomEvent.DataReceived)).toBe(0);
    window.dialoDesktop = { puedeHostear: false, pad: { actualizar } };
    montar();
    llegar(encode(estadoCon(1), 1));
    expect(actualizar).not.toHaveBeenCalled();
  });
});

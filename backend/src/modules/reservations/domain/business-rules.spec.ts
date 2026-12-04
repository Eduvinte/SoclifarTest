import { BusinessRuleViolationError } from '../../../shared/domain/errors';
import {
  assertBusinessRules,
  MAX_DURATION_MINUTES,
  MIN_ANTICIPATION_MINUTES,
} from './business-rules';

// Zona horaria de la sede: America/Santiago.
// Enero 2026: DST (UTC-3). Abril 2026: estándar (UTC-4). Septiembre 2026: DST (UTC-3).
// 08:00 local enero = 11:00 UTC · 08:00 local abril = 12:00 UTC.

// Lunes 2026-01-05 (UTC-3): hora local = hora UTC - 3h
const mondayAt = (localTime: string) => new Date(`2026-01-05T${localTime}Z`);

describe('BusinessRulesPolicy — reglas de negocio en hora local de la sede', () => {
  const now = new Date('2026-01-05T10:00:00Z'); // 07:00 local (fuera del hábil: sirve como "ahora")

  it('acepta una reserva válida dentro del horario hábil (08:00-12:00 local)', () => {
    expect(() =>
      assertBusinessRules(mondayAt('11:00:00'), mondayAt('15:00:00'), now),
    ).not.toThrow();
  });

  it('rechaza startAt >= endAt', () => {
    expect(() =>
      assertBusinessRules(mondayAt('15:00:00'), mondayAt('15:00:00'), now),
    ).toThrow(BusinessRuleViolationError);
    expect(() =>
      assertBusinessRules(mondayAt('15:00:00'), mondayAt('11:00:00'), now),
    ).toThrow(BusinessRuleViolationError);
  });

  it('rechaza fechas que no caen en slot de 15 minutos (hora local)', () => {
    expect(() =>
      assertBusinessRules(mondayAt('11:10:00'), mondayAt('12:00:00'), now),
    ).toThrow('La hora de inicio debe caer en un slot de 15 minutos');
    expect(() =>
      assertBusinessRules(mondayAt('11:00:00'), mondayAt('12:05:00'), now),
    ).toThrow('La hora de fin debe caer en un slot de 15 minutos');
  });

  it('acepta slots de 15 min exactos (hora local)', () => {
    expect(() =>
      assertBusinessRules(mondayAt('11:00:00'), mondayAt('11:15:00'), now),
    ).not.toThrow();
  });

  it('rechaza reservas con anticipación menor a 15 minutos', () => {
    const nowAnt = new Date('2026-01-05T11:05:00Z'); // 08:05 local
    const startAt = new Date(
      nowAnt.getTime() + (MIN_ANTICIPATION_MINUTES - 5) * 60_000,
    ); // 08:15 local
    expect(() =>
      assertBusinessRules(
        startAt,
        new Date(startAt.getTime() + 3600_000),
        nowAnt,
      ),
    ).toThrow(
      `La reserva debe comenzar al menos ${MIN_ANTICIPATION_MINUTES} minutos en el futuro`,
    );
  });

  it('acepta reservas con anticipación exacta de 15 minutos', () => {
    const nowAnt = new Date('2026-01-05T11:00:00Z'); // 08:00 local
    const startAt = new Date(
      nowAnt.getTime() + MIN_ANTICIPATION_MINUTES * 60_000,
    ); // 08:15 local
    expect(() =>
      assertBusinessRules(
        startAt,
        new Date(startAt.getTime() + 3600_000),
        nowAnt,
      ),
    ).not.toThrow();
  });

  it('rechaza duración mayor a 4 horas (hora local)', () => {
    // 08:00 → 12:15 local = 4h15
    expect(() =>
      assertBusinessRules(mondayAt('11:00:00'), mondayAt('15:15:00'), now),
    ).toThrow(`La duración máxima es de ${MAX_DURATION_MINUTES / 60} horas`);
  });

  it('acepta duración exacta de 4 horas', () => {
    expect(() =>
      assertBusinessRules(mondayAt('11:00:00'), mondayAt('15:00:00'), now),
    ).not.toThrow();
  });

  it('rechaza reservas fuera del horario hábil (antes de las 08:00 local)', () => {
    // 07:30 → 08:00 local (válido en UTC si alguien validara mal la zona: 10:30Z está fuera de 08-19 UTC)
    expect(() =>
      assertBusinessRules(mondayAt('10:30:00'), mondayAt('11:00:00'), now),
    ).toThrow('El horario hábil comienza a las 8:00');
  });

  it('rechaza reservas que terminan después de las 19:00 local', () => {
    // 17:00 → 19:15 local
    expect(() =>
      assertBusinessRules(mondayAt('20:00:00'), mondayAt('22:15:00'), now),
    ).toThrow('El horario hábil termina a las 19:00');
  });

  it('acepta una reserva que termina exactamente a las 19:00 local (22:00 UTC)', () => {
    // 15:00 → 19:00 local (4h)
    expect(() =>
      assertBusinessRules(mondayAt('18:00:00'), mondayAt('22:00:00'), now),
    ).not.toThrow();
  });

  it('rechaza reservas en fin de semana', () => {
    // Sábado 2026-01-10 09:00-10:00 local = 12:00-13:00 UTC
    expect(() =>
      assertBusinessRules(
        new Date('2026-01-10T12:00:00Z'),
        new Date('2026-01-10T13:00:00Z'),
        now,
      ),
    ).toThrow('El horario hábil es de lunes a viernes');
  });

  it('rechaza reservas que cruzan la medianoche (defensa en profundidad)', () => {
    // Lunes 19:00 local (22:00Z) → Martes 01:00 local (04:00Z)
    expect(() =>
      assertBusinessRules(
        new Date('2026-01-05T22:00:00Z'),
        new Date('2026-01-06T04:00:00Z'),
        now,
      ),
    ).toThrow(BusinessRuleViolationError);
  });

  describe('zona horaria según temporada (el borde DST de Chile)', () => {
    // Lunes 2026-04-06: primera semana tras el fin del DST (UTC-4).
    // 08:00 local = 12:00 UTC. Una validación con offset fijo o en UTC la movería 1 hora.
    const aprilAt = (localTime: string) => new Date(`2026-04-06T${localTime}Z`);
    // Lunes 2026-09-07: DST activo (UTC-3). 08:00 local = 11:00 UTC.
    const septAt = (localTime: string) => new Date(`2026-09-07T${localTime}Z`);

    it('aplica UTC-4 en abril: 08:00 local = 12:00 UTC es aceptada', () => {
      const nowApr = new Date('2026-04-06T10:00:00Z'); // 06:00 local
      expect(() =>
        assertBusinessRules(aprilAt('12:00:00'), aprilAt('16:00:00'), nowApr),
      ).not.toThrow();
    });

    it('aplica UTC-4 en abril: 07:00 local (11:00 UTC) es rechazada', () => {
      const nowApr = new Date('2026-04-06T10:00:00Z');
      expect(() =>
        assertBusinessRules(aprilAt('11:00:00'), aprilAt('12:00:00'), nowApr),
      ).toThrow('El horario hábil comienza a las 8:00');
    });

    it('aplica UTC-3 en septiembre (DST): 08:00 local = 11:00 UTC es aceptada', () => {
      const nowSep = new Date('2026-09-07T10:00:00Z'); // 07:00 local
      expect(() =>
        assertBusinessRules(septAt('11:00:00'), septAt('15:00:00'), nowSep),
      ).not.toThrow();
    });

    it('aplica UTC-3 en septiembre (DST): 07:00 local (10:00 UTC) es rechazada', () => {
      const nowSep = new Date('2026-09-07T10:00:00Z');
      // 07:30 local = 10:30 UTC (futuro, slot válido, pero antes del horario hábil)
      expect(() =>
        assertBusinessRules(septAt('10:30:00'), septAt('11:00:00'), nowSep),
      ).toThrow('El horario hábil comienza a las 8:00');
    });

    it('mide la duración en hora local: 4h locales válidas, 4h15 rechazadas', () => {
      const nowApr = new Date('2026-04-06T10:00:00Z');
      expect(() =>
        assertBusinessRules(aprilAt('12:00:00'), aprilAt('16:00:00'), nowApr),
      ).not.toThrow();
      expect(() =>
        assertBusinessRules(aprilAt('12:00:00'), aprilAt('16:15:00'), nowApr),
      ).toThrow(`La duración máxima es de ${MAX_DURATION_MINUTES / 60} horas`);
    });
  });
});

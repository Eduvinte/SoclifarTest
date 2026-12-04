import { Inject, Injectable } from '@nestjs/common';
import { toZonedTime } from 'date-fns-tz';
import { differenceInMinutes } from 'date-fns';
import {
  RESOURCE_REPOSITORY,
  ResourceRepositoryPort,
} from '../../../resources/domain/resource-repository.interface';
import {
  RESERVATION_REPOSITORY,
  ReservationRepositoryPort,
} from '../../../reservations/domain/reservation-repository.interface';
import {
  BUSINESS_END_HOUR,
  BUSINESS_START_HOUR,
  RESERVATION_TZ,
} from '../../../reservations/domain/business-rules';

interface ConfirmedRow {
  resourceId: string;
  startAt: Date;
  endAt: Date;
}

export interface UtilizationResult {
  from: Date;
  to: Date;
  totals: {
    reservations: number;
    reservedMinutes: number;
    businessMinutes: number;
    utilizationPercent: number;
  };
  byType: {
    type: string;
    reservations: number;
    reservedMinutes: number;
  }[];
  topResources: {
    id: string;
    name: string;
    type: string;
    reservations: number;
    reservedMinutes: number;
    utilizationPercent: number;
  }[];
}

@Injectable()
export class GetUtilizationUseCase {
  constructor(
    @Inject(RESOURCE_REPOSITORY)
    private readonly resources: ResourceRepositoryPort,
    @Inject(RESERVATION_REPOSITORY)
    private readonly reservations: ReservationRepositoryPort,
  ) {}

  async execute(from: Date, to: Date): Promise<UtilizationResult> {
    const activeResources = await this.resources.findActive();
    const confirmed = await this.reservations.findConfirmedInRange(from, to);

    const businessMinutes = this.businessMinutesBetween(from, to);

    const stats = new Map<
      string,
      { reservations: number; reservedMinutes: number }
    >();
    const byType = new Map<
      string,
      { reservations: number; reservedMinutes: number }
    >();

    for (const row of confirmed) {
      const clippedStart = row.startAt < from ? from : row.startAt;
      const clippedEnd = row.endAt > to ? to : row.endAt;
      const minutes = Math.max(
        0,
        differenceInMinutes(clippedEnd, clippedStart),
      );

      const resourceStat = stats.get(row.resourceId) ?? {
        reservations: 0,
        reservedMinutes: 0,
      };
      resourceStat.reservations += 1;
      resourceStat.reservedMinutes += minutes;
      stats.set(row.resourceId, resourceStat);
    }

    const topResources = activeResources
      .map((resource) => {
        const stat = stats.get(resource.id) ?? {
          reservations: 0,
          reservedMinutes: 0,
        };
        const typeStat = byType.get(resource.type) ?? {
          reservations: 0,
          reservedMinutes: 0,
        };
        typeStat.reservations += stat.reservations;
        typeStat.reservedMinutes += stat.reservedMinutes;
        byType.set(resource.type, typeStat);

        return {
          id: resource.id,
          name: resource.name,
          type: resource.type,
          reservations: stat.reservations,
          reservedMinutes: stat.reservedMinutes,
          utilizationPercent: this.percent(
            stat.reservedMinutes,
            businessMinutes,
          ),
        };
      })
      .sort((a, b) => b.reservedMinutes - a.reservedMinutes);

    const totalReservedMinutes = topResources.reduce(
      (sum, r) => sum + r.reservedMinutes,
      0,
    );

    return {
      from,
      to,
      totals: {
        reservations: confirmed.length,
        reservedMinutes: totalReservedMinutes,
        businessMinutes,
        utilizationPercent: this.percent(totalReservedMinutes, businessMinutes),
      },
      byType: [...byType.entries()].map(([type, stat]) => ({
        type,
        reservations: stat.reservations,
        reservedMinutes: stat.reservedMinutes,
      })),
      topResources,
    };
  }

  /**
   * Minutos hábiles totales en el rango [from, to] en hora local de la sede.
   * La capacidad no depende de cuántos recursos haya: es por recurso.
   */
  private businessMinutesBetween(from: Date, to: Date): number {
    const total = (BUSINESS_END_HOUR - BUSINESS_START_HOUR) * 60;
    let minutes = 0;
    const cursor = toZonedTime(from, RESERVATION_TZ);
    const endLocal = toZonedTime(to, RESERVATION_TZ);
    const cursorDate = new Date(
      cursor.getFullYear(),
      cursor.getMonth(),
      cursor.getDate(),
    );
    const endDate = new Date(
      endLocal.getFullYear(),
      endLocal.getMonth(),
      endLocal.getDate(),
    );

    while (cursorDate.getTime() <= endDate.getTime()) {
      const day = cursorDate.getDay();
      if (day !== 0 && day !== 6) {
        minutes += total;
      }
      cursorDate.setDate(cursorDate.getDate() + 1);
    }
    return minutes;
  }

  private percent(part: number, whole: number): number {
    if (whole <= 0) {
      return 0;
    }
    return Math.round((part / whole) * 1000) / 10;
  }
}

export type { ConfirmedRow };

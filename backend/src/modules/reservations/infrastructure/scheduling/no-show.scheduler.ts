import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { MarkNoShowsUseCase } from '../../application/use-cases/mark-no-shows.use-case';
import { CHECK_IN_ENABLED } from '../../domain/check-in-policy';

@Injectable()
export class NoShowScheduler {
  private readonly logger = new Logger(NoShowScheduler.name);

  constructor(
    private readonly markNoShows: MarkNoShowsUseCase,
    @Inject(CHECK_IN_ENABLED) private readonly enabled: boolean,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async run(): Promise<void> {
    if (!this.enabled) {
      return;
    }
    const count = await this.markNoShows.execute();
    if (count > 0) {
      this.logger.log(`${count} reserva(s) marcada(s) como no-show`);
    }
  }
}

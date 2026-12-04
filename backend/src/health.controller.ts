import { Controller, Get } from '@nestjs/common';
import { Public } from './modules/auth/presentation/decorators';
import { PrismaService } from './shared/infrastructure/prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async check() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok' };
  }
}

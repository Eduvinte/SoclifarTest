import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CustomOrigin } from '@nestjs/common/interfaces/external/cors-options.interface';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { DomainErrorFilter } from './shared/infrastructure/http/domain-error.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
  app.useGlobalFilters(new DomainErrorFilter());

  const configuredOrigins = config.get<string>(
    'CORS_ORIGINS',
    config.get<string>('CORS_ORIGIN', 'http://localhost:3000'),
  );
  const allowedOrigins = configuredOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const corsOrigin: CustomOrigin = (requestOrigin, callback) => {
    // Requests without Origin include health checks and server-to-server calls.
    const isAllowed = !requestOrigin || allowedOrigins.includes(requestOrigin);
    callback(null, isAllowed);
  };

  app.enableCors({
    origin: corsOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  const port = Number(config.get<string>('PORT', '4000'));
  await app.listen(port);
  console.log(`API disponible en http://localhost:${port}`);
}
void bootstrap();

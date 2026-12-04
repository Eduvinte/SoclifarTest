import { defineRailway, github, postgres, project, service } from "railway/iac";

export default defineRailway((ctx) => {
  const database = postgres("postgres");

  const api = service("backend-api", {
    source: github("Eduvinte/SoclifarTest", { branch: "main" }),
    build: "npm ci && npm run db:generate && npm run build -w backend",
    start: "npm run start:prod -w backend",
    preDeploy: "npm run db:migrate",
    healthcheck: "/health",
    healthcheckTimeout: 120,
    env: {
      DATABASE_URL: database.env.DATABASE_URL,
      NODE_ENV: "production",
      JWT_SECRET: ctx.shared.JWT_SECRET,
      JWT_ACCESS_TTL: "900",
      JWT_REFRESH_TTL_DAYS: "7",
      CORS_ORIGINS: ctx.shared.FRONTEND_ORIGIN,
    },
  });

  return project("soclifar", {
    resources: [database, api],
  });
});

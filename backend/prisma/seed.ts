import { PrismaClient, ResourceType, Role } from '@prisma/client';
import { hashSync } from 'bcryptjs';

const prisma = new PrismaClient();

const BCRYPT_COST = 12;

async function main() {
  const admin = await prisma.user.upsert({
    where: { email: 'admin@demo.cl' },
    update: {},
    create: {
      name: 'Admin Demo',
      email: 'admin@demo.cl',
      passwordHash: hashSync('Admin123!', BCRYPT_COST),
      role: Role.ADMIN,
    },
  });

  const user = await prisma.user.upsert({
    where: { email: 'user@demo.cl' },
    update: {},
    create: {
      name: 'Usuario Demo',
      email: 'user@demo.cl',
      passwordHash: hashSync('User123!', BCRYPT_COST),
      role: Role.USER,
    },
  });

  const resources = [
    {
      name: 'Sala Reuniones Norte',
      type: ResourceType.MEETING_ROOM,
      site: 'Santiago',
      description: 'Sala para 8 personas, piso 3',
    },
    {
      name: 'Sala Reuniones Sur',
      type: ResourceType.MEETING_ROOM,
      site: 'Santiago',
      description: 'Sala para 4 personas, piso 2',
    },
    {
      name: 'Sala Capacitación',
      type: ResourceType.MEETING_ROOM,
      site: 'Santiago',
      description: 'Auditorio para 20 personas',
    },
    {
      name: 'Proyector Epson 4K',
      type: ResourceType.AV_EQUIPMENT,
      site: 'Santiago',
      description: 'Proyector portátil con cable HDMI',
    },
    {
      name: 'TV 65" móvil',
      type: ResourceType.AV_EQUIPMENT,
      site: 'Santiago',
      description: 'Pantalla móvil con ruedas',
    },
    {
      name: 'Estacionamiento Visita 1',
      type: ResourceType.VISITOR_PARKING,
      site: 'Santiago',
      description: 'Estacionamiento subterráneo, nivel -1',
    },
    {
      name: 'Estacionamiento Visita 2',
      type: ResourceType.VISITOR_PARKING,
      site: 'Santiago',
      description: 'Estacionamiento subterráneo, nivel -1',
    },
  ];

  for (const resource of resources) {
    const existing = await prisma.resource.findFirst({ where: { name: resource.name } });
    if (!existing) {
      await prisma.resource.create({ data: resource });
    }
  }

  console.log(`Seed completado: admin=${admin.email}, user=${user.email}, ${resources.length} recursos`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

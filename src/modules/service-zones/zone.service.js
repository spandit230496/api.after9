import { prisma } from '../../config/db.js';
import { calculateDistanceKm } from '../../utils/geo.js';
import { isCurrentlyOperating } from '../../utils/operatingHours.js';

export class ServiceZoneService {
  static async checkServiceability(lat, lng) {
    const zones = await prisma.serviceZone.findMany({
      where: { isActive: true },
      include: { city: true },
    });

    let matchedZone = null;
    let minDistance = Infinity;

    for (const zone of zones) {
      const dist = calculateDistanceKm(lat, lng, zone.centerLat, zone.centerLng);
      if (dist <= zone.radiusKm && dist < minDistance) {
        minDistance = dist;
        matchedZone = zone;
      }
    }

    if (!matchedZone) {
      return {
        serviceable: false,
        currentlyOpen: false,
        message: 'Location is currently outside our night delivery zones in Greater Noida.',
        operatingHours: {
          start: '21:00',
          end: '06:00',
        },
      };
    }

    const currentlyOpen = isCurrentlyOperating(
      matchedZone.operatingStart,
      matchedZone.operatingEnd
    );

    return {
      serviceable: true,
      currentlyOpen,
      serviceZone: {
        id: matchedZone.id,
        name: matchedZone.name,
        slug: matchedZone.slug,
        city: matchedZone.city.name,
      },
      distanceKm: Math.round(minDistance * 100) / 100,
      operatingHours: {
        start: matchedZone.operatingStart,
        end: matchedZone.operatingEnd,
      },
    };
  }

  static async listZones() {
    return await prisma.serviceZone.findMany({
      where: { isActive: true },
      include: { city: true },
    });
  }

  static async createZone(data) {
    let city = await prisma.city.findFirst().catch(() => null);
    if (!city) {
      city = await prisma.city.create({
        data: {
          name: 'Greater Noida',
          slug: 'greater-noida',
          state: 'Uttar Pradesh',
          isActive: true,
        },
      }).catch(() => null);
    }

    const name = data.name || 'New Service Zone';
    let slug = data.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    if (!slug) slug = `zone-${Date.now()}`;

    const existing = await prisma.serviceZone.findUnique({ where: { slug } }).catch(() => null);
    if (existing) {
      slug = `${slug}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    return await prisma.serviceZone.create({
      data: {
        cityId: data.cityId || city?.id || `city-${Date.now()}`,
        name,
        slug,
        centerLat: parseFloat(data.centerLat || data.lat || 28.4744),
        centerLng: parseFloat(data.centerLng || data.lng || 77.504),
        radiusKm: parseFloat(data.radiusKm || data.radius || 10.0),
        operatingStart: data.operatingStart || '21:00',
        operatingEnd: data.operatingEnd || '06:00',
        isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
      },
    });
  }
}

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
}

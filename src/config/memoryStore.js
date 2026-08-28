// In-Memory Database Store - 100% Clean Blank State
// All collections start completely empty ready for real user creation.

export const memoryStore = {
  cities: [
    {
      id: 'city-1',
      name: 'Greater Noida',
      slug: 'greater-noida',
      state: 'Uttar Pradesh',
      isActive: true,
    },
  ],

  serviceZones: [
    {
      id: 'zone-1',
      cityId: 'city-1',
      name: 'Knowledge Park & Pari Chowk (Zone 1)',
      slug: 'gn-knowledge-park-pari-chowk',
      centerLat: 28.4744,
      centerLng: 77.504,
      radiusKm: 12.0,
      operatingStart: '21:00',
      operatingEnd: '06:00',
      isActive: true,
    },
    {
      id: 'zone-2',
      cityId: 'city-1',
      name: 'Alpha & Gamma Sectors (Zone 2)',
      slug: 'gn-alpha-gamma',
      centerLat: 28.467,
      centerLng: 77.513,
      radiusKm: 10.0,
      operatingStart: '21:00',
      operatingEnd: '06:00',
      isActive: true,
    },
  ],

  categories: [],
  products: [],
  coupons: [],
  users: [],
  orders: [],
  riders: [],
};

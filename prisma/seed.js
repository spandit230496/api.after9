import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌙 Seeding AFTER 9 Database with Greater Noida night-commerce catalog...');

  // 1. Clean existing records (in reverse dependency order)
  await prisma.inspectionItem.deleteMany();
  await prisma.inspection.deleteMany();
  await prisma.deliveryAssignment.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.coupon.deleteMany();
  await prisma.address.deleteMany();
  await prisma.device.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.serviceZone.deleteMany();
  await prisma.city.deleteMany();

  // 2. Seed City & Service Zones (Greater Noida)
  const gnCity = await prisma.city.create({
    data: {
      name: 'Greater Noida',
      slug: 'greater-noida',
      state: 'Uttar Pradesh',
      isActive: true,
    },
  });

  const zoneKnowledgePark = await prisma.serviceZone.create({
    data: {
      cityId: gnCity.id,
      name: 'Knowledge Park & Pari Chowk (Zone 1)',
      slug: 'gn-knowledge-park-pari-chowk',
      centerLat: 28.4744,
      centerLng: 77.5040,
      radiusKm: 12.0,
      operatingStart: '21:00',
      operatingEnd: '06:00',
      isActive: true,
    },
  });

  const zoneAlphaGamma = await prisma.serviceZone.create({
    data: {
      cityId: gnCity.id,
      name: 'Alpha & Gamma Sectors (Zone 2)',
      slug: 'gn-alpha-gamma',
      centerLat: 28.4670,
      centerLng: 77.5130,
      radiusKm: 10.0,
      operatingStart: '21:00',
      operatingEnd: '06:00',
      isActive: true,
    },
  });

  // 3. Seed Users (Admin, Delivery Partners, Customers)
  const adminUser = await prisma.user.create({
    data: {
      phone: '+919999900001',
      name: 'AFTER 9 Admin',
      email: 'admin@after9.delivery',
      role: 'ADMIN',
      isActive: true,
    },
  });

  const rider1 = await prisma.user.create({
    data: {
      phone: '+919999900002',
      name: 'Ravi Kumar (Speed Rider)',
      email: 'rider1@after9.delivery',
      role: 'DELIVERY_PARTNER',
      isActive: true,
    },
  });

  const rider2 = await prisma.user.create({
    data: {
      phone: '+919999900003',
      name: 'Amit Sharma (Night Courier)',
      email: 'rider2@after9.delivery',
      role: 'DELIVERY_PARTNER',
      isActive: true,
    },
  });

  const demoCustomer = await prisma.user.create({
    data: {
      phone: '+919876543210',
      name: 'Aman Verma',
      email: 'aman@example.com',
      role: 'CUSTOMER',
      isActive: true,
    },
  });

  // Default address for customer
  const customerAddress = await prisma.address.create({
    data: {
      userId: demoCustomer.id,
      label: 'Hostel / Flat',
      addressLine1: 'Room 402, Block B, Sharda University Hostel',
      addressLine2: 'Knowledge Park III',
      landmark: 'Near Gate 4',
      city: 'Greater Noida',
      pincode: '201310',
      latitude: 28.4735,
      longitude: 77.4980,
      isDefault: true,
    },
  });

  // 4. Seed Categories
  const catMunchies = await prisma.category.create({
    data: {
      name: 'Midnight Cravings',
      slug: 'midnight-cravings',
      description: 'Crispy snacks, nachos, dips, and midnight popcorn',
      imageUrl: 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=500&auto=format&fit=crop&q=60',
      displayOrder: 1,
      isActive: true,
    },
  });

  const catBrews = await prisma.category.create({
    data: {
      name: 'Hot Brews & Chai',
      slug: 'hot-brews-chai',
      description: 'Steaming ginger tea, instant coffee, hot chocolate',
      imageUrl: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=500&auto=format&fit=crop&q=60',
      displayOrder: 2,
      isActive: true,
    },
  });

  const catMeals = await prisma.category.create({
    data: {
      name: 'Quick Meals & Maggi',
      slug: 'quick-meals-maggi',
      description: '2-minute Maggi, cup noodles, ready-to-eat biryani',
      imageUrl: 'https://images.unsplash.com/photo-1612927601601-6638404737ce?w=500&auto=format&fit=crop&q=60',
      displayOrder: 3,
      isActive: true,
    },
  });

  const catDrinks = await prisma.category.create({
    data: {
      name: 'Chillers & Energy',
      slug: 'chillers-energy',
      description: 'Red Bull, Monster, cold soda, and tonic waters',
      imageUrl: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=60',
      displayOrder: 4,
      isActive: true,
    },
  });

  const catSweets = await prisma.category.create({
    data: {
      name: 'Sweet Tooth',
      slug: 'sweet-tooth',
      description: 'Chocolates, brownies, late-night ice cream tubs',
      imageUrl: 'https://images.unsplash.com/photo-1549007994-cb92caebd54b?w=500&auto=format&fit=crop&q=60',
      displayOrder: 5,
      isActive: true,
    },
  });

  const catEssentials = await prisma.category.create({
    data: {
      name: 'Night Essentials',
      slug: 'night-essentials',
      description: 'Pain relief, eye drops, condoms, chargers & vapes',
      imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=500&auto=format&fit=crop&q=60',
      displayOrder: 6,
      isActive: true,
    },
  });

  // 5. Seed Products and Variants
  const productsData = [
    {
      categoryId: catMunchies.id,
      title: 'Doritos Cheese Supreme Nachos',
      slug: 'doritos-cheese-supreme-nachos',
      description: 'Loaded crunchy nacho chips paired for midnight gaming and study sessions.',
      imageUrl: 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=500&auto=format&fit=crop&q=60',
      isNightDrop: false,
      isFeatured: true,
      variants: [
        { sku: 'DOR-CHEESE-75G', title: '75g Pack', unit: '75g', mrp: 50, price: 45, qty: 50 },
        { sku: 'DOR-CHEESE-150G', title: '150g Mega Party Pack', unit: '150g', mrp: 99, price: 89, qty: 35 },
      ],
    },
    {
      categoryId: catMunchies.id,
      title: 'Lays Magic Masala Chips',
      slug: 'lays-magic-masala-chips',
      description: 'Classic spicy potato chips for all-night binge watching.',
      imageUrl: 'https://images.unsplash.com/photo-1527018607636-050511173bb4?w=500&auto=format&fit=crop&q=60',
      isNightDrop: false,
      isFeatured: true,
      variants: [
        { sku: 'LAYS-MM-50G', title: '50g Pack', unit: '50g', mrp: 20, price: 20, qty: 100 },
        { sku: 'LAYS-MM-90G', title: '90g Large Pack', unit: '90g', mrp: 40, price: 38, qty: 60 },
      ],
    },
    {
      categoryId: catMeals.id,
      title: 'Maggi 2-Minute Special Masala Noodles (Pack of 4)',
      slug: 'maggi-special-masala-pack4',
      description: 'The undisputed king of midnight hostel meals with authentic blend of 20 spices.',
      imageUrl: 'https://images.unsplash.com/photo-1612927601601-6638404737ce?w=500&auto=format&fit=crop&q=60',
      isNightDrop: true,
      isFeatured: true,
      variants: [
        { sku: 'MAGGI-SPEC-4P', title: '4-in-1 Family Pack', unit: '280g', mrp: 70, price: 65, qty: 80 },
      ],
    },
    {
      categoryId: catMeals.id,
      title: 'Nissin Cup Noodles Spicy Veggie',
      slug: 'nissin-cup-noodles-spicy-veggie',
      description: 'Just add boiling water! Ready in 3 minutes with fork included inside.',
      imageUrl: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=500&auto=format&fit=crop&q=60',
      isNightDrop: false,
      isFeatured: true,
      variants: [
        { sku: 'NISSIN-CUP-70G', title: 'Single Bowl 70g', unit: '70g', mrp: 50, price: 45, qty: 60 },
      ],
    },
    {
      categoryId: catDrinks.id,
      title: 'Red Bull Energy Drink (Can)',
      slug: 'red-bull-energy-drink',
      description: 'Vitalizes body and mind for exam preparation and late night deadlines.',
      imageUrl: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=60',
      isNightDrop: false,
      isFeatured: true,
      variants: [
        { sku: 'REDBULL-250ML', title: '250ml Regular Can', unit: '250ml', mrp: 125, price: 119, qty: 120 },
        { sku: 'REDBULL-SF-250ML', title: '250ml Sugarfree Can', unit: '250ml', mrp: 125, price: 119, qty: 45 },
      ],
    },
    {
      categoryId: catDrinks.id,
      title: 'Coca-Cola Zero Sugar Chilled Bottle',
      slug: 'coca-cola-zero-chilled-bottle',
      description: 'Crisp, chilled cola with zero calories and maximum taste.',
      imageUrl: 'https://images.unsplash.com/photo-1554866585-cd94860890b7?w=500&auto=format&fit=crop&q=60',
      isNightDrop: false,
      isFeatured: false,
      variants: [
        { sku: 'COKE-ZERO-750ML', title: '750ml Pet Bottle', unit: '750ml', mrp: 40, price: 38, qty: 75 },
      ],
    },
    {
      categoryId: catSweets.id,
      title: 'Nutella Hazelnut Spread Tub',
      slug: 'nutella-hazelnut-spread-tub',
      description: 'Rich chocolate hazelnut spread for midnight toast and spoonfuls.',
      imageUrl: 'https://images.unsplash.com/photo-1549007994-cb92caebd54b?w=500&auto=format&fit=crop&q=60',
      isNightDrop: true,
      isFeatured: true,
      variants: [
        { sku: 'NUTELLA-350G', title: '350g Glass Jar', unit: '350g', mrp: 350, price: 310, qty: 30 },
      ],
    },
    {
      categoryId: catSweets.id,
      title: 'Cadbury Dairy Milk Silk Roasted Almond',
      slug: 'cadbury-silk-roasted-almond',
      description: 'Velvety smooth chocolate with crunchy whole roasted almonds.',
      imageUrl: 'https://images.unsplash.com/photo-1587132137056-bfbf0166836e?w=500&auto=format&fit=crop&q=60',
      isNightDrop: false,
      isFeatured: true,
      variants: [
        { sku: 'CAD-SILK-ALM-143G', title: '143g Bar', unit: '143g', mrp: 185, price: 170, qty: 40 },
      ],
    },
    {
      categoryId: catEssentials.id,
      title: 'Durex Mutual Climax Condoms (Pack of 10)',
      slug: 'durex-mutual-climax-pack-10',
      description: 'Discreet and express delivery with ribbed and dotted texture.',
      imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=500&auto=format&fit=crop&q=60',
      isNightDrop: false,
      isFeatured: true,
      variants: [
        { sku: 'DUREX-MUT-10', title: '10 Pack Box', unit: '10 Units', mrp: 290, price: 260, qty: 50 },
      ],
    },
  ];

  for (const p of productsData) {
    const product = await prisma.product.create({
      data: {
        categoryId: p.categoryId,
        title: p.title,
        slug: p.slug,
        description: p.description,
        imageUrl: p.imageUrl,
        images: [p.imageUrl],
        isNightDrop: p.isNightDrop,
        isFeatured: p.isFeatured,
        isActive: true,
      },
    });

    for (const v of p.variants) {
      const variant = await prisma.productVariant.create({
        data: {
          productId: product.id,
          sku: v.sku,
          title: v.title,
          unit: v.unit,
          mrp: v.mrp,
          price: v.price,
          isActive: true,
        },
      });

      // Stock in Zone 1 (Knowledge Park)
      await prisma.inventory.create({
        data: {
          variantId: variant.id,
          serviceZoneId: zoneKnowledgePark.id,
          quantity: v.qty,
          reservedQuantity: 0,
        },
      });

      // Stock in Zone 2 (Alpha & Gamma)
      await prisma.inventory.create({
        data: {
          variantId: variant.id,
          serviceZoneId: zoneAlphaGamma.id,
          quantity: Math.floor(v.qty * 0.7),
          reservedQuantity: 0,
        },
      });
    }
  }

  // 6. Seed Coupons
  await prisma.coupon.createMany({
    data: [
      {
        code: 'AFTER9',
        description: 'Get 20% OFF on all midnight orders above Rs 199',
        discountType: 'PERCENTAGE',
        discountValue: 20,
        minOrderAmount: 199,
        maxDiscount: 100,
        isActive: true,
      },
      {
        code: 'NIGHTOWL',
        description: 'Flat Rs 50 OFF on orders above Rs 299',
        discountType: 'FLAT',
        discountValue: 50,
        minOrderAmount: 299,
        isActive: true,
      },
      {
        code: 'FREEDEL',
        description: 'Free Night Delivery on your order',
        discountType: 'FLAT',
        discountValue: 29,
        minOrderAmount: 99,
        isActive: true,
      },
    ],
  });

  console.log('✅ AFTER 9 Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

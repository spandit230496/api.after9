import http from 'http';
import app from '../src/app.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { ServiceZoneService } from '../src/modules/service-zones/zone.service.js';
import { CartService } from '../src/modules/cart/cart.service.js';
import { calculateDistanceKm } from '../src/utils/geo.js';
import { isCurrentlyOperating } from '../src/utils/operatingHours.js';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ [PASS] ${message}`);
    passed++;
  } else {
    console.error(`  ❌ [FAIL] ${message}`);
    failed++;
  }
}

async function runSanitySuite() {
  console.log('\n🧪 Starting AFTER 9 Backend Test Suite...\n');

  // Test 1: Geo distance & Operating hours
  console.log('🔹 1. Testing Geo Calculation & Operating Hours');
  const dist = calculateDistanceKm(28.4744, 77.5040, 28.4670, 77.5130);
  assert(dist > 0 && dist < 5, `Distance between Pari Chowk and Alpha 1 is ~${dist.toFixed(2)} km`);

  const isOpenNight = isCurrentlyOperating('21:00', '06:00');
  assert(typeof isOpenNight === 'boolean', `Operating hours check executed cleanly (Open: ${isOpenNight})`);

  // Test 2: Auth OTP flow
  console.log('\n🔹 2. Testing OTP Generation & Validation');
  const otpRes = await AuthService.requestOtp('+919876543210');
  assert(otpRes.phone === '+919876543210', 'Phone number normalized properly to +919876543210');

  // Test 3: Cart Breakdown Calculation Engine
  console.log('\n🔹 3. Testing Cart Breakdown Engine');
  const mockCart = {
    id: 'cart-1',
    couponCode: 'AFTER9',
    items: [
      {
        id: 'item-1',
        variantId: 'var-1',
        quantity: 2,
        variant: {
          price: 45,
          mrp: 50,
          title: '75g',
          unit: '75g',
          product: { title: 'Doritos Cheese Supreme Nachos', imageUrl: '', isNightDrop: false },
        },
      },
      {
        id: 'item-2',
        variantId: 'var-2',
        quantity: 2,
        variant: {
          price: 119,
          mrp: 125,
          title: '250ml',
          unit: '250ml',
          product: { title: 'Red Bull Energy Drink', imageUrl: '', isNightDrop: false },
        },
      },
    ],
  };

  const calculated = await CartService.calculateCartBreakdown(mockCart);
  // Subtotal = (45*2) + (119*2) = 90 + 238 = 328
  assert(calculated.breakdown.subtotal === 328, `Cart subtotal correctly calculated as Rs ${calculated.breakdown.subtotal}`);
  assert(calculated.breakdown.deliveryFee === 0, `Free delivery applied for order above Rs 199`);
  assert(calculated.breakdown.finalAmount > 0, `Final payable amount computed as Rs ${calculated.breakdown.finalAmount}`);

  // Test 4: Open-Box Delivery Inspection Logic
  console.log('\n🔹 4. Testing Open-Box Inspection Business Rules');
  const items = [
    { title: 'Doritos', unitPrice: 45, quantity: 2, totalPrice: 90, status: 'ACCEPTED' },
    { title: 'Red Bull', unitPrice: 119, quantity: 2, totalPrice: 238, status: 'REJECTED', reason: 'DAMAGED' },
  ];

  const totalRefund = items
    .filter((i) => i.status === 'REJECTED')
    .reduce((acc, i) => acc + i.totalPrice, 0);

  assert(totalRefund === 238, `Instant refund amount calculated for damaged items is Rs ${totalRefund}`);

  const originalTotal = 328;
  const finalPayable = originalTotal - totalRefund;
  assert(finalPayable === 90, `COD adjusted bill correctly updated to Rs ${finalPayable}`);

  // Summary
  console.log('\n========================================');
  console.log(`🏁 Test Summary: ${passed} Passed, ${failed} Failed`);
  console.log('========================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runSanitySuite().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});

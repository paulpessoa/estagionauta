const Stripe = require('stripe');

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const liveKey = process.env.STRIPE_SECRET_KEY;
const stripe = new Stripe(liveKey);

const COSMONAUTA_PROD_ID = 'prod_UaZgShfeKyUAQH';

/**
 * The customer-facing promotion code is read from the environment instead of being
 * written here. Why: this repository is public, and a 100% off code committed to it
 * works for anyone who reads the file. Keep the real code only in your local .env
 * (or pass it inline), and rotate it in the Stripe dashboard if it ever leaks.
 */
const PROMO_CODE = (process.env.STRIPE_PROMO_CODE || '').trim().toUpperCase();

async function run() {
  if (!PROMO_CODE) {
    console.error('Set STRIPE_PROMO_CODE (e.g. STRIPE_PROMO_CODE=MYCODE node create_live_coupon.cjs). Aborting.');
    process.exit(1);
  }

  try {
    console.log('Creating live coupon restricted to product:', COSMONAUTA_PROD_ID);
    
    // Create Coupon
    const coupon = await stripe.coupons.create({
      percent_off: 100,
      duration: 'once',
      applies_to: {
        products: [COSMONAUTA_PROD_ID],
      },
      name: 'Cosmonauta Avulso 100% OFF',
    });

    console.log('Successfully created coupon:', coupon.id);

    // Create Promotion Code
    console.log('Creating promotion code from STRIPE_PROMO_CODE...');
    const promoCode = await stripe.promotionCodes.create({
      coupon: coupon.id,
      code: PROMO_CODE,
    });

    console.log('Successfully created Promotion Code:', promoCode.code, 'with ID:', promoCode.id);
  } catch (err) {
    console.error('Error creating Stripe assets:', err.message);
  }
}

run();

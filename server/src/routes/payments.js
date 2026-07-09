const express = require('express');
const router = express.Router();
const Stripe = require('stripe');
const { protect } = require('../middleware/auth');
const { Payment } = require('../models');
const User = require('../models/User');
const emailService = require('../services/email');
const logger = require('../config/logger');

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

const PLANS = {
  pro: {
    name: 'Pro',
    priceId: process.env.STRIPE_PRO_PRICE_ID || 'price_pro_monthly',
    amount: 900, // $9/month in cents
    features: ['Unlimited boards', '50GB storage', 'Priority support'],
  },
  team: {
    name: 'Team',
    priceId: process.env.STRIPE_TEAM_PRICE_ID || 'price_team_monthly',
    amount: 2900, // $29/month in cents
    features: ['Everything in Pro', 'Up to 25 team members', 'Admin dashboard', 'SSO'],
  },
};

// ── Stripe: Create Checkout Session ──────────────────────────────────────────
router.post('/create-checkout-session', protect, async (req, res) => {
  const { plan, coupon } = req.body;
  const planData = PLANS[plan];
  if (!planData) return res.status(400).json({ error: 'Invalid plan.' });

  // Get or create Stripe customer
  let stripeCustomerId = req.user.subscription?.stripeCustomerId;
  if (!stripeCustomerId) {
    const customer = await stripe.customers.create({
      email: req.user.email,
      name: req.user.name,
      metadata: { userId: req.user._id.toString() },
    });
    stripeCustomerId = customer.id;
    await User.findByIdAndUpdate(req.user._id, {
      'subscription.stripeCustomerId': stripeCustomerId,
    });
  }

  const sessionParams = {
    customer: stripeCustomerId,
    payment_method_types: ['card'],
    line_items: [{
      price: planData.priceId,
      quantity: 1,
    }],
    mode: 'subscription',
    success_url: `${process.env.CLIENT_URL}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${process.env.CLIENT_URL}/checkout/cancel`,
    metadata: { userId: req.user._id.toString(), plan },
    subscription_data: {
      metadata: { userId: req.user._id.toString(), plan },
    },
    allow_promotion_codes: true,
  };

  if (coupon) sessionParams.discounts = [{ coupon }];

  const session = await stripe.checkout.sessions.create(sessionParams);
  res.json({ sessionId: session.id, url: session.url });
});

// ── Stripe: Webhook ───────────────────────────────────────────────────────────
router.post('/webhooks/stripe',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const sig = req.headers['stripe-signature'];
    let event;

    try {
      event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
      logger.error(`Stripe webhook signature failed: ${err.message}`);
      return res.status(400).json({ error: 'Webhook signature verification failed.' });
    }

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object;
        const { userId, plan } = session.metadata;
        const user = await User.findById(userId);
        if (!user) break;

        user.subscription.plan = plan;
        user.subscription.status = 'active';
        user.subscription.stripeSubscriptionId = session.subscription;
        await user.save();

        await Payment.create({
          user: userId,
          provider: 'stripe',
          type: 'subscription',
          status: 'succeeded',
          amount: PLANS[plan]?.amount || 0,
          plan,
          stripeSessionId: session.id,
        });

        await emailService.sendSubscriptionUpgradeEmail(user, plan);
        await emailService.sendPaymentReceiptEmail(user, {
          amount: PLANS[plan]?.amount || 0,
          currency: 'usd',
          plan,
        });
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object;
        const user = await User.findOne({ 'subscription.stripeSubscriptionId': subscription.id });
        if (!user) break;

        user.subscription.plan = 'free';
        user.subscription.status = 'cancelled';
        await user.save();

        await emailService.sendSubscriptionCancelledEmail(user);
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object;
        const user = await User.findOne({ 'subscription.stripeCustomerId': invoice.customer });
        if (user) {
          user.subscription.status = 'past_due';
          await user.save();
        }
        break;
      }
    }

    res.json({ received: true });
  }
);

// ── Stripe: Get Invoice History ───────────────────────────────────────────────
router.get('/invoices', protect, async (req, res) => {
  const payments = await Payment.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .limit(20);
  res.json({ payments });
});

// ── Stripe: Cancel Subscription ───────────────────────────────────────────────
router.post('/cancel-subscription', protect, async (req, res) => {
  const { stripeSubscriptionId } = req.user.subscription;
  if (!stripeSubscriptionId) return res.status(400).json({ error: 'No active subscription.' });

  await stripe.subscriptions.update(stripeSubscriptionId, {
    cancel_at_period_end: true,
  });

  await User.findByIdAndUpdate(req.user._id, {
    'subscription.cancelAtPeriodEnd': true,
  });

  await emailService.sendSubscriptionCancelledEmail(req.user);
  res.json({ message: 'Subscription will cancel at end of billing period.' });
});

// ── PayPal: Create Order ──────────────────────────────────────────────────────
router.post('/paypal/create-order', protect, async (req, res) => {
  const { plan } = req.body;
  const planData = PLANS[plan];
  if (!planData) return res.status(400).json({ error: 'Invalid plan.' });

  const accessToken = await getPayPalAccessToken();
  const response = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [{
        amount: {
          currency_code: 'USD',
          value: (planData.amount / 100).toFixed(2),
        },
        description: `CollabBoard ${planData.name} Plan`,
        custom_id: `${req.user._id}:${plan}`,
      }],
    }),
  });

  const order = await response.json();
  res.json({ orderId: order.id });
});

// ── PayPal: Capture Order ─────────────────────────────────────────────────────
router.post('/paypal/capture-order', protect, async (req, res) => {
  const { orderId } = req.body;
  const accessToken = await getPayPalAccessToken();

  const response = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders/${orderId}/capture`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const capture = await response.json();
  if (capture.status !== 'COMPLETED') {
    return res.status(400).json({ error: 'PayPal payment not completed.' });
  }

  const [userId, plan] = capture.purchase_units[0].custom_id.split(':');
  const user = await User.findById(userId);

  if (user) {
    user.subscription.plan = plan;
    user.subscription.status = 'active';
    user.subscription.paypalSubscriptionId = orderId;
    await user.save();

    await Payment.create({
      user: userId,
      provider: 'paypal',
      type: 'subscription',
      status: 'succeeded',
      amount: PLANS[plan]?.amount || 0,
      plan,
      paypalOrderId: orderId,
      paypalCaptureId: capture.id,
    });

    await emailService.sendSubscriptionUpgradeEmail(user, plan);
  }

  res.json({ message: 'Payment captured successfully.', capture });
});

// ── PayPal Helpers ────────────────────────────────────────────────────────────
const getPayPalBaseUrl = () =>
  process.env.PAYPAL_MODE === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';

const getPayPalAccessToken = async () => {
  const auth = Buffer.from(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`).toString('base64');
  const res = await fetch(`${getPayPalBaseUrl()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${auth}`,
    },
    body: 'grant_type=client_credentials',
  });
  const data = await res.json();
  return data.access_token;
};

module.exports = router;

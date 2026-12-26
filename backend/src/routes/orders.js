const express = require('express');
const { or } = require('@prisma/orm-postgres/orm-client');
const prisma = require('../lib/prisma');
const { requireAuth, logAudit } = require('../middleware/auth');
const { decryptField } = require('../lib/crypto');

const router = express.Router();

function decryptOrderParties(order) {
  if (!order) return order;
  return {
    ...order,
    ...(order.khanawal
      ? {
          khanawal: {
            ...order.khanawal,
            phone: decryptField(order.khanawal.phone),
          },
        }
      : {}),
    ...(order.customer
      ? {
          customer: {
            ...order.customer,
            ...(order.customer.phone !== undefined ? { phone: decryptField(order.customer.phone) } : {}),
            ...(order.customer.email !== undefined ? { email: decryptField(order.customer.email) } : {}),
          },
        }
      : {}),
  };
}

// POST /api/orders -> Create advance dine-in request (PENDING_VENDOR, no charge yet)
router.post('/', requireAuth, async (req, res) => {
  try {
    const {
      khanawalId,
      arrivalWindow,
      customizationNote = '',
      orderChannel = 'ADVANCE_WEB',
      items = [],
    } = req.body;

    if (!khanawalId || !arrivalWindow || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Khanaval, arrival window, and at least one menu item are required.' });
    }

    const khanawal = await prisma.orm.public.Khanawal
      .where((k) => or(k.id.eq(khanawalId), k.slug.eq(khanawalId)))
      .include('menuItems')
      .first();

    if (!khanawal || khanawal.status !== 'LIVE') {
      return res.status(404).json({ error: 'This Khanaval is not currently accepting orders.' });
    }

    const menuMap = new Map(khanawal.menuItems.map((m) => [m.id, m]));
    const normalizedItems = [];
    let totalAmount = 0;

    for (const entry of items) {
      const menuItem = menuMap.get(entry.menuItemId) || khanawal.menuItems.find((m) => m.name === entry.name);
      if (!menuItem || !menuItem.isAvailable) continue;
      const qty = Math.max(1, parseInt(entry.quantity, 10) || 1);
      totalAmount += menuItem.price * qty;
      normalizedItems.push({
        menuItemId: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: qty,
      });
    }

    if (normalizedItems.length === 0) {
      return res.status(400).json({ error: 'No available menu items selected.' });
    }

    const orderCode = `KHW-${Math.floor(1000 + Math.random() * 9000)}`;
    const expiresAt = new Date(Date.now() + 12 * 60 * 1000); // 12 min vendor response window

    const created = await prisma.transaction(async (tx) => {
      const order = await tx.orm.public.Order.create({
        orderCode,
        customerId: req.user.id,
        khanawalId: khanawal.id,
        status: 'PENDING_VENDOR',
        arrivalWindow,
        customizationNote,
        orderChannel,
        totalAmount,
        paymentStatus: 'UNPAID',
        expiresAt,
      });
      for (const item of normalizedItems) {
        await tx.orm.public.OrderItem.create({ ...item, orderId: order.id });
      }
      return order;
    });

    const order = await prisma.orm.public.Order
      .include('items')
      .include('khanawal', (k) => k.select('id', 'slug', 'name', 'area', 'address', 'phone', 'googleMapsUrl'))
      .first({ id: created.id });

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'ORDER_REQUESTED',
      entityType: 'ORDER',
      entityId: order.id,
      details: { orderCode, totalAmount, arrivalWindow, orderChannel },
    });

    res.status(201).json({ order: decryptOrderParties(order) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/orders/mine
router.get('/mine', requireAuth, async (req, res) => {
  try {
    const orders = await prisma.orm.public.Order
      .where({ customerId: req.user.id })
      .include('items')
      .include('khanawal', (k) => k.select('id', 'slug', 'name', 'area', 'address', 'phone', 'googleMapsUrl'))
      .include('reviews')
      .orderBy((o) => o.createdAt.desc())
      .all();
    res.json({ orders: orders.map(decryptOrderParties) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/orders/:id
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const order = await prisma.orm.public.Order
      .include('items')
      .include('khanawal')
      .include('reviews')
      .first({ id: req.params.id });
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    res.json({ order: decryptOrderParties(order) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/orders/:id/pay -> Only allowed when ACCEPTED
router.post('/:id/pay', requireAuth, async (req, res) => {
  try {
    const order = await prisma.orm.public.Order.first({ id: req.params.id });
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.status !== 'ACCEPTED') {
      return res.status(400).json({ error: `Payment is only allowed after vendor acceptance (current status: ${order.status}).` });
    }

    const paymentRef = `UPI-KHW-${Math.floor(10000 + Math.random() * 90000)}`;
    await prisma.orm.public.Order.where({ id: order.id }).update({
      status: 'PAID',
      paymentStatus: 'PAID',
      paymentRef,
      paidAt: new Date(),
    });

    const updated = await prisma.orm.public.Order
      .include('items')
      .include('khanawal', (k) => k.select('id', 'slug', 'name', 'area', 'address', 'phone', 'googleMapsUrl'))
      .first({ id: order.id });

    await logAudit({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'ORDER_PAID',
      entityType: 'ORDER',
      entityId: order.id,
      details: { paymentRef, amount: order.totalAmount },
    });

    res.json({ order: decryptOrderParties(updated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

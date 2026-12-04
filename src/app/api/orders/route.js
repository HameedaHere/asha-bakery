import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const role = searchParams.get('role');

    let ordersQuery = 'SELECT * FROM orders ORDER BY created_at DESC';
    let params = [];

    if (role !== 'staff' && userId) {
      ordersQuery = 'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC';
      params = [Number(userId)];
    }

    const [orders] = await pool.query(ordersQuery, params);
    const [items] = await pool.query(`
      SELECT oi.*, p.name AS product_name
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
    `);

    const ordersWithItems = orders.map((order) => ({
      ...order,
      items: items.filter((item) => item.order_id === order.id),
    }));

    return NextResponse.json({ orders: ordersWithItems });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  const connection = await pool.getConnection();
  try {
    const body = await request.json();
    const {
      userId,
      recipientName,
      phone,
      shippingAddress,
      shippingNote,
      paymentMethod,
      items,
    } = body;

    await connection.beginTransaction();

    let subtotal = 0;
    for (const item of items) {
      const [rows] = await connection.query(
        'SELECT price, stock, name FROM products WHERE id = ? FOR UPDATE',
        [item.id]
      );
      if (rows.length === 0 || rows[0].stock < item.quantity) {
        throw new Error(`Stok tidak cukup untuk ${rows[0]?.name || 'produk'}`);
      }
      subtotal += rows[0].price * item.quantity;
    }

    const shippingFee = 10000;
    const totalAmount = subtotal + shippingFee;
    const orderCode = 'ASHA-' + Math.floor(100000 + Math.random() * 900000);

    const [orderResult] = await connection.query(
      `INSERT INTO orders (
        order_code, user_id, recipient_name, phone, shipping_address,
        shipping_note, subtotal, shipping_fee, total_amount,
        payment_method, payment_status, order_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid', 'diproses')`,
      [
        orderCode,
        userId,
        recipientName,
        phone,
        shippingAddress,
        shippingNote || '',
        subtotal,
        shippingFee,
        totalAmount,
        paymentMethod,
      ]
    );

    const orderId = orderResult.insertId;

    for (const item of items) {
      await connection.query(
        'INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
        [orderId, item.id, item.quantity, item.price]
      );
      await connection.query(
        'UPDATE products SET stock = stock - ? WHERE id = ?',
        [item.quantity, item.id]
      );
    }

    await connection.commit();
    return NextResponse.json({ message: 'Pesanan berhasil dibuat', orderCode, totalAmount });
  } catch (error) {
    await connection.rollback();
    return NextResponse.json({ error: error.message }, { status: 400 });
  } finally {
    connection.release();
  }
}

export async function PATCH(request) {
  try {
    const { orderId, orderStatus } = await request.json();
    await pool.query('UPDATE orders SET order_status = ? WHERE id = ?', [
      orderStatus,
      Number(orderId),
    ]);
    return NextResponse.json({ message: 'Status pesanan diperbarui' });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
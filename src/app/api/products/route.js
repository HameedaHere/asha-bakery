import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
  try {
    const [rows] = await pool.query(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug
      FROM products p
      JOIN categories c ON p.category_id = c.id
      ORDER BY p.category_id ASC, p.id ASC
    `);
    return NextResponse.json({ products: rows });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const { productId, stock } = await request.json();
    await pool.query('UPDATE products SET stock = ? WHERE id = ?', [
      Number(stock),
      Number(productId),
    ]);
    return NextResponse.json({ message: 'Stok diperbarui' });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
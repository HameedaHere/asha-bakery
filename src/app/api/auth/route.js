import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function POST(request) {
  try {
    const body = await request.json();
    const { action, name, email, password, default_phone, default_address } = body;

    if (action === 'register') {
      const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
      if (existing.length > 0) {
        return NextResponse.json({ error: 'Email sudah terdaftar' }, { status: 400 });
      }

      const [result] = await pool.query(
        'INSERT INTO users (name, email, password, role, default_phone, default_address) VALUES (?, ?, ?, ?, ?, ?)',
        [name, email, password, 'customer', default_phone || '', default_address || '']
      );

      return NextResponse.json({
        user: {
          id: result.insertId,
          name,
          email,
          role: 'customer',
          default_phone: default_phone || '',
          default_address: default_address || '',
        },
      });
    }

    const [users] = await pool.query(
      'SELECT id, name, email, role, default_phone, default_address FROM users WHERE email = ? AND password = ?',
      [email, password]
    );

    if (users.length === 0) {
      return NextResponse.json({ error: 'Email atau password salah' }, { status: 401 });
    }

    return NextResponse.json({ user: users[0] });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
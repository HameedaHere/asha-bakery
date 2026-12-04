'use client';

import { useEffect, useState } from 'react';

export default function AshaBakeryPage() {
  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [cart, setCart] = useState([]);
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('menu'); // 'menu' | 'cart' | 'orders' | 'staff'
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [authForm, setAuthForm] = useState({
    name: '',
    email: '',
    password: '',
    default_phone: '',
    default_address: '',
  });

  const [checkoutForm, setCheckoutForm] = useState({
    recipientName: '',
    phone: '',
    shippingAddress: '',
    shippingNote: '',
    paymentMethod: 'QRIS',
  });

  const [orders, setOrders] = useState([]);
  const [stockEdits, setStockEdits] = useState({});
  const [loading, setLoading] = useState(false);

  const loadProducts = async () => {
    const res = await fetch('/api/products');
    const data = await res.json();
    if (data.products) {
      setProducts(data.products);
      const initialStocks = {};
      data.products.forEach((p) => {
        initialStocks[p.id] = p.stock;
      });
      setStockEdits(initialStocks);
    }
  };

  const loadOrders = async (currentUser) => {
    if (!currentUser) return;
    const res = await fetch(
      `/api/orders?userId=${currentUser.id}&role=${currentUser.role}`
    );
    const data = await res.json();
    if (data.orders) setOrders(data.orders);
  };

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    if (user) {
      loadOrders(user);
      setCheckoutForm((prev) => ({
        ...prev,
        recipientName: user.name || '',
        phone: user.default_phone || '',
        shippingAddress: user.default_address || '',
      }));
      if (user.role === 'staff') {
        setActiveTab('staff');
      }
    }
  }, [user]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: isRegister ? 'register' : 'login',
        ...authForm,
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      alert(data.error || 'Gagal masuk');
      return;
    }
    setUser(data.user);
    setShowAuthModal(false);
  };

  const addToCart = (product) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const updateCartQty = (id, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === id ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingFee = cart.length > 0 ? 10000 : 0;
  const totalAmount = subtotal + shippingFee;

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (!user) {
      setShowAuthModal(true);
      return;
    }
    if (cart.length === 0) return;

    setLoading(true);
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: user.id,
        ...checkoutForm,
        items: cart,
      }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      alert(data.error || 'Checkout gagal');
      return;
    }

    alert(`Pembayaran berhasil! Kode pesanan: ${data.orderCode}`);
    setCart([]);
    await loadProducts();
    await loadOrders(user);
    setActiveTab('orders');
  };

  const handleUpdateStock = async (productId) => {
    await fetch('/api/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, stock: stockEdits[productId] }),
    });
    alert('Stok berhasil diperbarui!');
    loadProducts();
  };

  const handleUpdateOrderStatus = async (orderId, orderStatus) => {
    await fetch('/api/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, orderStatus }),
    });
    loadOrders(user);
  };

  const filteredProducts =
    selectedCategory === 'all'
      ? products
      : products.filter((p) => p.category_slug === selectedCategory);

  return (
    <div className="min-h-screen bg-[#FFF8F6] text-[#4A2C2A]">
      {/* Navbar */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-rose-100">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-rose-600">Asha Bakery</h1>
            <p className="text-xs text-rose-400">Freshly Baked Every Morning</p>
          </div>

          <nav className="flex items-center gap-2 text-sm font-medium">
            <button
              onClick={() => setActiveTab('menu')}
              className={`px-3 py-1.5 rounded-full ${
                activeTab === 'menu' ? 'bg-rose-500 text-white' : 'hover:bg-rose-50'
              }`}
            >
              Menu
            </button>
            {user?.role !== 'staff' && (
              <button
                onClick={() => setActiveTab('cart')}
                className={`px-3 py-1.5 rounded-full ${
                  activeTab === 'cart' ? 'bg-rose-500 text-white' : 'hover:bg-rose-50'
                }`}
              >
                Keranjang ({cart.reduce((s, i) => s + i.quantity, 0)})
              </button>
            )}
            {user && (
              <button
                onClick={() => setActiveTab(user.role === 'staff' ? 'staff' : 'orders')}
                className={`px-3 py-1.5 rounded-full ${
                  activeTab === 'orders' || activeTab === 'staff'
                    ? 'bg-rose-500 text-white'
                    : 'hover:bg-rose-50'
                }`}
              >
                {user.role === 'staff' ? 'Dashboard Pekerja' : 'Pesanan Saya'}
              </button>
            )}
          </nav>

          <div>
            {user ? (
              <div className="flex items-center gap-3 text-sm">
                <span className="font-semibold text-rose-700">
                  Halo, {user.name} ({user.role === 'staff' ? 'Pekerja' : 'Pelanggan'})
                </span>
                <button
                  onClick={() => {
                    setUser(null);
                    setActiveTab('menu');
                  }}
                  className="px-3 py-1 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50"
                >
                  Keluar
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowAuthModal(true)}
                className="px-4 py-2 rounded-full bg-rose-500 text-white text-sm font-semibold hover:bg-rose-600"
              >
                Masuk / Daftar
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* TAB MENU */}
        {activeTab === 'menu' && (
          <div>
            <div className="bg-gradient-to-r from-rose-100 to-pink-50 rounded-3xl p-6 mb-8 border border-rose-200">
              <h2 className="text-2xl font-bold text-rose-800 mb-1">
                Manisnya Hari Ini Dimulai dari Asha Bakery
              </h2>
              <p className="text-sm text-rose-700">
                Pilih roti hangat, donat lembut, coffee, atau milkshake favoritmu.
              </p>
            </div>

            {/* Filter Kategori */}
            <div className="flex flex-wrap gap-2 mb-6">
              {[
                { label: 'Semua Menu', value: 'all' },
                { label: 'Roti', value: 'roti' },
                { label: 'Donat', value: 'donat' },
                { label: 'Coffee', value: 'coffee' },
                { label: 'Milkshake', value: 'milkshake' },
              ].map((cat) => (
                <button
                  key={cat.value}
                  onClick={() => setSelectedCategory(cat.value)}
                  className={`px-4 py-2 rounded-full text-sm font-medium border ${
                    selectedCategory === cat.value
                      ? 'bg-rose-500 text-white border-rose-500'
                      : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Grid Produk */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredProducts.map((product) => (
                <div
                  key={product.id}
                  className="bg-white rounded-2xl overflow-hidden shadow-sm border border-rose-100 flex flex-col"
                >
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className="w-full h-44 object-cover"
                  />
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wide text-rose-400">
                        {product.category_name}
                      </span>
                      <h3 className="font-bold text-base mt-1">{product.name}</h3>
                      <p className="text-xs text-gray-500 mt-1">{product.description}</p>
                    </div>
                    <div className="mt-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-rose-600">
                          Rp {product.price.toLocaleString('id-ID')}
                        </span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full ${
                            product.stock > 0
                              ? 'bg-pink-50 text-rose-600'
                              : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {product.stock > 0 ? `Stok: ${product.stock}` : 'Habis'}
                        </span>
                      </div>
                      {user?.role !== 'staff' && (
                        <button
                          disabled={product.stock <= 0}
                          onClick={() => addToCart(product)}
                          className="w-full py-2 rounded-xl bg-rose-500 text-white text-sm font-semibold hover:bg-rose-600 disabled:bg-gray-300"
                        >
                          {product.stock > 0 ? '+ Tambah ke Keranjang' : 'Stok Habis'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB KERANJANG & CHECKOUT */}
        {activeTab === 'cart' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-white p-6 rounded-2xl border border-rose-100">
              <h2 className="text-xl font-bold mb-4">Keranjang Belanja</h2>
              {cart.length === 0 ? (
                <p className="text-sm text-gray-500">Keranjang masih kosong.</p>
              ) : (
                <div className="space-y-4">
                  {cart.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between border-b border-rose-50 pb-3"
                    >
                      <div>
                        <p className="font-semibold text-sm">{item.name}</p>
                        <p className="text-xs text-rose-500">
                          Rp {item.price.toLocaleString('id-ID')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateCartQty(item.id, -1)}
                          className="w-7 h-7 rounded-full bg-rose-100 text-rose-700 font-bold"
                        >
                          -
                        </button>
                        <span className="text-sm font-semibold w-6 text-center">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateCartQty(item.id, 1)}
                          className="w-7 h-7 rounded-full bg-rose-100 text-rose-700 font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="pt-2 text-sm space-y-1">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>Rp {subtotal.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Ongkos Kirim</span>
                      <span>Rp {shippingFee.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="flex justify-between font-bold text-base text-rose-600 pt-2 border-t">
                      <span>Total Bayar</span>
                      <span>Rp {totalAmount.toLocaleString('id-ID')}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={handleCheckout}
              className="bg-white p-6 rounded-2xl border border-rose-100 space-y-4"
            >
              <h2 className="text-xl font-bold">Alamat & Pembayaran</h2>
              <div>
                <label className="block text-xs font-semibold mb-1">Nama Penerima</label>
                <input
                  required
                  type="text"
                  value={checkoutForm.recipientName}
                  onChange={(e) =>
                    setCheckoutForm({ ...checkoutForm, recipientName: e.target.value })
                  }
                  className="w-full border border-rose-200 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">No. HP / WhatsApp</label>
                <input
                  required
                  type="text"
                  value={checkoutForm.phone}
                  onChange={(e) =>
                    setCheckoutForm({ ...checkoutForm, phone: e.target.value })
                  }
                  className="w-full border border-rose-200 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Alamat Lengkap</label>
                <textarea
                  required
                  rows={3}
                  value={checkoutForm.shippingAddress}
                  onChange={(e) =>
                    setCheckoutForm({ ...checkoutForm, shippingAddress: e.target.value })
                  }
                  className="w-full border border-rose-200 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Catatan (Opsional)</label>
                <input
                  type="text"
                  placeholder="Contoh: Titip di pos satpam"
                  value={checkoutForm.shippingNote}
                  onChange={(e) =>
                    setCheckoutForm({ ...checkoutForm, shippingNote: e.target.value })
                  }
                  className="w-full border border-rose-200 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Metode Pembayaran</label>
                <select
                  value={checkoutForm.paymentMethod}
                  onChange={(e) =>
                    setCheckoutForm({ ...checkoutForm, paymentMethod: e.target.value })
                  }
                  className="w-full border border-rose-200 rounded-xl px-3 py-2 text-sm"
                >
                  <option value="QRIS">QRIS Instan</option>
                  <option value="Transfer Bank">Transfer Bank (BCA / Mandiri)</option>
                  <option value="E-Wallet">E-Wallet (GoPay / OVO / DANA)</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={loading || cart.length === 0}
                className="w-full py-3 rounded-xl bg-rose-500 text-white font-bold text-sm hover:bg-rose-600 disabled:bg-gray-300"
              >
                {user ? 'Saya Sudah Bayar & Buat Pesanan' : 'Masuk untuk Melanjutkan Pembayaran'}
              </button>
            </form>
          </div>
        )}

        {/* TAB PESANAN PELANGGAN */}
        {activeTab === 'orders' && user && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold">Riwayat Pesanan Saya</h2>
            {orders.length === 0 ? (
              <p className="text-sm text-gray-500">Belum ada pesanan.</p>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white p-5 rounded-2xl border border-rose-100 space-y-2"
                >
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <span className="font-bold text-rose-600">{order.order_code}</span>
                    <span className="text-xs px-3 py-1 rounded-full bg-rose-100 text-rose-700 font-semibold uppercase">
                      Status: {order.order_status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600">
                    Kirim ke: {order.recipient_name} ({order.phone}) — {order.shipping_address}
                  </p>
                  <ul className="text-sm list-disc pl-5 text-gray-700">
                    {order.items?.map((it) => (
                      <li key={it.id}>
                        {it.product_name} x{it.quantity} (Rp{' '}
                        {(it.unit_price * it.quantity).toLocaleString('id-ID')})
                      </li>
                    ))}
                  </ul>
                  <p className="text-sm font-bold pt-1">
                    Total: Rp {order.total_amount.toLocaleString('id-ID')} ({order.payment_method})
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB DASHBOARD PEKERJA */}
        {activeTab === 'staff' && user?.role === 'staff' && (
          <div className="space-y-10">
            {/* Kelola Pesanan Masuk */}
            <div>
              <h2 className="text-xl font-bold mb-4">Pesanan Masuk Pelanggan</h2>
              <div className="space-y-4">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="bg-white p-5 rounded-2xl border border-rose-100 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-bold text-rose-600">
                        {order.order_code} — {order.recipient_name} ({order.phone})
                      </p>
                      <p className="text-xs text-gray-600">{order.shipping_address}</p>
                      <p className="text-xs mt-1 text-gray-700">
                        Item:{' '}
                        {order.items
                          ?.map((i) => `${i.product_name} (${i.quantity})`)
                          .join(', ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={order.order_status}
                        onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value)}
                        className="border border-rose-200 rounded-xl px-3 py-2 text-sm"
                      >
                        <option value="diproses">Diproses</option>
                        <option value="dikirim">Dikirim</option>
                        <option value="selesai">Selesai</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Kelola Stok Produk */}
            <div>
              <h2 className="text-xl font-bold mb-4">Kelola Stok 20 Menu</h2>
              <div className="bg-white rounded-2xl border border-rose-100 overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-rose-50 text-rose-800">
                    <tr>
                      <th className="p-3">Kategori</th>
                      <th className="p-3">Nama Produk</th>
                      <th className="p-3">Harga</th>
                      <th className="p-3">Stok</th>
                      <th className="p-3">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id} className="border-t border-rose-50">
                        <td className="p-3">{p.category_name}</td>
                        <td className="p-3 font-medium">{p.name}</td>
                        <td className="p-3">Rp {p.price.toLocaleString('id-ID')}</td>
                        <td className="p-3">
                          <input
                            type="number"
                            min="0"
                            value={stockEdits[p.id] ?? p.stock}
                            onChange={(e) =>
                              setStockEdits({ ...stockEdits, [p.id]: e.target.value })
                            }
                            className="w-20 border border-rose-200 rounded-lg px-2 py-1"
                          />
                        </td>
                        <td className="p-3">
                          <button
                            onClick={() => handleUpdateStock(p.id)}
                            className="px-3 py-1 rounded-lg bg-rose-500 text-white text-xs font-semibold hover:bg-rose-600"
                          >
                            Simpan Stok
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* MODAL LOGIN / REGISTER */}
      {showAuthModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleAuthSubmit}
            className="bg-white rounded-3xl p-6 w-full max-w-md space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-rose-700">
                {isRegister ? 'Daftar Akun Pelanggan' : 'Masuk ke Asha Bakery'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            {isRegister && (
              <>
                <input
                  required
                  type="text"
                  placeholder="Nama Lengkap"
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  className="w-full border border-rose-200 rounded-xl px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="No. HP Default"
                  value={authForm.default_phone}
                  onChange={(e) =>
                    setAuthForm({ ...authForm, default_phone: e.target.value })
                  }
                  className="w-full border border-rose-200 rounded-xl px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Alamat Pengiriman Default"
                  value={authForm.default_address}
                  onChange={(e) =>
                    setAuthForm({ ...authForm, default_address: e.target.value })
                  }
                  className="w-full border border-rose-200 rounded-xl px-3 py-2 text-sm"
                />
              </>
            )}

            <input
              required
              type="email"
              placeholder="Email"
              value={authForm.email}
              onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
              className="w-full border border-rose-200 rounded-xl px-3 py-2 text-sm"
            />
            <input
              required
              type="password"
              placeholder="Password"
              value={authForm.password}
              onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
              className="w-full border border-rose-200 rounded-xl px-3 py-2 text-sm"
            />

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-rose-500 text-white font-semibold text-sm hover:bg-rose-600"
            >
              {isRegister ? 'Daftar Sekarang' : 'Masuk'}
            </button>

            <p className="text-xs text-center text-gray-500">
              {isRegister ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
              <button
                type="button"
                onClick={() => setIsRegister(!isRegister)}
                className="text-rose-600 font-semibold underline"
              >
                {isRegister ? 'Masuk di sini' : 'Daftar pelanggan baru'}
              </button>
            </p>
          </form>
        </div>
      )}
    </div>
  );
}
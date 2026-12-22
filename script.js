let token = localStorage.getItem('shop_token') || '';
let cart = [];

if (token) showApp();

function showApp() {
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('app-screen').style.display = 'block';
  loadProducts();
  loadOrders();
}

function logout() {
  localStorage.removeItem('shop_token');
  token = '';
  location.reload();
}

async function api(url, method = 'GET', body = null) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
    body: body ? JSON.stringify(body) : null
  });
  return res.json();
}

async function register() {
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value.trim();
  if (!username || !password) return alert('Fill all');
  const r = await api('/api/register', 'POST', { username, password });
  if (r.error) return alert(r.error);
  alert('Registered! Now login');
}

async function login() {
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value.trim();
  const r = await api('/api/login', 'POST', { username, password });
  if (r.error) return alert(r.error);
  token = r.token;
  localStorage.setItem('shop_token', token);
  showApp();
}

async function loadProducts() {
  const products = await api('/api/products');
  const search = (document.getElementById('search')?.value || '').toLowerCase();

  const images = {
    'Smartphone': 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=300',
    'Laptop': 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=300',
    'Headphones': 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=300'
  };

  const filtered = products.filter(p => p.name.toLowerCase().includes(search));

  const div = document.getElementById('products');
  div.innerHTML = '';
  filtered.forEach(p => {
    const img = images[p.name] || 'https://via.placeholder.com/100';
    const el = document.createElement('div');
    el.className = 'product';
    el.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;">
        <img src="${img}" style="width:70px;height:70px;object-fit:cover;border-radius:8px;">
        <div>
          <h3>${p.name}</h3>
          <p>${p.description}</p>
          <b>₹${p.price}</b>
        </div>
      </div>
      <button onclick="addToCart(${p.id}, '${p.name}', ${p.price})">Add to Cart</button>
    `;
    div.appendChild(el);
  });
}

function addToCart(id, name, price) {
  const existing = cart.find(i => i.product_id === id);
  if (existing) existing.qty++;
  else cart.push({ product_id: id, name, price, qty: 1 });
  renderCart();
}

function renderCart() {
  const div = document.getElementById('cart-items');
  div.innerHTML = '';
  let total = 0;
  let count = 0;

  cart.forEach((i, index) => {
    total += i.price * i.qty;
    count += i.qty;
    div.innerHTML += `
      <div class="cart-item">
        <span>${i.name} x ${i.qty}</span>
        <span>
          ₹${i.price * i.qty}
          <button onclick="decreaseQty(${index})" style="padding:2px 6px;font-size:12px;background:#ff9800;">−</button>
          <button onclick="removeFromCart(${index})" style="padding:2px 6px;font-size:12px;background:#e41e3f;">🗑️</button>
        </span>
      </div>`;
  });

  document.getElementById('cart-total').innerText = total;
  document.getElementById('cart-badge').innerText = count;
}

function decreaseQty(index) {
  if (cart[index].qty > 1) cart[index].qty--;
  else cart.splice(index, 1);
  renderCart();
}

function removeFromCart(index) {
  cart.splice(index, 1);
  renderCart();
}

async function placeOrder() {
  if (!cart.length) return alert('Cart is empty');
  const r = await api('/api/orders', 'POST', { items: cart });
  if (r.error) return alert(r.error);
  alert('Order placed! Order ID: ' + r.orderId);
  cart = [];
  renderCart();
  loadOrders();
}

async function loadOrders() {
  const orders = await api('/api/orders');
  const div = document.getElementById('orders');
  div.innerHTML = '';
  orders.forEach((o, i) => {
    const status = i === 0 ? '🟢 Placed' : i === 1 ? '🚚 Shipped' : '✅ Delivered';
    div.innerHTML += `
      <div class="cart-item">
        <span>Order #${o.id}</span>
        <span>₹${o.total} <small style="color:#555;">${status}</small></span>
      </div>`;
  });
}
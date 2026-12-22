const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.static('public'));

const SECRET = 'codealpha_secret';
const db = new sqlite3.Database('./shop.db');

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE, password TEXT)`);
  db.run(`CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, price REAL, description TEXT)`);
  db.run(`CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, total REAL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
  db.run(`CREATE TABLE IF NOT EXISTS order_items (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER, product_id INTEGER, qty INTEGER)`);

  // Sample products (only once)
  db.get('SELECT COUNT(*) as c FROM products', (err, row) => {
    if (row && row.c === 0) {
      db.run("INSERT INTO products (name, price, description) VALUES ('Smartphone', 15000, 'Latest Android phone')");
      db.run("INSERT INTO products (name, price, description) VALUES ('Laptop', 45000, 'Fast and reliable laptop')");
      db.run("INSERT INTO products (name, price, description) VALUES ('Headphones', 2000, 'Noise cancelling headphones')");
    }
  });
});

function auth(req, res, next) {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token' });
  try { req.user = jwt.verify(token, SECRET); next(); }
  catch { res.status(401).json({ error: 'Invalid token' }); }
}

// AUTH
app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  const hash = bcrypt.hashSync(password, 8);
  db.run('INSERT INTO users (username, password) VALUES (?, ?)', [username, hash], function(err) {
    if (err) return res.status(400).json({ error: 'User exists' });
    res.json({ id: this.lastID, username });
  });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  db.get('SELECT * FROM users WHERE username=?', [username], (err, user) => {
    if (!user || !bcrypt.compareSync(password, user.password))
      return res.status(400).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ id: user.id, username: user.username }, SECRET);
    res.json({ token, username: user.username });
  });
});

// PRODUCTS
app.get('/api/products', (req, res) => {
  db.all('SELECT * FROM products', [], (err, rows) => res.json(rows));
});

// ORDERS
app.post('/api/orders', auth, (req, res) => {
  const { items } = req.body; // [{product_id, qty, price}]
  if (!items || !items.length) return res.status(400).json({ error: 'Cart empty' });

  const total = items.reduce((s, i) => s + i.price * i.qty, 0);

  db.run('INSERT INTO orders (user_id, total) VALUES (?, ?)', [req.user.id, total], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    const orderId = this.lastID;
    items.forEach(i => {
      db.run('INSERT INTO order_items (order_id, product_id, qty) VALUES (?, ?, ?)',
        [orderId, i.product_id, i.qty]);
    });
    res.json({ orderId, total });
  });
});

app.get('/api/orders', auth, (req, res) => {
  db.all('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC', [req.user.id], (err, rows) => res.json(rows || []));
});

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => console.log(`✅ Shop Server on http://localhost:${PORT}`));
const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'coffee.db');

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Connect to SQLite Database
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Failed to connect to the SQLite database:', err.message);
  } else {
    console.log('Connected to the SQLite database.');
    initializeDatabase();
  }
});

// Helper function to run DB queries with Promises
function dbRun(query, params = []) {
  return new Promise((resolve, reject) => {
    db.run(query, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

function dbAll(query, params = []) {
  return new Promise((resolve, reject) => {
    db.all(query, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function dbGet(query, params = []) {
  return new Promise((resolve, reject) => {
    db.get(query, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

// Initialize database table and seed initial coffee items
async function initializeDatabase() {
  try {
    await dbRun(`
      CREATE TABLE IF NOT EXISTS coffees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE,
        description TEXT,
        image TEXT,
        votes INTEGER DEFAULT 0
      )
    `);

    const rows = await dbAll('SELECT COUNT(*) as count FROM coffees');
    if (rows[0].count === 0) {
      console.log('Seeding initial coffee items...');
      const initialCoffees = [
        { name: 'Espresso', description: 'Strong, concentrated coffee served in small shots. Rich, bold, and intense.', image: 'espresso.png' },
        { name: 'Cappuccino', description: 'Perfect balance of espresso, steamed milk, and a thick layer of creamy froth.', image: 'cappuccino.png' },
        { name: 'Latte', description: 'Creamy and smooth, made with espresso, plenty of steamed milk, and a light layer of foam.', image: 'latte.png' },
        { name: 'Americano', description: 'Espresso shots diluted with hot water, giving it a similar strength but distinct flavor.', image: 'americano.png' },
        { name: 'Mocha', description: 'A rich, comforting blend of espresso, steamed milk, chocolate syrup, and cocoa.', image: 'mocha.png' },
        { name: 'Flat White', description: 'Espresso with velvety microfoam, providing a smooth texture and strong coffee taste.', image: 'flat_white.png' }
      ];

      const insertStmt = 'INSERT INTO coffees (name, description, image, votes) VALUES (?, ?, ?, 0)';
      for (const coffee of initialCoffees) {
        await dbRun(insertStmt, [coffee.name, coffee.description, coffee.image]);
      }
      console.log('Database successfully seeded!');
    }
  } catch (error) {
    console.error('Error initializing database:', error);
  }
}

// API Routes

// Get all coffees
app.get('/api/coffees', async (req, res) => {
  try {
    const coffees = await dbAll('SELECT * FROM coffees ORDER BY votes DESC, name ASC');
    res.json(coffees);
  } catch (error) {
    console.error('Error fetching coffees:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Vote for a coffee
app.post('/api/coffees/:id/vote', async (req, res) => {
  const { id } = req.params;
  try {
    // Check if coffee exists
    const coffee = await dbGet('SELECT * FROM coffees WHERE id = ?', [id]);
    if (!coffee) {
      return res.status(404).json({ error: 'Coffee not found' });
    }

    // Increment votes
    await dbRun('UPDATE coffees SET votes = votes + 1 WHERE id = ?', [id]);

    // Fetch updated coffee info
    const updatedCoffee = await dbGet('SELECT * FROM coffees WHERE id = ?', [id]);
    res.json(updatedCoffee);
  } catch (error) {
    console.error('Error voting for coffee:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Fallback to index.html for single page app experience
app.get(/.*/, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start the server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});

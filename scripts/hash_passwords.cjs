require('dotenv').config();
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'aula_virtual',
  password: process.env.DB_PASSWORD,
  port: Number(process.env.DB_PORT) || 5432,
});

(async () => {
  try {
    const res = await pool.query('SELECT id, password FROM usuarios');
    for (const row of res.rows) {
      const { id, password } = row;
      if (!password) continue;
      // Heurística: si ya está hasheada comienza con $2
      if (/^\$2[aby]\$/.test(password)) {
        console.log(`Usuario ${id}: ya tiene hash, saltando.`);
        continue;
      }
      const hashed = bcrypt.hashSync(password.toString(), 10);
      await pool.query('UPDATE usuarios SET password = $1 WHERE id = $2', [hashed, id]);
      console.log(`Usuario ${id}: contraseña hasheada.`);
    }
    console.log('Migración completada.');
  } catch (err) {
    console.error('Error en migración:', err);
  } finally {
    await pool.end();
  }
})();

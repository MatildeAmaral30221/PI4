require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../db');

async function main() {
  const [nome, email, password] = process.argv.slice(2);

  if (!nome || !email || !password) {
    console.log('Uso: node scripts/criar-admin.js "Nome" email password');
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 10);
  const resultado = await pool.query(
    `INSERT INTO utilizador (nome, email, password_hash, perfil, ativo)
     VALUES ($1, $2, $3, 'administrador', true)
     RETURNING id_utilizador`,
    [nome, email, hash]
  );

  console.log(`Administrador criado com id ${resultado.rows[0].id_utilizador}`);
  await pool.end();
}

main().catch(erro => {
  console.error('Erro:', erro.message);
  process.exit(1);
});
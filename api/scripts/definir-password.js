require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../db');

async function main() {
  const [email, password] = process.argv.slice(2);

  if (!email || !password) {
    console.log('Uso: node scripts/definir-password.js email password');
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 10);
  const resultado = await pool.query(
    'UPDATE utilizador SET password_hash = $1 WHERE LOWER(email) = LOWER($2)',
    [hash, email]
  );

  console.log(resultado.rowCount
    ? `Palavra-passe definida para ${email}`
    : 'Não existe nenhum utilizador com esse email');

  await pool.end();
}

main().catch(erro => {
  console.error('Erro:', erro.message);
  process.exit(1);
});
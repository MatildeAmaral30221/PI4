require('dotenv').config();

const pool = require('./db');

async function main() {
    const resultado = await pool.query(`
        SELECT id_utilizador, nome, email, perfil, ativo
        FROM utilizador
        ORDER BY id_utilizador
    `);

    console.table(resultado.rows);

    await pool.end();
}

main().catch(async erro => {
    console.error('Erro:', erro.message);
    await pool.end();
});

require('dotenv').config();
const pool = require('./db');

async function consultar() {
    try {
        const resultado = await pool.query(`
            SELECT
                c.id_cliente,
                c.nome_entidade,
                u.id_utilizador,
                u.nome,
                u.email,
                u.perfil,
                u.ativo
            FROM cliente c
            JOIN utilizador u
                ON u.id_utilizador = c.id_utilizador
            WHERE c.id_cliente = 2
        `);

        console.table(resultado.rows);
    } catch (erro) {
        console.error(erro.message);
    } finally {
        await pool.end();
    }
}

consultar();

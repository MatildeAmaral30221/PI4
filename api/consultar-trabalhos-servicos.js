
require('dotenv').config();

const pool = require('./db');

async function consultar() {
    try {
        const resultado = await pool.query(`
            SELECT
                t.id_trabalho,
                t.id_tipo_trabalho,
                tt.nome AS servico,
                t.estado_trabalho,
                t.data_criacao
            FROM trabalho t
            LEFT JOIN tipo_trabalho tt
                ON tt.id_tipo_trabalho = t.id_tipo_trabalho
            ORDER BY t.id_trabalho DESC
        `);

        console.table(resultado.rows);

        console.log('Total de trabalhos:', resultado.rows.length);

    } catch (erro) {
        console.error('Erro:', erro.message);
    } finally {
        await pool.end();
    }
}

consultar();

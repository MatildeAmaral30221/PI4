
require('dotenv').config();
const pool = require('./db');

async function consultar() {
    try {
        const resultado = await pool.query(`
            SELECT
                tt.id_tipo_trabalho,
                tt.nome AS servico,
                tt.ativo,
                COUNT(tte.id_tipo_etapa)::int AS total_operacoes
            FROM tipo_trabalho tt
            LEFT JOIN tipo_trabalho_etapa tte
                ON tte.id_tipo_trabalho = tt.id_tipo_trabalho
            WHERE tt.id_tipo_trabalho <> 1
            GROUP BY tt.id_tipo_trabalho, tt.nome, tt.ativo
            ORDER BY tt.id_tipo_trabalho
        `);

        console.table(resultado.rows);
    } catch (erro) {
        console.error('Erro:', erro.message);
    } finally {
        await pool.end();
    }
}

consultar();

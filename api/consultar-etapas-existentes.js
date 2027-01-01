
require('dotenv').config();

const pool = require('./db');

async function consultar() {
    try {
        const resultado = await pool.query(`
            SELECT
                et.id_etapa,
                et.id_trabalho,
                tt.nome AS servico,
                te.nome_etapa,
                et.estado_etapa
            FROM etapa et
            LEFT JOIN trabalho t
                ON t.id_trabalho = et.id_trabalho
            LEFT JOIN tipo_trabalho tt
                ON tt.id_tipo_trabalho = t.id_tipo_trabalho
            LEFT JOIN tipo_etapa te
                ON te.id_tipo_etapa = et.id_tipo_etapa
            ORDER BY et.id_trabalho, et.id_etapa
        `);

        console.table(resultado.rows);
        console.log('Total de etapas:', resultado.rowCount);

    } catch (erro) {
        console.error('Erro:', erro.message);
    } finally {
        await pool.end();
    }
}

consultar();


require('dotenv').config();

const pool = require('./db');

async function consultar() {
    try {
        const resultado = await pool.query(`
            SELECT
                tt.nome AS servico,
                tte.ordem,
                te.nome_etapa AS operacao
            FROM tipo_trabalho_etapa tte
            JOIN tipo_trabalho tt
                ON tt.id_tipo_trabalho = tte.id_tipo_trabalho
            JOIN tipo_etapa te
                ON te.id_tipo_etapa = tte.id_tipo_etapa
            ORDER BY tt.nome, tte.ordem
        `);

        console.table(resultado.rows);

        console.log(
            '\nTotal de operações configuradas:',
            resultado.rows.length
        );

    } catch (erro) {
        console.error('Erro:', erro.message);
    } finally {
        await pool.end();
    }
}

consultar();

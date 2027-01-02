
require('dotenv').config();

const pool = require('./db');

async function corrigirTabela() {
    try {
        await pool.query(`
            ALTER TABLE mensagem
            DROP CONSTRAINT IF EXISTS mensagem_resposta_consistente;

            ALTER TABLE mensagem
            ADD CONSTRAINT mensagem_resposta_consistente
            CHECK (
                (estado = 'pendente'
                    AND resposta IS NULL
                    AND id_colaborador IS NULL
                    AND data_resposta IS NULL)
                OR
                (estado = 'respondida'
                    AND resposta IS NOT NULL
                    AND data_resposta IS NOT NULL)
            );
        `);

        console.log('Regra da tabela atualizada com sucesso!');

    } catch (erro) {
        console.error('Erro:', erro.message);
    } finally {
        await pool.end();
    }
}

corrigirTabela();

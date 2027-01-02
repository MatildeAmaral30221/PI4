require('dotenv').config();

const pool = require('./db');

async function atualizarNotificacoes() {

    const ligacao = await pool.connect();

    try {

        await ligacao.query('BEGIN');

        await ligacao.query(`
            ALTER TABLE notificacao
            ADD COLUMN IF NOT EXISTS id_mensagem INTEGER
            REFERENCES mensagem(id_mensagem)
            ON DELETE SET NULL;
        `);

        await ligacao.query(`
            ALTER TABLE notificacao
            DROP CONSTRAINT ck_notificacao_tipo;
        `);

        await ligacao.query(`
            ALTER TABLE notificacao
            ADD CONSTRAINT ck_notificacao_tipo
            CHECK (
                tipo IN (
                    'nota_cliente',
                    'trabalho_aceite',
                    'trabalho_finalizado',
                    'trabalho_standby',
                    'trabalho_encaminhado',
                    'data_limite_alterada',
                    'mensagem_respondida',
                    'outro'
                )
            );
        `);

        await ligacao.query('COMMIT');

        console.log('Tabela notificacao atualizada com sucesso!');

    } catch (erro) {

        await ligacao.query('ROLLBACK');

        console.error('Erro:', erro.message);

        process.exitCode = 1;

    } finally {

        ligacao.release();

        await pool.end();
    }
}

atualizarNotificacoes();
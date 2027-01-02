require('dotenv').config();

const pool = require('./db');

async function criarTabela() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS recuperacao_password (
                id_recuperacao SERIAL PRIMARY KEY,

                id_utilizador INTEGER NOT NULL
                    REFERENCES utilizador(id_utilizador)
                    ON DELETE CASCADE,

                token_hash VARCHAR(64) NOT NULL UNIQUE,

                data_criacao TIMESTAMPTZ NOT NULL
                    DEFAULT NOW(),

                data_expiracao TIMESTAMPTZ NOT NULL,

                utilizado BOOLEAN NOT NULL DEFAULT FALSE
            );
        `);

        console.log('Tabela de recuperação criada com sucesso!');

    } catch (erro) {
        console.error('Erro ao criar tabela:', erro.message);

    } finally {
        await pool.end();
    }
}

criarTabela();
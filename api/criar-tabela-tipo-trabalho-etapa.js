
require('dotenv').config();

const pool = require('./db');

async function criarTabela() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS tipo_trabalho_etapa (
                id_tipo_trabalho_etapa SERIAL PRIMARY KEY,

                id_tipo_trabalho INTEGER NOT NULL
                    REFERENCES tipo_trabalho(id_tipo_trabalho),

                id_tipo_etapa INTEGER NOT NULL
                    REFERENCES tipo_etapa(id_tipo_etapa),

                ordem INTEGER NOT NULL CHECK (ordem > 0),

                CONSTRAINT uq_tipo_trabalho_etapa
                    UNIQUE (id_tipo_trabalho, id_tipo_etapa),

                CONSTRAINT uq_tipo_trabalho_ordem
                    UNIQUE (id_tipo_trabalho, ordem)
            );
        `);

        console.log('Tabela tipo_trabalho_etapa criada com sucesso!');

    } catch (erro) {
        console.error('Erro:', erro.message);

    } finally {
        await pool.end();
    }
}

criarTabela();

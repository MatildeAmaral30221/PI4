
require('dotenv').config();

const pool = require('./db');

async function criarTabelaMensagens() {
    try {

        await pool.query(`
            CREATE TABLE IF NOT EXISTS mensagem (

                id_mensagem SERIAL PRIMARY KEY,

                id_cliente INTEGER NOT NULL
                    REFERENCES cliente(id_cliente),

                assunto VARCHAR(150) NOT NULL,

                mensagem TEXT NOT NULL,

                data_criacao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

                estado VARCHAR(20) NOT NULL DEFAULT 'pendente'
                    CHECK (estado IN ('pendente', 'respondida')),

                resposta TEXT,

                id_colaborador INTEGER
                    REFERENCES colaborador(id_colaborador),

                data_resposta TIMESTAMP,

                CONSTRAINT mensagem_resposta_consistente
                CHECK (
                    (estado = 'pendente' AND resposta IS NULL
                        AND id_colaborador IS NULL AND data_resposta IS NULL)
                    OR
                    (estado = 'respondida' AND resposta IS NOT NULL
                        AND id_colaborador IS NOT NULL AND data_resposta IS NOT NULL)
                )
            );
        `);

        console.log('Tabela mensagem criada/verificada com sucesso!');

    } catch (erro) {

        console.error('Erro ao criar tabela:', erro.message);

    } finally {

        await pool.end();

    }
}

criarTabelaMensagens();

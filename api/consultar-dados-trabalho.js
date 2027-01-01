
require('dotenv').config();
const pool = require('./db');

async function consultar() {
    try {
        console.log('\n--- CLIENTES ---');
        const clientes = await pool.query(`
            SELECT id_cliente, nome_entidade, ativo
            FROM cliente
            ORDER BY id_cliente
        `);
        console.table(clientes.rows);

        console.log('\n--- MÉDICOS E ASSOCIAÇÕES ---');
        const medicos = await pool.query(`
            SELECT
                m.id_medico,
                m.nome AS medico,
                cm.id_cliente,
                c.nome_entidade AS cliente
            FROM medico m
            JOIN cliente_medico cm ON cm.id_medico = m.id_medico
            JOIN cliente c ON c.id_cliente = cm.id_cliente
            ORDER BY cm.id_cliente, m.nome
        `);
        console.table(medicos.rows);

        console.log('\n--- PACIENTES ---');
        const pacientes = await pool.query(`
            SELECT id_paciente, nome, sexo, idade
            FROM paciente
            ORDER BY id_paciente
        `);
        console.table(pacientes.rows);

        console.log('\n--- SERVIÇO DE TESTE ---');
        const servico = await pool.query(`
            SELECT id_tipo_trabalho, nome, ativo
            FROM tipo_trabalho
            WHERE id_tipo_trabalho = 18
        `);
        console.table(servico.rows);

    } catch (erro) {
        console.error('Erro:', erro.message);
    } finally {
        await pool.end();
    }
}

consultar();

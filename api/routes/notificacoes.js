const express = require('express');
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');

const router = express.Router();
router.use(verificarToken);

// Cada utilizador só vê e altera as suas próprias notificações.


// =====================================
// 1. CONSULTAR NOTIFICAÇÕES
// GET /notificacoes
// =====================================

// ?por_ler=true mostra só as que ainda não foram lidas
// ?limite=20 (por omissão 50)

router.get('/', async (req, res) => {

    try {

        const porLer = req.query.por_ler === 'true';
        const limite = Math.min(Number(req.query.limite) || 50, 200);

        const { rows } = await pool.query(
            `SELECT
                id_notificacao,
                id_trabalho,
                id_mensagem,
                tipo,
                mensagem,
                lida,
                data_criacao,
                data_leitura
             FROM notificacao
             WHERE id_utilizador = $1
                ${porLer ? 'AND lida = false' : ''}
             ORDER BY data_criacao DESC
             LIMIT $2`,
            [req.utilizador.id_utilizador, limite]
        );

        res.json(rows);

    } catch (erro) {

        res.status(500).json({
            erro: erro.message
        });

    }
});


// =====================================
// 2. CONTAR NOTIFICAÇÕES POR LER
// GET /notificacoes/contagem
// =====================================

router.get('/contagem', async (req, res) => {

    try {

        const { rows } = await pool.query(
            `SELECT COUNT(*)::int AS por_ler
             FROM notificacao
             WHERE id_utilizador = $1
               AND lida = false`,
            [req.utilizador.id_utilizador]
        );

        res.json(rows[0]);

    } catch (erro) {

        res.status(500).json({
            erro: erro.message
        });

    }
});


// =====================================
// 3. MARCAR TODAS COMO LIDAS
// PATCH /notificacoes/lidas
// =====================================

router.patch('/lidas', async (req, res) => {

    try {

        const { rowCount } = await pool.query(
            `UPDATE notificacao
                SET lida = true,
                    data_leitura = CURRENT_TIMESTAMP
              WHERE id_utilizador = $1
                AND lida = false`,
            [req.utilizador.id_utilizador]
        );

        res.json({
            mensagem: 'Notificações marcadas como lidas',
            total: rowCount
        });

    } catch (erro) {

        res.status(500).json({
            erro: erro.message
        });

    }
});


// =====================================
// 4. MARCAR UMA NOTIFICAÇÃO COMO LIDA
// PATCH /notificacoes/:id/lida
// =====================================

router.patch('/:id/lida', async (req, res) => {

    try {

        const { rows } = await pool.query(
            `UPDATE notificacao
                SET lida = true,
                    data_leitura = COALESCE(
                        data_leitura,
                        CURRENT_TIMESTAMP
                    )
              WHERE id_notificacao = $1
                AND id_utilizador = $2
              RETURNING
                id_notificacao,
                lida,
                data_leitura`,
            [
                req.params.id,
                req.utilizador.id_utilizador
            ]
        );

        if (!rows[0]) {

            return res.status(404).json({
                erro: 'Notificação não encontrada'
            });

        }

        res.json(rows[0]);

    } catch (erro) {

        res.status(500).json({
            erro: erro.message
        });

    }
});

module.exports = router;
const express = require('express');
const pool = require('../db');

const {
    verificarToken,
    exigirPerfil
} = require('../middleware/auth');

const {
    notificar,
    TIPO_NOTIFICACAO
} = require('../utils/registos');

const router = express.Router();

router.use(verificarToken);


// =====================================
// 1. CLIENTE — ENVIAR MENSAGEM
// POST /mensagens
// =====================================

router.post('/', exigirPerfil('cliente'), async (req, res) => {

    const { nome, email, assunto, mensagem } = req.body;

    if (typeof nome !== 'string' || !nome.trim() || nome.trim().length > 150) {
        return res.status(400).json({
            erro: 'Indique um nome válido.'
        });
    }

    if (
        typeof email !== 'string' ||
        email.trim().length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
        return res.status(400).json({
            erro: 'Indique um email válido.'
        });
    }

    if (typeof assunto !== 'string' || !assunto.trim()) {
        return res.status(400).json({
            erro: 'Indique o assunto da mensagem.'
        });
    }

    if (typeof mensagem !== 'string' || !mensagem.trim()) {
        return res.status(400).json({
            erro: 'Escreva a sua mensagem.'
        });
    }

    if (assunto.trim().length > 150 || mensagem.trim().length > 3000) {
        return res.status(400).json({
            erro: 'A mensagem ou o assunto excede o limite permitido.'
        });
    }

    try {

        const { rows } = await pool.query(
            `INSERT INTO mensagem
                (id_cliente, nome_remetente, email_remetente, assunto, mensagem)
             SELECT c.id_cliente, $1, $2, $3, $4
               FROM cliente c
              WHERE c.id_utilizador = $5
                AND c.ativo = true
             RETURNING *`,
            [
                nome.trim(),
                email.trim(),
                assunto.trim(),
                mensagem.trim(),
                req.utilizador.id_utilizador
            ]
        );

        if (!rows[0]) {
            return res.status(404).json({
                erro: 'Não foi encontrado um registo de cliente ativo.'
            });
        }

        res.status(201).json({
            mensagem: 'Mensagem enviada com sucesso!',
            dados: rows[0]
        });

    } catch (erro) {

        console.error('Erro ao enviar mensagem:', erro);

        res.status(500).json({
            erro: 'Não foi possível enviar a mensagem.'
        });
    }
});


// =====================================
// 2. CLIENTE — CONSULTAR AS SUAS MENSAGENS
// GET /mensagens/minhas
// =====================================

router.get('/minhas', exigirPerfil('cliente'), async (req, res) => {

    try {

        const { rows } = await pool.query(
            `SELECT
                m.id_mensagem,
                m.nome_remetente,
                m.email_remetente,
                m.assunto,
                m.mensagem,
                m.data_criacao,
                m.estado,
                m.resposta,
                m.data_resposta,
                c.nome AS nome_colaborador
             FROM mensagem m
             JOIN cliente cl
               ON cl.id_cliente = m.id_cliente
             LEFT JOIN colaborador col
               ON col.id_colaborador = m.id_colaborador
             LEFT JOIN utilizador c
               ON c.id_utilizador = col.id_utilizador
             WHERE cl.id_utilizador = $1
             ORDER BY m.data_criacao DESC`,
            [req.utilizador.id_utilizador]
        );

        res.json(rows);

    } catch (erro) {

        console.error('Erro ao consultar mensagens:', erro);

        res.status(500).json({
            erro: 'Não foi possível carregar as mensagens.'
        });
    }
});


// =====================================
// 3. LABORATÓRIO — CONSULTAR MENSAGENS
// GET /mensagens
// =====================================

router.get(
    '/',
    exigirPerfil('administrador', 'colaborador'),
    async (req, res) => {

        try {

            const { rows } = await pool.query(
                `SELECT
                    m.id_mensagem,
                    m.id_cliente,
                    m.nome_remetente,
                    m.email_remetente,
                    m.assunto,
                    m.mensagem,
                    m.data_criacao,
                    m.estado,
                    m.resposta,
                    m.data_resposta,
                    cl.nome_entidade,
                    u.nome AS nome_cliente,
                    u.email AS email_cliente,
                    col.id_colaborador,
                    uc.nome AS nome_colaborador
                 FROM mensagem m
                 JOIN cliente cl
                   ON cl.id_cliente = m.id_cliente
                 JOIN utilizador u
                   ON u.id_utilizador = cl.id_utilizador
                 LEFT JOIN colaborador col
                   ON col.id_colaborador = m.id_colaborador
                 LEFT JOIN utilizador uc
                   ON uc.id_utilizador = col.id_utilizador
                 ORDER BY
                    CASE WHEN m.estado = 'pendente' THEN 0 ELSE 1 END,
                    m.data_criacao DESC`
            );

            res.json(rows);

        } catch (erro) {

            console.error('Erro ao consultar mensagens:', erro);

            res.status(500).json({
                erro: 'Não foi possível carregar as mensagens.'
            });
        }
    }
);


// =====================================
// 4. LABORATÓRIO — RESPONDER
// PATCH /mensagens/:id/responder
// =====================================

router.patch(
    '/:id/responder',
    exigirPerfil('administrador', 'colaborador'),
    async (req, res) => {

        const resposta = req.body.resposta;

        if (typeof resposta !== 'string' || !resposta.trim()) {
            return res.status(400).json({
                erro: 'Escreva a resposta à mensagem.'
            });
        }

        if (resposta.trim().length > 3000) {
            return res.status(400).json({
                erro: 'A resposta não pode ultrapassar 3000 caracteres.'
            });
        }

        const idColaborador =
            req.utilizador.perfil === 'colaborador'
                ? req.utilizador.id_colaborador
                : null;

        const ligacao = await pool.connect();

        try {

            await ligacao.query('BEGIN');

            const { rows } = await ligacao.query(
                `UPDATE mensagem
                    SET resposta = $1,
                        estado = 'respondida',
                        id_colaborador = $2,
                        data_resposta = CURRENT_TIMESTAMP
                  WHERE id_mensagem = $3
                    AND estado = 'pendente'
                  RETURNING *`,
                [
                    resposta.trim(),
                    idColaborador,
                    req.params.id
                ]
            );

            if (!rows[0]) {

                await ligacao.query('ROLLBACK');

                return res.status(404).json({
                    erro: 'Mensagem não encontrada ou já respondida.'
                });
            }


            // =====================================
            // NOTIFICAÇÃO AUTOMÁTICA PARA O CLIENTE
            // =====================================

            const clienteMensagem = await ligacao.query(
                `SELECT id_utilizador
                 FROM cliente
                 WHERE id_cliente = $1`,
                [rows[0].id_cliente]
            );

            if (clienteMensagem.rows[0]) {

                await notificar(ligacao, {
                    idUtilizador: clienteMensagem.rows[0].id_utilizador,
                    idMensagem: rows[0].id_mensagem,
                    tipo: TIPO_NOTIFICACAO.MENSAGEM_RESPONDIDA,
                    mensagem: `O laboratório respondeu à sua mensagem "${rows[0].assunto}".`
                });

            }


            // Guardar a resposta e a notificação

            await ligacao.query('COMMIT');

            res.json({
                mensagem: 'Resposta enviada com sucesso!',
                dados: rows[0]
            });

        } catch (erro) {

            await ligacao.query('ROLLBACK');

            console.error('Erro ao responder:', erro);

            res.status(500).json({
                erro: 'Não foi possível responder à mensagem.'
            });

        } finally {

            ligacao.release();
        }
    }
);

module.exports = router;
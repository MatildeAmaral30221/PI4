const express = require('express');
const pool = require('../db');
const { verificarToken, exigirPerfil } = require('../middleware/auth');

const router = express.Router();
router.use(verificarToken);

// GET /atividade — últimas coisas que aconteceram no laboratório (para o painel do administrador)
//   Junta os registos do histórico de todos os trabalhos, dos mais recentes para os mais antigos
//   ?limite=10 (por omissão 10, máximo 50)
//   200 = OK · 401 = sem sessão · 403 = não é administrador · 500 = erro no servidor
router.get('/', exigirPerfil('administrador'), async (req, res) => {
  try {
    const limite = Math.min(Number(req.query.limite) || 10, 50);
    const { rows } = await pool.query(
      `SELECT h.id_historico, h.id_trabalho, h.acao, h.descricao,
              h.estado_anterior, h.estado_novo, h.data_registo,
              u.nome AS utilizador
         FROM historico h
         LEFT JOIN utilizador u ON u.id_utilizador = h.id_utilizador
        ORDER BY h.data_registo DESC, h.id_historico DESC
        LIMIT $1`,
      [limite]
    );
    res.json(rows);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

module.exports = router;

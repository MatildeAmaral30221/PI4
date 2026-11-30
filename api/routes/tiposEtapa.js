const express = require('express');
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');

const router = express.Router();
router.use(verificarToken);

// GET /tipos-etapa — lista das etapas que um colaborador pode escolher ao assumir um trabalho
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id_tipo_etapa, nome_etapa, descricao, ordem_predefinida
         FROM tipo_etapa
        WHERE ativo = true
        ORDER BY ordem_predefinida NULLS LAST, nome_etapa`
    );
    res.json(rows);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

module.exports = router;

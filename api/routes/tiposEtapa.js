const express = require('express');
const pool = require('../db');
const { verificarToken, exigirPerfil } = require('../middleware/auth');

const router = express.Router();
router.use(verificarToken);

// GET /tipos-etapa — lista das etapas que um colaborador pode escolher ao assumir um trabalho
//   Por omissão só as ativas; ?todos=true mostra todas
router.get('/', async (req, res) => {
  try {
    const mostrarTodos = req.query.todos === 'true';
    const { rows } = await pool.query(
      `SELECT * FROM tipo_etapa
        ${mostrarTodos ? '' : 'WHERE ativo = true'}
        ORDER BY ordem_predefinida NULLS LAST, nome_etapa`
    );
    res.json(rows);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// GET /tipos-etapa/:id
router.get('/:id', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM tipo_etapa WHERE id_tipo_etapa = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ erro: 'Tipo de etapa não encontrado' });
    res.json(rows[0]);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// POST /tipos-etapa — criar (só administrador)
//   Body: { "nome_etapa": "Modelação", "descricao": "opcional", "ordem_predefinida": 1 }
router.post('/', exigirPerfil('administrador'), async (req, res) => {
  const { nome_etapa, descricao, ordem_predefinida } = req.body;
  if (!nome_etapa) return res.status(400).json({ erro: 'O nome da etapa é obrigatório' });
  if (ordem_predefinida != null && !(Number(ordem_predefinida) > 0)) {
    return res.status(400).json({ erro: 'A ordem tem de ser um número maior que 0' });
  }
  try {
    const { rows } = await pool.query(
      `INSERT INTO tipo_etapa (nome_etapa, descricao, ordem_predefinida, ativo)
       VALUES ($1, $2, $3, true) RETURNING *`,
      [nome_etapa, descricao || null, ordem_predefinida || null]
    );
    res.status(201).json(rows[0]);
  } catch (erro) {
    if (erro.code === '23505') return res.status(409).json({ erro: 'Já existe uma etapa com esse nome' });
    res.status(500).json({ erro: erro.message });
  }
});

// PUT /tipos-etapa/:id — editar (só administrador)
router.put('/:id', exigirPerfil('administrador'), async (req, res) => {
  const { nome_etapa, descricao, ordem_predefinida, ativo } = req.body;
  if (ordem_predefinida != null && !(Number(ordem_predefinida) > 0)) {
    return res.status(400).json({ erro: 'A ordem tem de ser um número maior que 0' });
  }
  try {
    const { rows } = await pool.query(
      `UPDATE tipo_etapa
          SET nome_etapa = COALESCE($1, nome_etapa),
              descricao = COALESCE($2, descricao),
              ordem_predefinida = COALESCE($3, ordem_predefinida),
              ativo = COALESCE($4, ativo)
        WHERE id_tipo_etapa = $5
        RETURNING *`,
      [nome_etapa, descricao, ordem_predefinida, ativo, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ erro: 'Tipo de etapa não encontrado' });
    res.json(rows[0]);
  } catch (erro) {
    if (erro.code === '23505') return res.status(409).json({ erro: 'Já existe uma etapa com esse nome' });
    res.status(500).json({ erro: erro.message });
  }
});

// DELETE /tipos-etapa/:id — desativar (só administrador)
router.delete('/:id', exigirPerfil('administrador'), async (req, res) => {
  try {
    const { rows } = await pool.query(
      'UPDATE tipo_etapa SET ativo = false WHERE id_tipo_etapa = $1 RETURNING *',
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ erro: 'Tipo de etapa não encontrado' });
    res.json({ mensagem: 'Tipo de etapa desativado', tipo_etapa: rows[0] });
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

module.exports = router;

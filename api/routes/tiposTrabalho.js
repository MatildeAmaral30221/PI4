const express = require('express');
const pool = require('../db');
const { verificarToken, exigirPerfil } = require('../middleware/auth');

const router = express.Router();
router.use(verificarToken);

// GET /tipos-trabalho — listar (por omissão só os ativos; ?todos=true mostra todos)
router.get('/', async (req, res) => {
  try {
    const mostrarTodos = req.query.todos === 'true';
    const { rows } = await pool.query(
      `SELECT * FROM tipo_trabalho
        ${mostrarTodos ? '' : 'WHERE ativo = true'}
        ORDER BY nome`
    );
    res.json(rows);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// GET /tipos-trabalho/:id
router.get('/:id', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM tipo_trabalho WHERE id_tipo_trabalho = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ erro: 'Tipo de trabalho não encontrado' });
    res.json(rows[0]);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// POST /tipos-trabalho — criar (só administrador)
//   Body: { "nome": "Coroa", "descricao": "opcional" }
router.post('/', exigirPerfil('administrador'), async (req, res) => {
  const { nome, descricao } = req.body;
  if (!nome) return res.status(400).json({ erro: 'O nome é obrigatório' });
  try {
    const { rows } = await pool.query(
      'INSERT INTO tipo_trabalho (nome, descricao, ativo) VALUES ($1, $2, true) RETURNING *',
      [nome, descricao || null]
    );
    res.status(201).json(rows[0]);
  } catch (erro) {
    if (erro.code === '23505') return res.status(409).json({ erro: 'Já existe um tipo de trabalho com esse nome' });
    res.status(500).json({ erro: erro.message });
  }
});

// PUT /tipos-trabalho/:id — editar (só administrador)
router.put('/:id', exigirPerfil('administrador'), async (req, res) => {
  const { nome, descricao, ativo } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE tipo_trabalho
          SET nome = COALESCE($1, nome), descricao = COALESCE($2, descricao), ativo = COALESCE($3, ativo)
        WHERE id_tipo_trabalho = $4
        RETURNING *`,
      [nome, descricao, ativo, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ erro: 'Tipo de trabalho não encontrado' });
    res.json(rows[0]);
  } catch (erro) {
    if (erro.code === '23505') return res.status(409).json({ erro: 'Já existe um tipo de trabalho com esse nome' });
    res.status(500).json({ erro: erro.message });
  }
});

// DELETE /tipos-trabalho/:id — desativar (só administrador)
router.delete('/:id', exigirPerfil('administrador'), async (req, res) => {
  try {
    const { rows } = await pool.query(
      'UPDATE tipo_trabalho SET ativo = false WHERE id_tipo_trabalho = $1 RETURNING *',
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ erro: 'Tipo de trabalho não encontrado' });
    res.json({ mensagem: 'Tipo de trabalho desativado', tipo_trabalho: rows[0] });
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

module.exports = router;

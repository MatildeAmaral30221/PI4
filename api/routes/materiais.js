const express = require('express');
const pool = require('../db');
const { verificarToken, exigirPerfil } = require('../middleware/auth');

const router = express.Router();

// Todas as rotas deste ficheiro exigem sessão iniciada
router.use(verificarToken);

// GET /materiais — listar (por omissão só os ativos; ?todos=true mostra todos)
router.get('/', async (req, res) => {
  try {
    const mostrarTodos = req.query.todos === 'true';
    const { rows } = await pool.query(
      `SELECT * FROM material
        ${mostrarTodos ? '' : 'WHERE ativo = true'}
        ORDER BY nome`
    );
    res.json(rows);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// GET /materiais/:id — ver um material
router.get('/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM material WHERE id_material = $1',
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ erro: 'Material não encontrado' });
    res.json(rows[0]);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// POST /materiais — criar (só administrador)
router.post('/', exigirPerfil('administrador'), async (req, res) => {
  const { nome, descricao } = req.body;
  if (!nome) return res.status(400).json({ erro: 'O nome é obrigatório' });

  try {
    const { rows } = await pool.query(
      `INSERT INTO material (nome, descricao, ativo)
       VALUES ($1, $2, true)
       RETURNING *`,
      [nome, descricao || null]
    );
    res.status(201).json(rows[0]);
  } catch (erro) {
    if (erro.code === '23505') {
      return res.status(409).json({ erro: 'Já existe um material com esse nome' });
    }
    res.status(500).json({ erro: erro.message });
  }
});

// PUT /materiais/:id — editar (só administrador)
router.put('/:id', exigirPerfil('administrador'), async (req, res) => {
  const { nome, descricao, ativo } = req.body;

  try {
    const { rows } = await pool.query(
      `UPDATE material
          SET nome = COALESCE($1, nome),
              descricao = COALESCE($2, descricao),
              ativo = COALESCE($3, ativo)
        WHERE id_material = $4
        RETURNING *`,
      [nome, descricao, ativo, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ erro: 'Material não encontrado' });
    res.json(rows[0]);
  } catch (erro) {
    if (erro.code === '23505') {
      return res.status(409).json({ erro: 'Já existe um material com esse nome' });
    }
    res.status(500).json({ erro: erro.message });
  }
});

// DELETE /materiais/:id — desativar (só administrador)
router.delete('/:id', exigirPerfil('administrador'), async (req, res) => {
  try {
    const { rows } = await pool.query(
      `UPDATE material SET ativo = false
        WHERE id_material = $1
        RETURNING *`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ erro: 'Material não encontrado' });
    res.json({ mensagem: 'Material desativado', material: rows[0] });
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

module.exports = router;
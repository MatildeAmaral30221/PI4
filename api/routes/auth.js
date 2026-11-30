const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');

const router = express.Router();

// POST /auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ erro: 'Email e palavra-passe são obrigatórios' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT u.id_utilizador, u.nome, u.email, u.password_hash, u.perfil, u.ativo,
              c.id_cliente,
              col.id_colaborador,
              COALESCE(col.permissao_recepcionista, false) AS rececionista
         FROM utilizador u
         LEFT JOIN cliente c ON c.id_utilizador = u.id_utilizador
         LEFT JOIN colaborador col ON col.id_utilizador = u.id_utilizador
        WHERE LOWER(u.email) = LOWER($1)`,
      [email]
    );

    const u = rows[0];
    if (!u || !u.ativo) {
      return res.status(401).json({ erro: 'Credenciais inválidas' });
    }

    const passwordCerta = await bcrypt.compare(password, u.password_hash || '');
    if (!passwordCerta) {
      return res.status(401).json({ erro: 'Credenciais inválidas' });
    }

    const dados = {
      id_utilizador: u.id_utilizador,
      perfil: u.perfil,
      id_cliente: u.id_cliente,
      id_colaborador: u.id_colaborador,
      rececionista: u.rececionista
    };

    const token = jwt.sign(dados, process.env.JWT_SECRET, { expiresIn: '8h' });

    res.json({ token, utilizador: { ...dados, nome: u.nome, email: u.email } });
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// GET /auth/me — devolve quem está com sessão iniciada
router.get('/me', verificarToken, (req, res) => {
  res.json(req.utilizador);
});

module.exports = router;
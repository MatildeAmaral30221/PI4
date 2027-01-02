const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');
const { validarConta, criarUtilizador } = require('../utils/utilizadores');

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

// POST /auth/registar
router.post('/registar', async (req, res) => {
  const {
    nome,
    nome_entidade,
    nif,
    telefone,
    email,
    password
  } = req.body;

  // Validar os dados da conta
  const erros = validarConta({ nome, email, password });

  if (erros.length > 0) {
    return res.status(400).json({ erros });
  }

  // Validar os dados da entidade
  if (!nome_entidade || !nome_entidade.trim()) {
    return res.status(400).json({
      erro: 'Indique o nome da clínica ou entidade.'
    });
  }

  // O nome da entidade tem de conter pelo menos uma letra
  if (!/^[\p{L}\p{M}\s.'’-]+$/u.test(nome_entidade.trim())) {
  return res.status(400).json({
    erro: 'O nome da clínica ou entidade não pode conter números ou caracteres inválidos.'
  });
}

  const nifLimpo = String(nif || '').replace(/\s/g, '');

  if (!/^\d{9}$/.test(nifLimpo)) {
    return res.status(400).json({
      erro: 'O NIF deve ter exatamente 9 algarismos.'
    });
  }

  const ligacao = await pool.connect();

  try {
    await ligacao.query('BEGIN');

    // Verificar se o email já está registado
    const emailExistente = await ligacao.query(
      `SELECT id_utilizador
         FROM utilizador
        WHERE LOWER(email) = LOWER($1)`,
      [email.trim()]
    );

    if (emailExistente.rows.length > 0) {
      await ligacao.query('ROLLBACK');

      return res.status(409).json({
        erro: 'Este email já está associado a uma conta.'
      });
    }

    // Verificar se o NIF já está registado
    const nifExistente = await ligacao.query(
      `SELECT id_cliente
         FROM cliente
        WHERE nif = $1`,
      [nifLimpo]
    );

    if (nifExistente.rows.length > 0) {
      await ligacao.query('ROLLBACK');

      return res.status(409).json({
        erro: 'Este NIF já está associado a uma entidade.'
      });
    }

    // Criar utilizador com perfil de cliente
    const utilizador = await criarUtilizador(ligacao, {
      nome: nome.trim(),
      email: email.trim(),
      password,
      perfil: 'cliente'
    });

    // Criar a entidade associada ao utilizador
    const resultadoCliente = await ligacao.query(
      `INSERT INTO cliente
        (id_utilizador, nome_entidade, nif, telefone, email)
       VALUES ($1, $2, $3, $4, LOWER($5))
       RETURNING id_cliente, nome_entidade, nif`,
      [
        utilizador.id_utilizador,
        nome_entidade.trim(),
        nifLimpo,
        telefone ? telefone.trim() : null,
        email.trim()
      ]
    );

    await ligacao.query('COMMIT');

    res.status(201).json({
      mensagem: 'Conta criada com sucesso!',
      utilizador: {
        id_utilizador: utilizador.id_utilizador,
        nome: utilizador.nome,
        email: utilizador.email,
        perfil: utilizador.perfil
      },
      cliente: resultadoCliente.rows[0]
    });

  } catch (erro) {
    await ligacao.query('ROLLBACK');

    console.error('Erro ao registar cliente:', erro);

    res.status(500).json({
      erro: 'Não foi possível criar a conta.'
    });

  } finally {
    ligacao.release();
  }
});

// GET /auth/me — devolve quem está com sessão iniciada
//   INTEGRAÇÃO: devolve também o nome e o email (não estão no token),
//   para as páginas mostrarem o nome de quem entrou
router.get('/me', verificarToken, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT nome, email FROM utilizador WHERE id_utilizador = $1',
      [req.utilizador.id_utilizador]
    );
    res.json({ ...req.utilizador, ...(rows[0] || {}) });
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

module.exports = router;
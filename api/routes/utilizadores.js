
const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { verificarToken, exigirPerfil } = require('../middleware/auth');
const { TAMANHO_MIN_PASSWORD } = require('../utils/utilizadores');

const router = express.Router();
router.use(verificarToken);

// GET /utilizadores — listar todas as contas (só administrador)
//   ?perfil=cliente|colaborador|administrador
router.get('/', exigirPerfil('administrador'), async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id_utilizador, nome, email, perfil, ativo
         FROM utilizador
        WHERE ($1::text IS NULL OR perfil = $1)
        ORDER BY nome`,
      [req.query.perfil || null]
    );
    res.json(rows);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// PATCH /utilizadores/me/password — o próprio utilizador muda a sua palavra-passe
// Body: { "password_atual": "...", "password_nova": "..." }
router.patch('/me/password', async (req, res) => {
  const { password_atual, password_nova } = req.body;

  if (!password_atual || !password_nova) {
    return res.status(400).json({ erro: 'Indique a palavra-passe atual e a nova' });
  }

  if (password_nova.length < TAMANHO_MIN_PASSWORD) {
    return res.status(400).json({
      erro: `A palavra-passe nova tem de ter pelo menos ${TAMANHO_MIN_PASSWORD} caracteres`
    });
  }

  try {
    const { rows } = await pool.query(
      'SELECT password_hash FROM utilizador WHERE id_utilizador = $1',
      [req.utilizador.id_utilizador]
    );

    if (!rows[0] || !(await bcrypt.compare(password_atual, rows[0].password_hash || ''))) {
      return res.status(400).json({ erro: 'A palavra-passe atual está errada' });
    }

    const hash = await bcrypt.hash(password_nova, 10);

    await pool.query(
      'UPDATE utilizador SET password_hash = $1 WHERE id_utilizador = $2',
      [hash, req.utilizador.id_utilizador]
    );

    res.json({ mensagem: 'Palavra-passe alterada' });
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// PATCH /utilizadores/:id/password — o administrador define uma palavra-passe nova
// Body: { "password_nova": "..." }
router.patch('/:id/password', exigirPerfil('administrador'), async (req, res) => {
  const { password_nova } = req.body;

  if (!password_nova || password_nova.length < TAMANHO_MIN_PASSWORD) {
    return res.status(400).json({
      erro: `A palavra-passe tem de ter pelo menos ${TAMANHO_MIN_PASSWORD} caracteres`
    });
  }

  try {
    const hash = await bcrypt.hash(password_nova, 10);

    const { rowCount } = await pool.query(
      'UPDATE utilizador SET password_hash = $1 WHERE id_utilizador = $2',
      [hash, req.params.id]
    );

    if (!rowCount) {
      return res.status(404).json({ erro: 'Utilizador não encontrado' });
    }

    res.json({ mensagem: 'Palavra-passe definida' });
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// PATCH /utilizadores/:id/ativo — ativar ou desativar uma conta (só administrador)
// Body: { "ativo": false }
router.patch('/:id/ativo', exigirPerfil('administrador'), async (req, res) => {
  if (typeof req.body.ativo !== 'boolean') {
    return res.status(400).json({ erro: 'Indique "ativo": true ou false' });
  }

  if (Number(req.params.id) === req.utilizador.id_utilizador && req.body.ativo === false) {
    return res.status(400).json({ erro: 'Não pode desativar a sua própria conta' });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE utilizador
          SET ativo = $1
        WHERE id_utilizador = $2
        RETURNING id_utilizador, nome, email, perfil, ativo`,
      [req.body.ativo, req.params.id]
    );

    if (!rows[0]) {
      return res.status(404).json({ erro: 'Utilizador não encontrado' });
    }

    res.json(rows[0]);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// PUT /utilizadores/:id — alterar apenas o perfil da conta (só administrador)
// Body: { "perfil": "cliente" | "colaborador" | "administrador" }
router.put('/:id', exigirPerfil('administrador'), async (req, res) => {
  const id = Number(req.params.id);
  const perfil = String(req.body.perfil || '').trim().toLowerCase();

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ erro: 'Identificador inválido' });
  }

  const perfisPermitidos = ['administrador', 'colaborador', 'cliente'];

  if (!perfisPermitidos.includes(perfil)) {
    return res.status(400).json({ erro: 'Perfil inválido' });
  }

  if (id === req.utilizador.id_utilizador && perfil !== 'administrador') {
    return res.status(400).json({
      erro: 'Não pode retirar o perfil de administrador da sua própria conta'
    });
  }

  const ligacao = await pool.connect();
  try {
    await ligacao.query('BEGIN');

    const { rows } = await ligacao.query(
      `UPDATE utilizador
          SET perfil = $1
        WHERE id_utilizador = $2
        RETURNING id_utilizador, nome, email, perfil, ativo`,
      [perfil, id]
    );

    if (!rows[0]) {
      await ligacao.query('ROLLBACK');
      return res.status(404).json({ erro: 'Utilizador não encontrado' });
    }

    // INTEGRAÇÃO: cada perfil precisa do seu registo na base de dados
    //   colaborador → registo na tabela "colaborador" (cria-se se não existir)
    //   cliente     → registo na tabela "cliente" (tem NIF e nome da entidade,
    //                 por isso tem de ser criado na página Clientes)
    if (perfil === 'colaborador') {
      await ligacao.query(
        `INSERT INTO colaborador (id_utilizador, permissao_recepcionista, ativo)
         SELECT $1, false, true
          WHERE NOT EXISTS (SELECT 1 FROM colaborador WHERE id_utilizador = $1)`,
        [id]
      );
    }
    if (perfil === 'cliente') {
      const cliente = await ligacao.query('SELECT 1 FROM cliente WHERE id_utilizador = $1', [id]);
      if (!cliente.rows.length) {
        await ligacao.query('ROLLBACK');
        return res.status(409).json({
          erro: 'Esta conta não tem dados de cliente (NIF, nome da clínica). Crie o cliente na página Clientes.'
        });
      }
    }

    await ligacao.query('COMMIT');
    res.json({
      mensagem: 'Perfil atualizado com sucesso. A alteração aplica-se quando a pessoa voltar a iniciar sessão.',
      utilizador: rows[0]
    });
  } catch (erro) {
    await ligacao.query('ROLLBACK');
    res.status(500).json({ erro: erro.message });
  } finally {
    ligacao.release();
  }
});

// DELETE /utilizadores/:id — eliminar uma conta (só administrador)
router.delete('/:id', exigirPerfil('administrador'), async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ erro: 'Identificador inválido' });
  }

  if (id === req.utilizador.id_utilizador) {
    return res.status(400).json({
      erro: 'Não pode eliminar a sua própria conta'
    });
  }

  try {
    const { rows } = await pool.query(
      `DELETE FROM utilizador
        WHERE id_utilizador = $1
        RETURNING id_utilizador, nome`,
      [id]
    );

    if (!rows[0]) {
      return res.status(404).json({ erro: 'Utilizador não encontrado' });
    }

    res.json({
      mensagem: 'Conta eliminada com sucesso',
      utilizador: rows[0]
    });
  } catch (erro) {
    if (erro.code === '23503') {
      return res.status(409).json({
        erro: 'Não é possível eliminar esta conta porque existem registos associados. A conta não foi eliminada.'
      });
    }

    res.status(500).json({ erro: erro.message });
  }
});

module.exports = router;

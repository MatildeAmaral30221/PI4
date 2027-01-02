const express = require('express');
const pool = require('../db');
const { verificarToken, exigirPerfil } = require('../middleware/auth');

const router = express.Router();

// Todas as rotas deste ficheiro exigem sessão iniciada
router.use(verificarToken);

// Verifica se um médico está associado ao cliente com sessão iniciada
async function medicoPertenceAoCliente(idMedico, idCliente) {
  const { rows } = await pool.query(
    'SELECT 1 FROM cliente_medico WHERE id_medico = $1 AND id_cliente = $2',
    [idMedico, idCliente]
  );
  return rows.length > 0;
}

// GET /medicos — listar
//   Administrador e colaborador: todos os médicos
//   Cliente: só os médicos associados a si
//   ?pesquisa=texto filtra pelo nome
//   ?id_cliente=2 (laboratório) mostra só os médicos desse cliente
router.get('/', async (req, res) => {
  try {
    const { perfil, id_cliente } = req.utilizador;
    const pesquisa = req.query.pesquisa ? `%${req.query.pesquisa}%` : null;

    let sql;
    let valores;

    if (perfil === 'cliente') {
      sql = `SELECT m.*
               FROM medico m
               JOIN cliente_medico cm ON cm.id_medico = m.id_medico
              WHERE cm.id_cliente = $1
                AND ($2::text IS NULL OR m.nome ILIKE $2)
              ORDER BY m.nome`;
      valores = [id_cliente, pesquisa];
    } else if (req.query.id_cliente) {
      // INTEGRAÇÃO: ?id_cliente=2 → só os médicos associados a esse cliente
      //   (usado no formulário "Criar novo trabalho" do administrador)
      sql = `SELECT m.*
               FROM medico m
               JOIN cliente_medico cm ON cm.id_medico = m.id_medico
              WHERE cm.id_cliente = $1
                AND ($2::text IS NULL OR m.nome ILIKE $2)
              ORDER BY m.nome`;
      valores = [req.query.id_cliente, pesquisa];
    } else {
      sql = `SELECT m.*
               FROM medico m
              WHERE ($1::text IS NULL OR m.nome ILIKE $1)
              ORDER BY m.nome`;
      valores = [pesquisa];
    }

    const { rows } = await pool.query(sql, valores);
    res.json(rows);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// GET /medicos/:id — ver um médico, com as clínicas/clientes associados
router.get('/:id', async (req, res) => {
  try {
    const { perfil, id_cliente } = req.utilizador;
    const idMedico = req.params.id;

    if (perfil === 'cliente' && !(await medicoPertenceAoCliente(idMedico, id_cliente))) {
      return res.status(404).json({ erro: 'Médico não encontrado' });
    }

    const { rows } = await pool.query('SELECT * FROM medico WHERE id_medico = $1', [idMedico]);
    if (!rows[0]) return res.status(404).json({ erro: 'Médico não encontrado' });

    const medico = rows[0];

    // O cliente não vê as outras clínicas a que o médico está associado
    if (perfil !== 'cliente') {
      const clientes = await pool.query(
        `SELECT c.id_cliente, c.nome_entidade
           FROM cliente_medico cm
           JOIN cliente c ON c.id_cliente = cm.id_cliente
          WHERE cm.id_medico = $1
          ORDER BY c.nome_entidade`,
        [idMedico]
      );
      medico.clientes = clientes.rows;
    }

    res.json(medico);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// POST /medicos — criar um médico
//   Administrador: pode indicar a que clientes fica associado (id_clientes: [1, 2])
//   Cliente: o médico fica automaticamente associado a si
router.post('/', exigirPerfil('administrador', 'cliente'), async (req, res) => {
  const { nome, telefone, email } = req.body;
  if (!nome) return res.status(400).json({ erro: 'O nome é obrigatório' });

  const { perfil, id_cliente } = req.utilizador;
  const idClientes = perfil === 'cliente'
    ? [id_cliente]
    : (Array.isArray(req.body.id_clientes) ? req.body.id_clientes : []);

  if (perfil === 'cliente' && !id_cliente) {
    return res.status(400).json({ erro: 'O utilizador não está associado a nenhum cliente' });
  }

  const ligacao = await pool.connect();
  try {
    await ligacao.query('BEGIN');

    const { rows } = await ligacao.query(
      `INSERT INTO medico (nome, telefone, email)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [nome, telefone || null, email || null]
    );
    const medico = rows[0];

    for (const idCliente of idClientes) {
      await ligacao.query(
        'INSERT INTO cliente_medico (id_cliente, id_medico) VALUES ($1, $2)',
        [idCliente, medico.id_medico]
      );
    }

    await ligacao.query('COMMIT');
    res.status(201).json(medico);
  } catch (erro) {
    await ligacao.query('ROLLBACK');
    if (erro.code === '23503') {
      return res.status(400).json({ erro: 'Um dos clientes indicados não existe' });
    }
    if (erro.code === '23505') {
      return res.status(409).json({ erro: 'Já existe um médico com esses dados' });
    }
    res.status(500).json({ erro: erro.message });
  } finally {
    ligacao.release();
  }
});

// PUT /medicos/:id — editar (só administrador)
router.put('/:id', exigirPerfil('administrador'), async (req, res) => {
  const { nome, telefone, email } = req.body;

  try {
    const { rows } = await pool.query(
      `UPDATE medico
          SET nome = COALESCE($1, nome),
              telefone = COALESCE($2, telefone),
              email = COALESCE($3, email)
        WHERE id_medico = $4
        RETURNING *`,
      [nome, telefone, email, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ erro: 'Médico não encontrado' });
    res.json(rows[0]);
  } catch (erro) {
    if (erro.code === '23505') {
      return res.status(409).json({ erro: 'Já existe um médico com esses dados' });
    }
    res.status(500).json({ erro: erro.message });
  }
});

// DELETE /medicos/:id — eliminar (só administrador)
//   Não deixa eliminar médicos que já tenham trabalhos/encomendas associados
router.delete('/:id', exigirPerfil('administrador'), async (req, res) => {
  const ligacao = await pool.connect();
  try {
    await ligacao.query('BEGIN');
    await ligacao.query('DELETE FROM cliente_medico WHERE id_medico = $1', [req.params.id]);
    const { rows } = await ligacao.query(
      'DELETE FROM medico WHERE id_medico = $1 RETURNING *',
      [req.params.id]
    );
    if (!rows[0]) {
      await ligacao.query('ROLLBACK');
      return res.status(404).json({ erro: 'Médico não encontrado' });
    }
    await ligacao.query('COMMIT');
    res.json({ mensagem: 'Médico eliminado', medico: rows[0] });
  } catch (erro) {
    await ligacao.query('ROLLBACK');
    if (erro.code === '23503') {
      return res.status(409).json({ erro: 'Não é possível eliminar: o médico tem trabalhos associados' });
    }
    res.status(500).json({ erro: erro.message });
  } finally {
    ligacao.release();
  }
});

// POST /medicos/:id/clientes — associar o médico a um cliente
//   Administrador: indica o id_cliente no body
//   Cliente: associa a si próprio (útil quando o médico já existe noutra clínica)
router.post('/:id/clientes', exigirPerfil('administrador', 'cliente'), async (req, res) => {
  const { perfil, id_cliente } = req.utilizador;
  const idCliente = perfil === 'cliente' ? id_cliente : req.body.id_cliente;
  if (!idCliente) return res.status(400).json({ erro: 'Indique o id_cliente' });

  try {
    const existe = await medicoPertenceAoCliente(req.params.id, idCliente);
    if (existe) return res.status(409).json({ erro: 'O médico já está associado a este cliente' });

    await pool.query(
      'INSERT INTO cliente_medico (id_cliente, id_medico) VALUES ($1, $2)',
      [idCliente, req.params.id]
    );
    res.status(201).json({ mensagem: 'Associação criada' });
  } catch (erro) {
    if (erro.code === '23503') {
      return res.status(404).json({ erro: 'Médico ou cliente não encontrado' });
    }
    res.status(500).json({ erro: erro.message });
  }
});

// DELETE /medicos/:id/clientes/:idCliente — remover a associação (só administrador)
router.delete('/:id/clientes/:idCliente', exigirPerfil('administrador'), async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      'DELETE FROM cliente_medico WHERE id_medico = $1 AND id_cliente = $2',
      [req.params.id, req.params.idCliente]
    );
    if (!rowCount) return res.status(404).json({ erro: 'Associação não encontrada' });
    res.json({ mensagem: 'Associação removida' });
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

module.exports = router;

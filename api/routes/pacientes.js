const express = require('express');
const pool = require('../db');
const { verificarToken, exigirPerfil } = require('../middleware/auth');

const router = express.Router();
router.use(verificarToken);

const SEXOS = ['Masculino', 'Feminino', 'Outro'];

// A tabela paciente não está ligada diretamente ao cliente.
// Um cliente só pode ver os pacientes que já aparecem nos seus pedidos (encomendas),
// para não ver os pacientes de outras clínicas.
const SQL_PACIENTES_DO_CLIENTE =
  'SELECT DISTINCT id_paciente FROM encomenda WHERE id_cliente = $1';

async function clienteTemPaciente(idCliente, idPaciente) {
  const { rows } = await pool.query(
    'SELECT 1 FROM encomenda WHERE id_cliente = $1 AND id_paciente = $2 LIMIT 1',
    [idCliente, idPaciente]
  );
  return rows.length > 0;
}

function validar(b, parcial = false) {
  const erros = [];
  if (!parcial || b.nome !== undefined) if (!b.nome) erros.push('Indique o nome do paciente');
  if (!parcial || b.sexo !== undefined) if (!SEXOS.includes(b.sexo)) erros.push(`O sexo deve ser: ${SEXOS.join(', ')}`);
  if (!parcial || b.idade !== undefined) if (b.idade == null || !(Number(b.idade) >= 0)) erros.push('Indique uma idade válida');
  return erros;
}

// GET /pacientes — listar (?pesquisa=texto filtra pelo nome)
//   Cliente: só os pacientes dos seus pedidos
//   Laboratório: todos
router.get('/', async (req, res) => {
  try {
    const pesquisa = req.query.pesquisa ? `%${req.query.pesquisa}%` : null;
    const ehCliente = req.utilizador.perfil === 'cliente';

    const { rows } = await pool.query(
      ehCliente
        ? `SELECT * FROM paciente
            WHERE id_paciente IN (${SQL_PACIENTES_DO_CLIENTE})
              AND ($2::text IS NULL OR nome ILIKE $2)
            ORDER BY nome`
        : `SELECT * FROM paciente
            WHERE ($1::text IS NULL OR nome ILIKE $1)
            ORDER BY nome`,
      ehCliente ? [req.utilizador.id_cliente, pesquisa] : [pesquisa]
    );
    res.json(rows);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// GET /pacientes/:id
router.get('/:id', async (req, res) => {
  try {
    if (req.utilizador.perfil === 'cliente' &&
        !(await clienteTemPaciente(req.utilizador.id_cliente, req.params.id))) {
      return res.status(404).json({ erro: 'Paciente não encontrado' });
    }
    const { rows } = await pool.query('SELECT * FROM paciente WHERE id_paciente = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ erro: 'Paciente não encontrado' });
    res.json(rows[0]);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// POST /pacientes — criar (administrador ou cliente)
//   Body: { "nome": "Ana Costa", "sexo": "Feminino", "idade": 45 }
//   Nota: também é possível criar o paciente diretamente ao criar um trabalho
router.post('/', exigirPerfil('administrador', 'cliente'), async (req, res) => {
  const erros = validar(req.body);
  if (erros.length) return res.status(400).json({ erro: 'Dados inválidos', detalhes: erros });
  try {
    const { rows } = await pool.query(
      'INSERT INTO paciente (nome, sexo, idade) VALUES ($1, $2, $3) RETURNING *',
      [req.body.nome, req.body.sexo, req.body.idade]
    );
    res.status(201).json(rows[0]);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// PUT /pacientes/:id — editar
//   Administrador: qualquer paciente
//   Cliente: só os pacientes dos seus pedidos
router.put('/:id', exigirPerfil('administrador', 'cliente'), async (req, res) => {
  const erros = validar(req.body, true);
  if (erros.length) return res.status(400).json({ erro: 'Dados inválidos', detalhes: erros });
  try {
    if (req.utilizador.perfil === 'cliente' &&
        !(await clienteTemPaciente(req.utilizador.id_cliente, req.params.id))) {
      return res.status(404).json({ erro: 'Paciente não encontrado' });
    }
    const { nome, sexo, idade } = req.body;
    const { rows } = await pool.query(
      `UPDATE paciente
          SET nome = COALESCE($1, nome), sexo = COALESCE($2, sexo), idade = COALESCE($3, idade)
        WHERE id_paciente = $4
        RETURNING *`,
      [nome, sexo, idade, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ erro: 'Paciente não encontrado' });
    res.json(rows[0]);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// DELETE /pacientes/:id — eliminar (só administrador; não deixa se tiver trabalhos)
router.delete('/:id', exigirPerfil('administrador'), async (req, res) => {
  try {
    const { rows } = await pool.query('DELETE FROM paciente WHERE id_paciente = $1 RETURNING *', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ erro: 'Paciente não encontrado' });
    res.json({ mensagem: 'Paciente eliminado', paciente: rows[0] });
  } catch (erro) {
    if (erro.code === '23503') return res.status(409).json({ erro: 'Não é possível eliminar: o paciente tem trabalhos associados' });
    res.status(500).json({ erro: erro.message });
  }
});

module.exports = router;

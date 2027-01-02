const express = require('express');
const pool = require('../db');
const { verificarToken, exigirPerfil } = require('../middleware/auth');

// INTEGRAÇÃO: lista de TODAS as notas (página "Notas" do administrador).
// As notas pertencem sempre a um trabalho; para criar ou editar usa-se
// /trabalhos/:idTrabalho/notas (routes/notas.js).
const router = express.Router();
router.use(verificarToken);

const SELECT_NOTAS = `
  SELECT n.id_nota, n.id_trabalho, n.conteudo, n.visibilidade,
         n.data_criacao, n.data_edicao, n.id_colaborador,
         COALESCE(u.nome, 'Laboratório') AS autor,
         p.nome AS paciente, c.nome_entidade AS cliente
    FROM nota n
    JOIN trabalho t ON t.id_trabalho = n.id_trabalho
    JOIN encomenda e ON e.id_encomenda = t.id_encomenda
    LEFT JOIN paciente p ON p.id_paciente = e.id_paciente
    LEFT JOIN cliente c ON c.id_cliente = e.id_cliente
    LEFT JOIN colaborador col ON col.id_colaborador = n.id_colaborador
    LEFT JOIN utilizador u ON u.id_utilizador = col.id_utilizador`;

// GET /notas — todas as notas, das mais recentes para as mais antigas
//   200 = OK · 401 = sem sessão · 403 = não é do laboratório
router.get('/', exigirPerfil('administrador', 'colaborador'), async (req, res) => {
  try {
    const { rows } = await pool.query(`${SELECT_NOTAS} ORDER BY n.data_criacao DESC`);
    res.json(rows);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// GET /notas/:id — uma nota
//   200 = OK · 404 = não existe
router.get('/:id', exigirPerfil('administrador', 'colaborador'), async (req, res) => {
  try {
    const { rows } = await pool.query(`${SELECT_NOTAS} WHERE n.id_nota = $1`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ erro: 'Nota não encontrada' });
    res.json(rows[0]);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

module.exports = router;

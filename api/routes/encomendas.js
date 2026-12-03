const express = require('express');
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');

const router = express.Router();
router.use(verificarToken);

// Uma encomenda é o pedido feito por um cliente: quem pediu (cliente),
// o médico responsável, o paciente e quando foi feito/aceite.
// Cada encomenda tem um ou mais trabalhos.

// GET /encomendas — listar encomendas
//   Cliente: só as suas
//   Laboratório: todas
//   ?estado=pendente filtra pelo estado
router.get('/', async (req, res) => {
  try {
    const valores = [];
    const condicoes = [];

    if (req.utilizador.perfil === 'cliente') {
      valores.push(req.utilizador.id_cliente);
      condicoes.push(`e.id_cliente = $${valores.length}`);
    }
    if (req.query.estado) {
      valores.push(req.query.estado);
      condicoes.push(`e.estado_encomenda = $${valores.length}`);
    }

    const { rows } = await pool.query(
      `SELECT e.id_encomenda, e.estado_encomenda, e.data_criacao, e.data_aceitacao,
              e.id_cliente, c.nome_entidade AS cliente,
              e.id_medico, m.nome AS medico,
              e.id_paciente, p.nome AS paciente,
              u.nome AS criada_por,
              (SELECT COUNT(*)::int FROM trabalho t WHERE t.id_encomenda = e.id_encomenda) AS n_trabalhos
         FROM encomenda e
         LEFT JOIN cliente c ON c.id_cliente = e.id_cliente
         LEFT JOIN medico m ON m.id_medico = e.id_medico
         LEFT JOIN paciente p ON p.id_paciente = e.id_paciente
         LEFT JOIN utilizador u ON u.id_utilizador = e.id_utilizador_criacao
        ${condicoes.length ? 'WHERE ' + condicoes.join(' AND ') : ''}
        ORDER BY e.data_criacao DESC`,
      valores
    );
    res.json(rows);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// GET /encomendas/:id — uma encomenda com os seus trabalhos
router.get('/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT e.*, c.nome_entidade AS cliente, m.nome AS medico,
              p.nome AS paciente, p.sexo AS paciente_sexo, p.idade AS paciente_idade
         FROM encomenda e
         LEFT JOIN cliente c ON c.id_cliente = e.id_cliente
         LEFT JOIN medico m ON m.id_medico = e.id_medico
         LEFT JOIN paciente p ON p.id_paciente = e.id_paciente
        WHERE e.id_encomenda = $1`,
      [req.params.id]
    );
    const encomenda = rows[0];

    // Se não existe ou é de outro cliente, responde da mesma forma
    if (!encomenda || (req.utilizador.perfil === 'cliente' && encomenda.id_cliente !== req.utilizador.id_cliente)) {
      return res.status(404).json({ erro: 'Encomenda não encontrada' });
    }

    const trabalhos = await pool.query(
      `SELECT t.id_trabalho, tt.nome AS tipo_trabalho, t.natureza, t.estado_trabalho,
              t.data_criacao, t.data_limite, t.data_finalizacao
         FROM trabalho t
         LEFT JOIN tipo_trabalho tt ON tt.id_tipo_trabalho = t.id_tipo_trabalho
        WHERE t.id_encomenda = $1
        ORDER BY t.id_trabalho`,
      [encomenda.id_encomenda]
    );
    encomenda.trabalhos = trabalhos.rows;

    res.json(encomenda);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

module.exports = router;

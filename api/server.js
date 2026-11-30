require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./db');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/auth', require('./routes/auth'));
app.use('/materiais', require('./routes/materiais'));
app.use('/medicos', require('./routes/medicos'));
app.use('/trabalhos', require('./routes/trabalhos'));

app.get('/', (req, res) => {
  res.json({ mensagem: 'API a funcionar' });
});

app.get('/teste-bd', async (req, res) => {
  try {
    const resultado = await pool.query('SELECT NOW()');
    res.json({ ligado: true, hora: resultado.rows[0].now });
  } catch (erro) {
    res.status(500).json({ ligado: false, erro: erro.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API na porta ${PORT}`));
// Ligação ao Cloudinary (serviço gratuito onde guardamos as fotografias e os ficheiros STL).
// A base de dados guarda só o LINK de cada ficheiro (coluna caminho_ficheiro).
// Os dados de acesso estão no .env (nunca no GitHub).

const cloudinary = require('cloudinary').v2;
const multer = require('multer');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Tamanho máximo de cada ficheiro: 10 MB (limite do plano gratuito do Cloudinary)
const TAMANHO_MAXIMO = 10 * 1024 * 1024;

// Cria o "recetor" de ficheiros (multer).
//   O ficheiro fica só na memória, nunca é gravado no disco do servidor.
//   aceitar(ficheiro) devolve true se o tipo de ficheiro for permitido.
function criarRecetor(aceitar, mensagemErro) {
  const recetor = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: TAMANHO_MAXIMO },
    fileFilter: (req, ficheiro, cb) => {
      if (aceitar(ficheiro)) return cb(null, true);
      const erro = new Error(mensagemErro);
      erro.status = 400;
      cb(erro);
    }
  }).single('ficheiro'); // nome do campo no formulário

  // Transforma os erros do multer em respostas 400 (pedido errado)
  return (req, res, next) => {
    recetor(req, res, (erro) => {
      if (!erro) return next();
      if (erro.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ erro: 'O ficheiro não pode ter mais de 10 MB' });
      }
      return res.status(erro.status || 400).json({ erro: erro.message });
    });
  };
}

// Envia o ficheiro (que está na memória) para o Cloudinary.
//   tipo: 'image' para fotografias, 'raw' para outros ficheiros (STL, PDF...)
//   Devolve o resultado do Cloudinary (tem o link em secure_url)
function enviarParaCloudinary(ficheiro, pasta, tipo) {
  return new Promise((resolve, reject) => {
    const envio = cloudinary.uploader.upload_stream(
      { folder: pasta, resource_type: tipo, use_filename: true, unique_filename: true },
      (erro, resultado) => (erro ? reject(erro) : resolve(resultado))
    );
    envio.end(ficheiro.buffer);
  });
}

// Apaga um ficheiro do Cloudinary a partir do link guardado na base de dados.
//   Ex.: https://res.cloudinary.com/conta/image/upload/v123/pi4/trabalho_4/foto.jpg
//        → identificador "pi4/trabalho_4/foto"
//   Se falhar, não impede a eliminação na base de dados (só fica registado na consola).
async function apagarDoCloudinary(link, tipo) {
  try {
    const depois = link.split('/upload/')[1];
    if (!depois) return;
    let identificador = depois.replace(/^v\d+\//, '');
    if (tipo === 'image') identificador = identificador.replace(/\.[^/.]+$/, '');
    await cloudinary.uploader.destroy(decodeURIComponent(identificador), { resource_type: tipo });
  } catch (erro) {
    console.error('Não foi possível apagar do Cloudinary:', erro.message);
  }
}

module.exports = { criarRecetor, enviarParaCloudinary, apagarDoCloudinary };

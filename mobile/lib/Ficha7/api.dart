import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import 'package:shared_preferences/shared_preferences.dart';

// =====================================================================
// LIGAÇÃO À API (a mesma que o backoffice usa)
// =====================================================================

// Endereço da API. Muda conforme o sítio onde a app corre:
//   Chrome (no mesmo computador da API) → http://localhost:3000
//   Emulador Android                     → http://10.0.2.2:3000
//   Telemóvel verdadeiro                 → http://IP-do-computador:3000
//   API online (no fim do projeto)       → https://endereco-no-render
const String apiUrl = 'http://10.0.2.2:3000';

// Erro devolvido pela API (ex.: "Credenciais inválidas")
class ErroApi implements Exception {
  final String mensagem;
  final int estado; // código HTTP (401, 404, 500...)
  ErroApi(this.mensagem, this.estado);

  @override
  String toString() => mensagem;
}

// ---------- Sessão (guardada no telemóvel) ----------

class Sessao {
  static String? token;
  static Map<String, dynamic>? utilizador;

  // Guarda o token e os dados do utilizador depois do login
  static Future<void> guardar(String novoToken, Map<String, dynamic> dados) async {
    token = novoToken;
    utilizador = dados;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('token', novoToken);
    await prefs.setString('utilizador', jsonEncode(dados));
  }

  // Lê a sessão guardada (quando a app volta a abrir)
  static Future<bool> carregar() async {
    final prefs = await SharedPreferences.getInstance();
    token = prefs.getString('token');
    final texto = prefs.getString('utilizador');
    utilizador = texto == null ? null : jsonDecode(texto);
    return token != null && utilizador != null;
  }

  // Termina a sessão
  static Future<void> limpar() async {
    token = null;
    utilizador = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('token');
    await prefs.remove('utilizador');
  }
}

// ---------- Pedido genérico à API ----------
//   metodo: 'GET', 'POST', 'PATCH', 'PUT' ou 'DELETE'
//   caminho: ex. '/trabalhos'
//   corpo: dados a enviar (opcional)
// Envia sempre o token (se houver). Se a API responder com erro, lança ErroApi.
Future<dynamic> pedidoApi(String metodo, String caminho, [Map<String, dynamic>? corpo]) async {
  final pedido = http.Request(metodo, Uri.parse('$apiUrl$caminho'));
  pedido.headers['Content-Type'] = 'application/json';
  if (Sessao.token != null) {
    pedido.headers['Authorization'] = 'Bearer ${Sessao.token}';
  }
  if (corpo != null) pedido.body = jsonEncode(corpo);

  http.Response resposta;
  try {
    resposta = await http.Response.fromStream(await pedido.send());
  } catch (_) {
    throw ErroApi('Não foi possível contactar a API. Confirme que está a correr (npm start).', 0);
  }

  final dados = resposta.body.isEmpty ? null : jsonDecode(resposta.body);

  // 200 a 299 = correu bem
  if (resposta.statusCode >= 200 && resposta.statusCode < 300) return dados;

  final mensagem = (dados is Map && dados['erro'] != null)
      ? dados['erro'].toString()
      : 'Erro ${resposta.statusCode}';
  throw ErroApi(mensagem, resposta.statusCode);
}

// ---------- Autenticação ----------
// POST /auth/login → { token, utilizador: { id_utilizador, perfil, nome, ... } }
//   200 = entrou · 400 = faltam dados · 401 = email ou palavra-passe errados
Future<Map<String, dynamic>> iniciarSessao(String email, String password) async {
  final dados = await pedidoApi('POST', '/auth/login', {
    'email': email.trim(),
    'password': password,
  });
  final utilizador = Map<String, dynamic>.from(dados['utilizador']);
  await Sessao.guardar(dados['token'], utilizador);
  return utilizador;
}

// ---------- Fotografias ----------
// POST /trabalhos/:id/fotografias (form-data: ficheiro + visibilidade)
//   A API guarda a imagem no Cloudinary e o link na base de dados.
//   201 = enviada · 400 = tipo errado ou mais de 10 MB · 404 = trabalho não existe
Future<dynamic> enviarFotografia(
  int idTrabalho,
  List<int> bytes,
  String nomeFicheiro, {
  String? visibilidade,
}) async {
  final pedido = http.MultipartRequest(
    'POST',
    Uri.parse('$apiUrl/trabalhos/$idTrabalho/fotografias'),
  );
  if (Sessao.token != null) {
    pedido.headers['Authorization'] = 'Bearer ${Sessao.token}';
  }

  // Tipo da imagem a partir da extensão (a API só aceita JPG, PNG e WEBP)
  final nome = nomeFicheiro.toLowerCase();
  final subtipo = nome.endsWith('.png')
      ? 'png'
      : nome.endsWith('.webp')
          ? 'webp'
          : 'jpeg';

  pedido.files.add(http.MultipartFile.fromBytes(
    'ficheiro',
    bytes,
    filename: nomeFicheiro,
    contentType: MediaType('image', subtipo),
  ));
  if (visibilidade != null) pedido.fields['visibilidade'] = visibilidade;

  http.Response resposta;
  try {
    resposta = await http.Response.fromStream(await pedido.send());
  } catch (_) {
    throw ErroApi('Não foi possível contactar a API. Confirme que está a correr (npm start).', 0);
  }

  final dados = resposta.body.isEmpty ? null : jsonDecode(resposta.body);
  if (resposta.statusCode >= 200 && resposta.statusCode < 300) return dados;

  final mensagem = (dados is Map && dados['erro'] != null)
      ? dados['erro'].toString()
      : 'Erro ${resposta.statusCode}';
  throw ErroApi(mensagem, resposta.statusCode);
}

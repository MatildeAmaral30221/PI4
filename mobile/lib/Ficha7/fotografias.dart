import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'api.dart';
import 'tema.dart';

// =====================================================================
// FOTOGRAFIAS DE UM TRABALHO (parte da Rute)
// Peça que os colegas podem pôr na página do detalhe do trabalho:
//   SeccaoFotografias(idTrabalho: 4)
// Mostra as fotografias do trabalho e deixa tirar ou escolher novas.
// =====================================================================
class SeccaoFotografias extends StatefulWidget {
  const SeccaoFotografias({super.key, required this.idTrabalho});

  final int idTrabalho;

  @override
  State<SeccaoFotografias> createState() => _SeccaoFotografiasState();
}

class _SeccaoFotografiasState extends State<SeccaoFotografias> {
  final ImagePicker _seletor = ImagePicker();

  List<dynamic> _fotografias = [];
  bool _aCarregar = true;
  bool _aEnviar = false;
  String _visibilidade = 'interna'; // só o laboratório escolhe

  bool get _cliente => Sessao.utilizador?['perfil'] == 'cliente';

  @override
  void initState() {
    super.initState();
    _carregar();
  }

  // Se o trabalho mudar, volta a carregar as fotografias
  @override
  void didUpdateWidget(SeccaoFotografias antigo) {
    super.didUpdateWidget(antigo);
    if (antigo.idTrabalho != widget.idTrabalho) _carregar();
  }

  void _mensagem(String texto) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(texto)));
  }

  // GET /trabalhos/:id/fotografias (a API já filtra o que o cliente pode ver)
  Future<void> _carregar() async {
    setState(() => _aCarregar = true);
    try {
      final lista = await pedidoApi('GET', '/trabalhos/${widget.idTrabalho}/fotografias');
      setState(() => _fotografias = lista as List<dynamic>);
    } on ErroApi catch (erro) {
      setState(() => _fotografias = []);
      _mensagem(erro.mensagem);
    } finally {
      if (mounted) setState(() => _aCarregar = false);
    }
  }

  // Tirar fotografia (câmara) ou escolher da galeria, e enviar para a API
  Future<void> _adicionar(ImageSource origem) async {
    final XFile? imagem = await _seletor.pickImage(
      source: origem,
      maxWidth: 2000,   // reduz o tamanho para ficar abaixo dos 10 MB
      imageQuality: 85,
    );
    if (imagem == null) return; // o utilizador cancelou

    setState(() => _aEnviar = true);
    try {
      final bytes = await imagem.readAsBytes();
      await enviarFotografia(
        widget.idTrabalho,
        bytes,
        imagem.name,
        visibilidade: _cliente ? null : _visibilidade,
      );
      _mensagem('Fotografia enviada.');
      await _carregar();
    } on ErroApi catch (erro) {
      _mensagem(erro.mensagem);
    } finally {
      if (mounted) setState(() => _aEnviar = false);
    }
  }

  // DELETE /trabalhos/:id/fotografias/:idFotografia (quem enviou ou o administrador)
  Future<void> _remover(dynamic foto) async {
    final confirmar = await showDialog<bool>(
      context: context,
      builder: (contexto) => AlertDialog(
        title: const Text('Remover fotografia'),
        content: const Text('Tens a certeza de que pretendes remover esta fotografia?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(contexto, false), child: const Text('Cancelar')),
          TextButton(onPressed: () => Navigator.pop(contexto, true), child: const Text('Remover')),
        ],
      ),
    );
    if (confirmar != true) return;

    try {
      await pedidoApi('DELETE', '/trabalhos/${widget.idTrabalho}/fotografias/${foto['id_fotografia']}');
      _mensagem('Fotografia removida.');
      await _carregar();
    } on ErroApi catch (erro) {
      _mensagem(erro.mensagem);
    }
  }

  // Abrir a fotografia em grande
  void _ampliar(dynamic foto) {
    showDialog(
      context: context,
      builder: (contexto) => Dialog(
        insetPadding: const EdgeInsets.all(12),
        child: InteractiveViewer(child: Image.network(foto['caminho_ficheiro'])),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final meuId = Sessao.utilizador?['id_utilizador'];
    final souAdmin = Sessao.utilizador?['perfil'] == 'administrador';

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Expanded(
                  child: Text('Fotografias',
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600, color: Cores.texto)),
                ),
                Text('${_fotografias.length}', style: const TextStyle(color: Cores.secundaria)),
              ],
            ),
            const SizedBox(height: 12),

            // Visibilidade (só para o laboratório)
            if (!_cliente)
              DropdownButtonFormField<String>(
                initialValue: _visibilidade,
                decoration: const InputDecoration(labelText: 'Visibilidade'),
                items: const [
                  DropdownMenuItem(value: 'interna', child: Text('Apenas informação interna')),
                  DropdownMenuItem(value: 'cliente', child: Text('Disponível ao cliente')),
                ],
                onChanged: (valor) => setState(() => _visibilidade = valor ?? 'interna'),
              ),
            if (!_cliente) const SizedBox(height: 12),

            // Botões: câmara e galeria
            Row(
              children: [
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: _aEnviar ? null : () => _adicionar(ImageSource.camera),
                    icon: const Icon(Icons.photo_camera),
                    label: const Text('Câmara'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _aEnviar ? null : () => _adicionar(ImageSource.gallery),
                    icon: const Icon(Icons.photo_library),
                    label: const Text('Galeria'),
                  ),
                ),
              ],
            ),
            if (_aEnviar)
              const Padding(
                padding: EdgeInsets.only(top: 12),
                child: LinearProgressIndicator(),
              ),
            const SizedBox(height: 16),

            // Lista das fotografias
            if (_aCarregar)
              const Center(child: CircularProgressIndicator())
            else if (_fotografias.isEmpty)
              const Text('Ainda não existem fotografias neste trabalho.',
                  style: TextStyle(color: Cores.secundaria))
            else
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: _fotografias.map((foto) {
                  final podeRemover = souAdmin || foto['id_utilizador'] == meuId;
                  return GestureDetector(
                    onTap: () => _ampliar(foto),
                    onLongPress: podeRemover ? () => _remover(foto) : null,
                    child: Stack(
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(8),
                          child: Image.network(
                            foto['caminho_ficheiro'],
                            width: 96,
                            height: 96,
                            fit: BoxFit.cover,
                          ),
                        ),
                        // Etiqueta: interna (cinzento) ou visível ao cliente (verde)
                        Positioned(
                          left: 4,
                          bottom: 4,
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                              color: foto['visibilidade'] == 'cliente' ? Cores.verde : Cores.preto,
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              foto['visibilidade'] == 'cliente' ? 'Cliente' : 'Interna',
                              style: const TextStyle(color: Colors.white, fontSize: 10),
                            ),
                          ),
                        ),
                      ],
                    ),
                  );
                }).toList(),
              ),
            if (_fotografias.isNotEmpty)
              const Padding(
                padding: EdgeInsets.only(top: 10),
                child: Text('Toque para ampliar. Mantenha premido para remover (só as suas).',
                    style: TextStyle(fontSize: 11, color: Cores.secundaria)),
              ),
          ],
        ),
      ),
    );
  }
}

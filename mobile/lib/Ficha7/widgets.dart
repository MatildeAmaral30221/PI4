import 'package:flutter/material.dart';
import 'tema.dart';

// Logótipo do laboratório.
class LogoLab extends StatelessWidget {
  const LogoLab({super.key, this.tamanho = 34});

  final double tamanho;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          'LAB',
          style: TextStyle(
            fontSize: tamanho,
            fontWeight: FontWeight.w100,
            color: Cores.primaria,
          ),
        ),
        Text(
          'Catarina Domingos',
          style: TextStyle(
            fontSize: tamanho * 0.2,
            fontStyle: FontStyle.italic,
            color: Cores.texto,
          ),
        ),
      ],
    );
  }
}

// Título e subtítulo no topo dos ecrãs.
class Cabecalho extends StatelessWidget {
  const Cabecalho({
    super.key,
    required this.titulo,
    required this.subtitulo,
  });

  final String titulo;
  final String subtitulo;

  @override
  Widget build(BuildContext context) {
    // Mesmo estilo do topo das páginas do backoffice:
    // título escuro e subtítulo cinzento por baixo, com uma linha dourada
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(width: 32, height: 3, color: Cores.primaria),
        const SizedBox(height: 10),
        Text(
          titulo,
          style: const TextStyle(
            fontSize: 26,
            fontWeight: FontWeight.w600,
            color: Cores.texto,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          subtitulo,
          style: const TextStyle(fontSize: 13, color: Cores.secundaria),
        ),
      ],
    );
  }
}

// Cartão branco com o conteúdo lá dentro.
class Cartao extends StatelessWidget {
  const Cartao({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Card(
      color: Colors.white,
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: child,
      ),
    );
  }
}

// Linha com ícone, título, subtítulo e seta.
class ItemLista extends StatelessWidget {
  const ItemLista({
    super.key,
    required this.icone,
    required this.titulo,
    required this.subtitulo,
    this.onTap,
  });

  final IconData icone;
  final String titulo;
  final String subtitulo;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Card(
      color: Colors.white,
      margin: const EdgeInsets.only(bottom: 12),
      child: ListTile(
        leading: Icon(icone, color: Cores.primaria),
        title: Text(titulo),
        subtitle: Text(subtitulo),
        trailing: const Icon(Icons.chevron_right, color: Cores.primaria),
        onTap: onTap,
      ),
    );
  }
}

// Cartão com o resumo de um trabalho.
class CartaoTrabalho extends StatelessWidget {
  const CartaoTrabalho({
    super.key,
    required this.referencia,
    required this.tipo,
    required this.clinica,
    required this.estado,
    required this.prazo,
    required this.onTap,
  });

  final String referencia;
  final String tipo;
  final String clinica;
  final String estado;
  final String prazo;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Card(
      color: Colors.white,
      margin: const EdgeInsets.only(bottom: 12),
      child: ListTile(
        title: Text(
          tipo,
          style: const TextStyle(fontSize: 16, color: Cores.primaria),
        ),
        subtitle: Text('$referencia · $clinica\n$estado · Prazo: $prazo'),
        isThreeLine: true,
        trailing: const Icon(Icons.chevron_right, color: Cores.primaria),
        onTap: onTap,
      ),
    );
  }
}

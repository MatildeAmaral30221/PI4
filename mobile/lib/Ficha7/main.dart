import 'package:flutter/material.dart';
import 'defrotas.dart';
import 'tema.dart';

void main() {
  runApp(const MinhaApp());
}

class MinhaApp extends StatelessWidget {
  const MinhaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'LAB Catarina Domingos',
      debugShowCheckedModeBanner: false,
      theme: temaLab(), // tema com as cores do backoffice (tema.dart)
      routerConfig: rotas,
    );
  }
}

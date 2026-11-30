# Nexoferas

Jogo de tabuleiro competitivo de captura e combate entre monstros. O protótipo permite jogar uma partida local contra três IAs com estilos diferentes.

## Jogar

Com Node.js 20 ou superior, execute na raiz deste repositório.

```sh
node prototipo/servidor.mjs
```

Abra [a mesa de jogo](http://127.0.0.1:4178/). Consulte as [decisões do protótipo](prototipo/README.md) para ver como a versão digital aplica as regras da partida.

## Projeto

| Diretório | Conteúdo |
| --- | --- |
| [regras/](regras/catch_all_v2.md) | Regras vigentes e [plano de revisão das habilidades](regras/plano-habilidades.md) |
| [cartas/](cartas/) | Catálogo de monstros, habilidades, condições, treinadores e itens em CSV |
| [motor/](motor/README.md) | Leitura do catálogo e regras de combate compartilhadas |
| [simulacao/](simulacao/README.md) | Cenários, estratégias e comandos para analisar duração e balanceamento |
| [prototipo/](prototipo/README.md) | Interface HTML, fluxo da partida e estratégias dos três rivais |
| [editor/central.html](editor/central.html) | Central local de monstros, habilidades e imagens |
| [imagens/](imagens/README.md) | Gerador de ilustrações das cartas pelo OpenRouter |
| [arquivo/](arquivo/README.md) | Regras antigas, scripts experimentais, catálogos intermediários e resultados históricos |

Para abrir a central de configuração, execute `node prototipo/servidor.mjs` na raiz do projeto e acesse [http://127.0.0.1:4178/editor/](http://127.0.0.1:4178/editor/). A central carrega os CSVs automaticamente e reúne a edição de monstros, habilidades, condições, treinadores e itens, revisão de artes e enquadramento. O botão de salvar grava em conjunto as alterações pendentes; o servidor valida o catálogo e recusa a gravação se o arquivo tiver mudado fora da central. Os textos editados não alteram automaticamente as regras implementadas no motor. A central funciona somente no servidor local. Nela é possível criar monstros, vincular habilidades e evoluções e editar também treinadores e itens. As habilidades herdadas são calculadas pela progressão da forma anterior. Habilidades novas ficam em rascunho até terem sua lógica implementada no motor: nesse caso, as alterações da central são salvas em `editor/rascunho-catalogo.json`, enquanto o jogo continua usando os CSVs ativos. Passivas novas ou com texto alterado também permanecem em rascunho, pois o motor pode continuar executando a regra antiga mesmo quando o nome não muda. Peça à IA para implementar e revisar essas passivas e reconciliar o rascunho com os CSVs ativos; para habilidades novas, após a implementação, salve novamente para aplicar o catálogo. Alterações em uma habilidade compartilhada afetam todas as cartas que a usam.

## Validar e simular

```sh
node --test motor/testes/*.test.mjs simulacao/testes/*.test.mjs prototipo/testes/*.test.mjs
node simulacao/simular.mjs pares
node simulacao/simular.mjs duracao
```

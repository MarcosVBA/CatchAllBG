# Nexoferas v2 — protótipo

Jogue uma partida local contra três rivais. Brasa favorece ataques, Muralha valoriza defesa e cura, e Faísca prioriza efeitos de cartas. Nas configurações avançadas da tela inicial, escolha o perfil de cada rival; nomes repetidos recebem números. Cada IA avalia escolhas legais a partir da própria visão da partida e sorteia com pesos diferentes.

## Jogar

Com Node.js 20 ou superior, execute na raiz do repositório:

```sh
node prototipo/servidor.mjs
```

Abra [a mesa de jogo](http://127.0.0.1:4178/prototipo/). A semente, os perfis e os nomes opcionais dos rivais ficam nas configurações avançadas e são guardados na sessão da aba do navegador. A mesma semente, os mesmos perfis e as mesmas escolhas humanas reproduzem a partida. O servidor aceita outra porta como primeiro argumento.

A [central de configuração](http://127.0.0.1:4178/editor/) permite editar monstros e habilidades e acessar a revisão de imagens e o enquadramento, sem selecionar arquivos. O botão de salvar grava em conjunto as alterações pendentes. Habilidades novas ficam em rascunho até receberem implementação no motor.

O [catálogo de cartas](http://127.0.0.1:4178/catalogo/) reúne monstros, habilidades, treinadores, itens e condições, com busca, filtros e visualização ampliada.

O jogo pode ser instalado como aplicativo pelo navegador em HTTPS ou no servidor local. Quando disponível, use **Instalar aplicativo**; em outros navegadores, procure a opção de instalar ou adicionar à tela inicial no menu. Depois da primeira visita, o jogo e o catálogo podem ser abertos offline; as ilustrações são guardadas conforme são carregadas, por isso uma arte ainda não visitada pode precisar de conexão.

O jogo mostra automaticamente as artes finais indicadas pela coluna `imagem` dos CSVs, quando os arquivos existem em `imagens/`. Por exemplo, escolha uma candidata do Krakon e copie-a para `imagens/monstros/1.png`. As candidatas numeradas não são exibidas automaticamente. As cartas continuam funcionando sem a imagem. Consulte o [guia de geração](../imagens/README.md).

As escolhas de monstros exibem a face da carta. Passe o mouse ou navegue até ela pelo teclado para consultar a descrição, a passiva e o progresso. A página `cartas/todas-monstros.html` reúne as cartas para impressão; após editar o catálogo, atualize-a com `node cartas/gerar-cartas.mjs`.

Para ajustar a posição das artes, inicie o servidor local e abra `http://127.0.0.1:4178/editor/enquadramento.html`. Escolha uma carta, ajuste o zoom e a posição e salve. Os ajustes são gravados em `prototipo/enquadramentos.css`, compartilhado pelo jogo e pela página de impressão. Recarregue o jogo após salvar e inclua esse arquivo nas alterações enviadas ao repositório.

## Publicar no GitHub Pages

Na configuração **Settings → Pages** do repositório, selecione **GitHub Actions** como fonte. O [workflow](../.github/workflows/pages.yml) executa os testes e publica o jogo a cada atualização na branch `main`. Também é possível iniciar a publicação em **Actions → Publicar protótipo → Run workflow**.

Para montar o mesmo pacote estático localmente, execute `bash prototipo/empacotar-pages.sh /caminho/para/diretorio-vazio` na raiz do repositório. O site usa caminhos relativos e abre a mesa de jogo pelo `index.html` do pacote.

O pacote inclui apenas artes finais presentes em `imagens/<categoria>/<id>.png`. Adicione e envie essas artes ao repositório para que o workflow de publicação as receba. As candidatas e as imagens rejeitadas são ignoradas pelo Git.

## Decisões do protótipo

- A iniciativa inicial é sorteada. Seis treinadores diferentes são sorteados e escolhidos em sequência, sem reposição. As fases de decisão giram a iniciativa entre os quatro lugares. Iniciais podem ser escolhidos em cópias independentes.
- Depois de uma captura bem-sucedida, as cartas não escolhidas voltam ao fundo da trilha. Um monstro que foge sai da disputa. Se a trilha acabar, é possível escolher outra. Com as três vazias, a fase de captura é encerrada.
- Pontos de habilidade e de melhoria usam a mesma progressão do catálogo. Evoluções consomem a posição prevista na sequência de melhorias. Um vencedor também distribui a melhoria que recebeu no duelo.
- Monstros evoluídos mantêm as habilidades inatas e desbloqueadas das formas anteriores. Após uma captura que deixe a equipe com quatro monstros, o jogador escolhe um deles para deixar ir antes de distribuir a melhoria; o recém-capturado também pode ser escolhido.
- Mapa da trilha e Poção de Força ficam disponíveis na preparação. O Mapa inicia uma captura extra, com um ponto de melhoria após a captura; a recompensa extra do ciclo é recebida na captura normal.
- Itens não gastam a ação do turno, exceto Super Cura: ela ocupa a ação e está disponível para monstros feridos. Após revelar as habilidades, Escudo Instantâneo pode ser usado contra um ataque para negar seu dano e recuperar até 4 de energia. A Armadilha Paralisante pode ignorar a habilidade rival; a própria habilidade continua em jogo. Quem possuir os dois itens decide primeiro sobre a Armadilha; se ela cancelar o ataque, o Escudo não é oferecido. Gustavo pode rerrolar uma falha de captura e dados de habilidades; no protótipo, a rerrolagem de habilidades é automática em resultados de 1 a 3.
- Cada ciclo tem dois duelos. No primeiro ciclo, uma vitória de rodada decide o duelo. Nos seguintes, são necessárias duas. Antes de cada rodada, os dois jogadores escolhem em segredo e revelam os monstros juntos. Os dois combatentes de uma rodada com vencedor ficam indisponíveis para o restante do duelo.
- Um nocaute simultâneo mantém o placar e reabre a escolha. Cada jogador pode manter seu combatente ou escolher outro disponível. No limite de 120 turnos, vence quem tiver a maior proporção de energia. Proporções iguais também reabrem a escolha.
- Se um time ficar sem combatente para a próxima rodada, perde o duelo. Se ambos esgotarem as equipes, o maior d6 decide, com nova rolagem em caso de dados iguais.
- Os líderes empatados após o terceiro ciclo disputam um desempate em melhor de três. A disponibilidade dos monstros é renovada a cada duelo. Com três líderes, o vencedor do primeiro duelo enfrenta o terceiro.

## Organização e testes

- O [motor de combate](../motor/README.md) resolve as ações de uma rodada, inclusive itens de combate.
- `partida/partida.mjs` gerencia fases, inventários, equipes e troféus. `partida/duelo.mjs` encadeia rodadas. `partida/ia.mjs` escolhe ações.
- `interface/` apresenta a partida e encaminha as escolhas do jogador. O mesmo catálogo CSV alimenta o jogo e as simulações.

```sh
node --test motor/testes/*.test.mjs simulacao/testes/*.test.mjs prototipo/testes/*.test.mjs
```

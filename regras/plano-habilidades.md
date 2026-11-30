# Plano de revisão das habilidades de Nexoferas

O objetivo é tornar os confrontos mais variados e dar a cada monstro opções além de atacar. Primeiro entra a força das habilidades. Com essa regra em jogo, é possível revisar os efeitos e os kits sem misturar as duas mudanças.

## Etapa 1 · Força no combate

Implementada no motor, no protótipo e no catálogo. Os valores de força são uma primeira distribuição para testar em jogo.

1. Registrar uma força inteira de 1 a 5 para cada ataque e defesa. Atacar, Defesa e ataques e defesas iniciais de treinador têm força 3. Utilidades e Repetir ficam sem força própria. Repetir usa a força e o efeito da habilidade repetida dentro da elegibilidade atual.
2. Comparar as ações efetivas. Uma defesa de força igual ou maior bloqueia todo o dano calculado. Com força menor, o defensor recebe metade do dano calculado, arredondada para cima. Os dois resultados contam como bloqueio para os efeitos que dependem dele. Dano direto é tratado separadamente.
3. Quando dois ataques se enfrentam, somar 1 ao dano calculado do ataque de maior força. Em empate, nenhum recebe o bônus. Ataques rápidos conservam a prioridade e o nocaute continua cancelando a ação rival. Itens de reação seguem suas regras próprias.
4. Dar força 1 ou 2 à maioria dos ataques rápidos, com força 3 nas cartas iniciais e em raras exceções. Reservar força 4 ou 5 para ataques de efeito simples ou situacional. Usar força baixa ou média para efeitos potentes ou confiáveis. Remover a indicação de bloqueio integral ou parcial fixo e revisar bônus contra outro ataque que repetem a nova regra.
5. Exibir força nas cartas, nas prévias de Repetir e no histórico do combate. Atualizar as regras e fazer as IAs considerarem a força contra uma ação revelada. Testar a resolução com rolagens fixas e comparar a duração das rodadas com a regra anterior, usando a mesma semente.

Na comparação inicial, com 100 duelos por ciclo e semente 47821, a média de turnos por rodada passou de 8,97 para 8,31 no primeiro ciclo, de 8,44 para 8,20 no segundo e de 8,00 para 7,67 no terceiro. Nenhuma rodada atingiu o limite da simulação. Essa amostra serve para verificar a duração geral. O equilíbrio de cada carta ainda precisa de duelos específicos e testes de mesa.

## Etapa 2 · Piloto de kits e utilidades

Implementado no protótipo e pronto para teste de mesa. Os efeitos e valores abaixo são os do piloto.

A terceira habilidade, quando existe, precisa ser adquirida com um ponto de melhoria. O tamanho do kit depende de como as cartas, a passiva e os atributos funcionam juntos. Uma passiva que muda as escolhas em combate pode justificar manter duas cartas próprias. Os kits têm mais de um tipo de habilidade. As cartas base e de treinador ficam fora dessa contagem.

Neste piloto, os três iniciais começam com as cartas base e do treinador. O primeiro e o segundo ponto desbloqueiam as habilidades de monstro e o terceiro mantém a evolução no momento atual. A evolução herda as duas cartas já desbloqueadas. Onde o kit pede uma terceira, ela custa o quarto ponto total.

| Linhagem | 1 ponto | 2 pontos | 3 pontos | 4 pontos |
| --- | --- | --- | --- | --- |
| Krakon | Pele Quente | Incinerar | Evolui para Krakuron | Cinza Sufocante |
| Owlzin | Bolha de Água | Mergulho Restaurador | Evolui para Owlsel | Curar |
| Flouly | Seiva Purificante | Cipó Revigorante | Evolui para Flourosa | Kit completo com duas cartas e Rebrotar |

### Krakon e Krakuron

**Krakon · 26 de energia, 6 de ofensiva e 2 de defesa.** Pele Quente (ataque, força 2) continua somando 2 ao dano contra um alvo com energia cheia ou sob Incendiar. Depois que o rival perde energia, Incinerar oferece outro jeito de preparar Pele Quente. A utilidade aplica Incendiar após as ações, como hoje, e ganha uma recompensa pela leitura do rival. Se a ação efetiva dele for uma defesa, Incinerar também causa 2 de dano direto. Contra um rival que tende a atacar, Krakon precisa escolher se vale tomar o golpe para preparar o próximo turno. Até evoluir, usa a Defesa base para se proteger.

**Krakuron · 30 de energia, 7 de ofensiva e 2 de defesa.** Mantém as duas habilidades e continua sem passiva. O quarto ponto libera Cinza Sufocante (defesa, força 2), que causa 2 de dano direto e aplica Ofuscado quando bloqueia. Defesa base, de força 3, oferece mais proteção contra atacantes de força 3. Cinza Sufocante aceita deixar passar dano para preparar um turno mais seguro e sustentar a pressão. Ofensiva 7 mantém a ameaça mesmo sem condição no rival. Guspe de Chama sai do kit dessa linhagem no piloto.

### Owlzin e Owlsel

**Owlzin · 30 de energia, 4 de ofensiva e 3 de defesa.** Começa a ganhar identidade com Bolha de Água (defesa, força 1). Ela devolve 4 de dano direto quando bloqueia, mas costuma deixar passar metade do ataque. A Defesa base é a escolha para preservar energia. Mergulho Restaurador (ataque, força 2) recupera 2 de energia se causar ao menos 2 de dano calculado após o bloqueio. O jogador pode sustentar a troca quando prevê uma abertura, mas uma defesa rival de força 2 já impede a cura.

**Owlsel · 35 de energia, 4 de ofensiva e 4 de defesa.** Herda Bolha e Mergulho. Curar, adquirido no quarto ponto, recupera 3 de energia com 1–4 e 5 de energia com 5–6. A passiva existente permite rerrolar uma vez o dado de cura e ficar com o novo resultado. Isso cria uma utilidade independente de acertar um ataque e dá à passiva uma jogada própria para ajudar. A carta custa um turno inteiro. Com a energia e a defesa altas, este é o primeiro kit a verificar por excesso de recuperação e rodadas longas.

### Flouly e Flourosa

**Flouly · 25 de energia, 4 de ofensiva e 4 de defesa.** Seiva Purificante recupera 3 de energia. Se remover a condição negativa ativa mais antiga, recupera 2. Sobrecarga continua fora da limpeza. A carta oferece cura em qualquer confronto e tem uma janela melhor contra quem aplica condições. Cipó Revigorante (ataque, força 2) mantém a cura de 2 quando causa pelo menos 3 de dano calculado após o bloqueio. A Defesa base cobre a proteção e a ofensiva baixa deixa o rival ganhar espaço se Flouly usar a cura cedo demais. O piloto tem uma carta própria porque Seiva Clara já é usada por outras linhagens.

**Flourosa · 25 de energia, 4 de ofensiva e 4 de defesa.** Mantém Seiva Purificante e Cipó Revigorante. Rebrotar permanece com a regra atual. Na primeira vez da rodada em que um ataque causar dano e deixá-la viva com metade da energia ou menos, role 1d6 e recupere 6 com 3–6. Isso dá uma margem para arriscar um ataque em vez de se curar nesse turno. Um golpe letal pode contornar Rebrotar. Flor Revigorante fica fora deste piloto para testar se a passiva já oferece uma vantagem que, na prática, compensa a terceira carta.

### O que observar no piloto

1. Comparar os kits no mesmo total de pontos, com atenção ao primeiro desbloqueio, à evolução e ao quarto ponto. Se a terceira carta raramente entrar em jogo, revisar o custo ou a posição na progressão antes de reforçar o efeito.
2. Registrar quando cada jogador usa ou guarda uma utilidade, quanto dano ou cura ela gera e quando uma passiva muda sua decisão. Medir também quanto uma mão com duas cartas próprias antecipa a renovação, que dá ofensiva aos dois jogadores.
3. Comparar confrontos entre as três linhagens e contra rivais neutros. Owlzin explora a fraqueza de Krakon a Água, e Krakon explora a de Flouly a Fogo. A fraqueza de Owlzin a Raio fica fora desses confrontos. Usar o mesmo treinador na primeira comparação ajuda a isolar o kit.

### Primeira simulação do piloto

Foram 100 rodadas por par e por patamar de melhoria (2, 3 e 4 pontos), ambas as partes com Marcos e sem itens. O teste repetiu as sementes antes e depois da mudança.

- Com quatro pontos, **Owlsel × Krakuron** passou de 7,71 para 11,00 turnos em média. Owlsel venceu 68 de 100 rodadas, ante 63 antes do piloto. O confronto já favorece Água contra Fogo.
- Com quatro pontos, **Owlsel × Flourosa** passou de 16,17 para 17,26 turnos em média. Owlsel venceu 71 de 100, ante 47 antes do piloto. Nesse confronto, o pacote mudou dos dois lados. Owlsel ganhou Curar e Flourosa ficou com duas cartas. Esse é o primeiro duelo a repetir em mesa.
- **Seiva Purificante** removeu uma condição em 96 dos 150 usos de Flourosa contra Krakuron com quatro pontos. Contra Owlsel, a mesma carta funcionou como cura, pois o duelo não aplicou condição removível a Flourosa.

## Etapa 3 · Revisão completa e balanceamento

Os critérios do piloto já estão no catálogo das outras 53 formas. O [guia dos monstros de trilha](kits-monstros-de-trilha.md) traz a ordem de cada melhoria, as escolhas que o kit oferece e os casos em que a passiva compensa um espaço a menos.

A revisão acrescentou seis utilidades e atualizou Fio de Seda e Emboscada de Folhas. A comparação reproduzível usa os cenários por pares e por ciclo, com as mesmas sementes, e registra quantas vezes cada utilidade é jogada. Os testes de mesa podem então verificar as razões pelas quais os jogadores usam ou seguram uma carta.

## Etapa 4 · Condições e confronto de força

O primeiro pacote está no protótipo. Ele testa mexer na força das cartas, diminuir o atributo Defesa durante a rodada e negar um bônus específico.

| Monstro | Mudança | Decisão que o efeito cria |
| --- | --- | --- |
| Carambelo | Finta de Flanco no 2º ponto | Um bloqueio integral contra o ataque de força 2 aplica Desequilibrado. O rival precisa repensar o próximo ataque ou defesa. |
| Brumalha | Contrapeso e kit de duas cartas | O primeiro bloqueio parcial da rodada concede Firmeza para a próxima defesa. Dá valor a usar Cinza Sufocante contra um golpe de força maior. |
| Tronquito | Corte Abrasivo no 3º ponto | Se os dois atacarem e Corte causar pelo menos 2 de dano calculado, inflige Desgastado. O alvo perde 1 de Defesa até o fim da rodada ou até limpar a condição. |
| Penaferro | Tomar Posição no 3º ponto | Prever uma defesa ou utilidade rende dois turnos de Ímpeto. Contra um ataque, a carta prepara Firmeza para a próxima defesa. |
| Alapedra | Manto Isolante no 3º ponto | Dá 2 de cura e Resguardo por dois turnos. O Resguardo anula o +1 de dano por fraqueza elemental. Foco, bônus de passiva e vantagem de força continuam valendo. |

Em 20.532 rodadas por versão, com 12 amostras por par e semente 53131, a média ficou em 8,14 turnos, a mediana em 7 e nenhuma rodada atingiu o limite. As cinco condições apareceram na simulação. Contrapeso ativou 423 vezes e Resguardo negou o bônus de fraqueza em 44 ataques.

Vigília, Embalo e recuperação de cartas usadas são opções para testes posteriores.

## Etapa 5 · Treinadores e preparação de ataque

Foco rola dois d6 e usa o maior. Cada uso dá em média +4,47 e pode chegar a +6. Plano de Campo dá +5 fixo. Se Repetir for usado depois de uma dessas cartas, o segundo bônus pode se somar ao primeiro. O próximo ataque consome o bônus mesmo quando é bloqueado, conforme a regra geral de Foco.

| Treinador | Decisão no combate |
| --- | --- |
| Marcos | Foco dá dois dados para buscar o resultado mais alto. |
| Dri | Ataque Rápido continua com força 3 e pode cancelar a ação rival com um nocaute. |
| Gustavo | Sorte mantém a rerrolagem em captura e dados de habilidade, útil para monstros que usam esses dados. |
| Iara | Investida Coordenada soma +2 de dano depois da primeira renovação das mãos. |
| Bento | Proteção Compartilhada cura 2 no bloqueio integral e 1 no parcial. |
| Lia | Plano de Campo prepara um bônus fixo de +5. |
| Nina | Clarão Tático mantém força 3 e aplica Ofuscado se causar dano calculado, dando controle além do golpe. |
| Caio | Primeiros Cuidados cura 5, com o custo de uma ação inteira. |

Fio de Seda e Névoa de Fuga agora dão +3 ao próximo ataque. Preparar Investida dá +5 quando o rival usa outra ação e +3 quando ele ataca. Preparações que já vêm com uma defesa forte ou outra vantagem importante, como Carapaça Fechada e Leitura de Trilha, mantêm o bônus anterior.

Em 20.532 rodadas por versão, com 12 amostras por par e semente 53131, a média passou de 8,14 para 8,40 turnos e a mediana ficou em 7. As rodadas com mais de 24 turnos passaram de 89 para 166. Nenhuma atingiu o limite. Essa simulação combina monstros e treinadores variados. Ela mede o ritmo geral e não separa o impacto de cada treinador.

Em 3.360 rodadas adicionais, cada par de treinadores usou o mesmo monstro nos dois lados, com quatro pontos, sem itens. A pontuação média, contando empate como meio ponto, foi Nina 60,3%, Iara 59,9%, Dri 56,0%, Lia 48,4%, Marcos 47,6%, Bento 46,1%, Caio 43,2% e Gustavo 38,6%. O cenário incluiu seis linhagens e nenhuma captura. A vantagem de Gustavo durante a captura fica fora desse resultado. Nina e Iara são candidatas a uma comparação em partidas completas.

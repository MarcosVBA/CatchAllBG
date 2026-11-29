# Gerador de ilustrações

O script lê os cinco CSVs atuais de `cartas/` e cria uma cena vertical por registro, inclusive para condições. A coluna de quantidade não multiplica as imagens. Ele usa Node.js 20 ou superior e a [API de imagens do OpenRouter](https://openrouter.ai/docs/guides/overview/multimodal/image-generation), sem dependências adicionais.

O modelo padrão é `black-forest-labs/flux-3-image`, em 768 e proporção 2:3. Os parâmetros são pedidos ao provedor: dimensões e proporções suportadas dependem do modelo. Consulte os preços no OpenRouter antes de gerar; as requisições, referências e eventuais tentativas podem ser cobradas. A prévia é gratuita e não precisa de chave.

## Duas candidatas por carta

O wrapper percorre todas as categorias e gera as versões que faltam em `imagens/<categoria>/<id>_1.png` e `<id>_2.png`. Ele pula cartas que já têm imagem final. Para cartas ainda não aprovadas, se uma versão for apagada, somente ela será gerada novamente. Primeiro examine a prévia sem custo:

```sh
node imagens/gerar-candidatas.mjs --previa
node imagens/gerar-candidatas.mjs --previa --categoria monstros --ids 1,2
```

Após definir `OPENROUTER_API_KEY` conforme abaixo, gere uma seleção ou todo o catálogo:

```sh
node imagens/gerar-candidatas.mjs --categoria monstros --ids 1,2
node imagens/gerar-candidatas.mjs
```

A execução normal é paga e pode gerar até 284 imagens para o catálogo atual vazio. `--limite` restringe o número de imagens, e `--saida`, `--modelo`, `--proporcao`, `--resolucao` e `--prompt` também estão disponíveis. Use `--ajuda` para ver as opções. Confirme preços e saldo antes de executar; o script para no primeiro erro e não tenta novamente automaticamente. Um erro após a chamada pode ter gerado cobrança.

Os CSVs indicam apenas a imagem final, por exemplo `monstros/1.png`, relativa à pasta `imagens/`. Escolha visualmente a candidata e copie-a para `imagens/monstros/1.png`, preservando as candidatas. O wrapper nunca altera essa imagem final. O protótipo exibe as artes finais disponíveis automaticamente; sem imagem a carta permanece utilizável. As artes finais podem ser adicionadas ao Git e publicadas com o projeto. As candidatas e as imagens rejeitadas são ignoradas pelo Git.

## Revisão das candidatas

Inicie em outro terminal com `node imagens/revisar.mjs` e abra [a revisão local](http://127.0.0.1:4179/). A página mostra cartas com as duas candidatas disponíveis. Escolha A ou B para copiar a arte final, ou use o filtro de aprovadas para trocar uma escolha com confirmação. Atualize a lista para ver novas candidatas.

Antes de negar ambas, pare o gerador em execução; a página pede confirmação, mas não detecta automaticamente outros processos. As candidatas rejeitadas são movidas para `imagens/rejeitadas/`, preservando o histórico, e voltam a ser geradas na próxima execução do wrapper. A revisão não chama a API. Para encerrar a página, pressione Ctrl+C no terminal do servidor. As candidatas e o histórico são ignorados pelo Git.

O prompt geral está em `prompt.txt` e as orientações por categoria, fase e carta estão em `orientacoes.json`. Para monstros, o catálogo separa aparência e comportamento, cena e o enquadramento da candidata B. A candidata A destaca a silhueta de corpo inteiro. A B destaca a ação ou um detalhe marcante da mesma cena.

Cada habilidade possui uma cena visual própria em `orientacoes.json`. As regras da carta servem de contexto; a cena especifica quem age, o efeito visível e o enquadramento, sem tentar desenhar números ou elementos de interface. As versões A e B mantêm a mesma ação e mudam o ponto de vista. Nas habilidades exclusivas de um monstro, a orientação descreve seus traços para favorecer a identificação, mas não envia automaticamente a arte do monstro como referência.

Para consultar uma cena, mesmo quando já há imagem aprovada, use uma pasta de saída alternativa na prévia:

```sh
node imagens/gerar-candidatas.mjs --previa --categoria habilidades --ids 11 --saida imagens/previa-habilidades
```

Essa prévia não cria arquivos. O wrapper continua preservando as imagens finais e candidatas existentes; as novas orientações só são usadas nas gerações futuras. A página de revisão procura candidatas na pasta principal `imagens/`.

Nas evoluções, o gerador inclui os traços herdados do catálogo. Para FLUX 3 Image e Klein, ele também envia o PNG final da forma anterior quando disponível. Procura primeiro na pasta definida por `--saida` e depois na pasta principal `imagens/`. Use `--sem-referencia` para gerar somente com o texto. A prévia informa quando a referência seria usada. As mudanças no prompt afetam as próximas gerações.

## Gerador individual anterior

Na raiz do projeto, visualize os prompts de todas as cartas:

```sh
node imagens/gerar.mjs
```

Para começar com apenas dois monstros:

```sh
node imagens/gerar.mjs --categoria monstros --ids 1,2
```

Depois de criar uma chave no OpenRouter e carregar créditos, configure-a no terminal (sem colocá-la no código ou no histórico):

```sh
read -rs -p 'Chave OpenRouter: ' OPENROUTER_API_KEY; export OPENROUTER_API_KEY; echo
node imagens/gerar.mjs --categoria monstros --ids 1,2 --gerar
```

Para gerar todo o catálogo, use `node imagens/gerar.mjs --gerar`. Pode-se combinar `--categoria`, `--ids` e `--limite` para executar lotes pequenos; veja `node imagens/gerar.mjs --ajuda`. O modelo, a resolução, a proporção, o arquivo do prompt e a pasta de saída também são configuráveis. Modelo alternativo deve aceitar a API de imagens do OpenRouter e os parâmetros escolhidos.

As imagens ficam em `imagens/geradas/<categoria>/<id>.<formato>`, uma pasta ignorada pelo Git. Cada execução pula cartas que já têm imagem na pasta de saída. Para refazer uma arte, mova a imagem ou escolha outra pasta com `--saida`. A execução é sequencial e para no primeiro erro. Uma falha ou interrupção pode ocorrer depois de uma cobrança: confira a conta e os arquivos antes de tentar novamente.

Edite [prompt.txt](prompt.txt) para alterar a orientação artística. Ele deve conter `{{categoria}}`, `{{nome}}` e `{{dados}}`; `{{orientacao}}` e `{{anterior}}` inserem a orientação específica e a forma anterior. O resultado visual deve ser revisado: o modelo pode não seguir todas as instruções.

Para verificar o código sem chamar o serviço:

```sh
node --test imagens/testes/*.test.mjs
```

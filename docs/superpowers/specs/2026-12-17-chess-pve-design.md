# Treino de xadrez contra bots: especificação da v1

Data: 17/12/2026
Estado: aprovada

## 1. Objetivo

Site responsivo para treinar xadrez contra bots. Cada bot joga com força próxima à de uma pessoa de um determinado rating de blitz do chess.com. O site também ajuda a aprender, com dicas durante a partida e análise depois dela.

A v1 está pronta quando uma pessoa consegue, no celular ou no computador:

1. escolher um dos 20 bots, a cor das peças e o tempo;
2. jogar a partida até o fim, com todas as regras oficiais cobertas na seção 5;
3. pedir dica, desfazer lances e ver a barra de avaliação;
4. analisar a partida e entender onde errou;
5. rever e exportar partidas antigas;
6. fazer tudo isso sem conta e, depois que os motores já foram baixados (seção 7.2), sem internet.

### Fora da v1

Puzzles, aulas de abertura, login, sincronização entre aparelhos, multiplayer, variantes de xadrez, proposta de empate, rating do usuário, comentários escritos por IA e outros idiomas.

## 2. Decisões tomadas

| Tema | Decisão |
|---|---|
| Escopo | Partida e treino |
| Dados | Sem login, guardados no navegador |
| Dificuldade | Bots com personagem e rating fixo, 3 ou 4 por faixa |
| Inteligência | Maia-3 até Expert, Stockfish em Master e Grandmaster |
| Idioma | Português do Brasil |
| Licença do projeto | AGPL-3.0, com link para o código-fonte no site |
| Hospedagem | Vercel, com o código em um repositório público no GitHub |

## 3. Bots

### 3.1 Elenco

A coluna "Valor no motor" é o rating interno enviado ao Maia-3, na escala de blitz do Lichess, ou o `UCI_Elo` do Stockfish. Os valores vêm da calibração (seção 9). O ponto de partida do Maia-3 foi a [tabela do ChessGoals](https://chessgoals.com/rating-comparison/), com interpolação linear entre os pontos publicados.

| Faixa | Bot | chess.com | Motor | Valor no motor | Temperatura |
|---|---|---|---|---|---|
| Beginner (0–999) | Nina | 250 | Maia-3 | Lichess 715 | 0,9 |
| | Beto | 500 | Maia-3 | Lichess 890 | 0,9 |
| | Lia | 750 | Maia-3 | Lichess 1058 | 0,8 |
| | Tomás | 950 | Maia-3 | Lichess 1193 | 0,8 |
| Intermediate (1000–1599) | Ana | 1000 | Maia-3 | Lichess 1325 | 0,8 |
| | Bruno | 1200 | Maia-3 | Lichess 1455 | 0,8 |
| | Clara | 1400 | Maia-3 | Lichess 1585 | 0,8 |
| | Davi | 1550 | Maia-3 | Lichess 1685 | 0,8 |
| Average Player (1600–1999) | Elisa | 1600 | Maia-3 | Lichess 1720 | 0,7 |
| | Fábio | 1750 | Maia-3 | Lichess 1815 | 0,7 |
| | Gabi | 1900 | Maia-3 | Lichess 1915 | 0,7 |
| Expert (2000–2199) | Hugo | 2000 | Maia-3 | Lichess 2080 | 0,7 |
| | Iara | 2080 | Maia-3 | Lichess 2132 | 0,6 |
| | João | 2150 | Maia-3 | Lichess 2178 | 0,5 |
| Master (2200–2499) | Karina | 2200 | Stockfish | `UCI_Elo` 1975 | — |
| | Léo | 2300 | Stockfish | `UCI_Elo` 2075 | — |
| | Marta | 2400 | Stockfish | `UCI_Elo` 2175 | — |
| Grandmaster (2500+) | Nilo | 2500 | Stockfish | `UCI_Elo` 2275 | — |
| | Olga | 2700 | Stockfish | `UCI_Elo` 2475 | — |
| | Titã | Força máxima | Stockfish | Sem limite, 1 s por lance | — |

Os valores de `UCI_Elo` ficam 225 abaixo do rating: Karina, de rating 2200, ficou com 1975 na calibração, e os outros seguem a diferença nominal entre os ratings. A escala do Stockfish foi calibrada contra outros motores, não contra pessoas, por isso o número não coincide com o rating.

O Titã aparece com o rótulo "Força máxima", sem número.

Os nomes das faixas ficam em inglês, como na imagem de referência.

### 3.2 Dados de um bot

Cada bot é um registro em um catálogo único, sem código próprio:

- identificação: `id`, nome, avatar, faixa, rating exibido e frase de apresentação;
- motor e parâmetros: rating interno, temperatura e, no Stockfish, tempo por lance;
- repertório: de 2 a 4 linhas de abertura, seguidas por até 4 lances do bot.

O repertório dá personalidade ao bot e evita partidas iguais nos níveis de Stockfish. O bot sai dele assim que o adversário joga fora da linha.

### 3.3 Como o bot escolhe o lance

**Maia-3**

1. Se a posição está no repertório, joga a linha.
2. Converte a posição para o formato do modelo: 64 casas × 12 peças, com o tabuleiro espelhado quando as pretas jogam.
3. Executa o modelo com o rating interno do bot para os dois lados.
4. Descarta lances ilegais e sorteia entre os restantes conforme a probabilidade dada pelo modelo. A temperatura controla o quanto o bot varia: vai de 0,9 em Nina a 0,5 em João. Temperaturas mais altas nos bots fracos os faziam errar mais que as pessoas do mesmo rating.
5. Se o lance sorteado causar empate por repetição e o modelo estimar chance de vitória acima de 60%, sorteia outro. O modelo de 5M recebe só a posição atual e não enxerga repetições.

**Stockfish**

1. Se a posição está no repertório, joga a linha.
2. Usa `UCI_LimitStrength` e `UCI_Elo`, com 600 ms por lance. O Titã joga sem limite de força.

**Tempo de resposta:** o lance aparece entre 0,6 s e 2,5 s depois do seu, mesmo que o motor responda antes. Com menos de 20 s no relógio do bot, o limite cai para 0,3 s.

### 3.4 O que "equivalente ao rating" significa

O site mostra o rating como aproximado. O Maia-3 foi treinado com partidas humanas e tende a cometer erros típicos de cada nível. Ainda assim, a conversão entre sites tem margem publicada de cerca de 70 pontos, e os bots de Stockfish jogam de forma menos humana.

## 4. Telas

O visual segue a linguagem do chess.com: fundo escuro, tabuleiro verde e creme, botões verdes em destaque e painel lateral. Logo, avatares, sons e textos são próprios. As peças são as padrão do `react-chessboard` (MIT). Nenhum arquivo do chess.com é copiado, e o nome da marca não aparece como se o site fosse oficial.

| Elemento | Cor |
|---|---|
| Fundo da página | `#302E2B` |
| Painéis | `#262421` |
| Casa clara / escura | `#EBECD0` / `#739552` |
| Coordenadas nas casas claras / escuras | `#4B6B2F` / `#16260C` |
| Botão principal | `#81B64C` |
| Texto / texto secundário | `#FFFFFF` / `#C3C2C1` |

Cores das faixas, conforme a imagem: verde, azul, amarelo, laranja, vermelho e roxo. Elas aparecem em marcas e avatares, e não no texto: em azul, vermelho e roxo, o nome da faixa ficaria abaixo do contraste mínimo.

Os endereços ficam depois de `#`, como `/#/historico`, para funcionar em qualquer hospedagem estática sem configuração. A partida usa `/#/partida/:id`.

### 4.1 Escolha do bot (`/`)

Faixas em lista, cada uma com seus personagens. Ao tocar em um bot, aparecem nome, rating, frase e o placar contra ele. Abaixo ficam a cor (brancas, pretas ou sorteio), o tempo (sem relógio, 5 min, 10 min ou 15+10) e o botão "Jogar". Se houver partida em andamento, o topo mostra "Continuar partida".

### 4.2 Partida (`/partida`)

- **Computador (a partir de 1024 px):** menu à esquerda, tabuleiro no centro e painel com lances e ações à direita.
- **Celular e tablet:** tabuleiro na largura da tela, jogadores acima e abaixo, lances e ações sob o tabuleiro. As ações principais ficam visíveis sem rolar a página a partir de 375 × 667.
- **Mover:** arrastar ou tocar na origem e no destino. Os destinos legais são marcados. A promoção abre uma escolha de peça.
- **Destaques:** último lance, rei em xeque e peça selecionada.
- **Ações:** dica, desfazer, barra de avaliação, girar tabuleiro, som e desistir.
- **Navegação:** voltar pelos lances já jogados não altera a partida.

### 4.3 Análise (`/analise/:id`)

Tabuleiro, barra de avaliação, gráfico da partida, precisão dos dois lados e lista de lances com classificação. Ao abrir um erro, o site mostra o lance recomendado com uma seta e a continuação sugerida.

### 4.4 Histórico (`/historico`)

Partidas da mais recente para a mais antiga, com bot, resultado, data e marca de "com ajuda". Permite filtrar por bot, analisar, exportar em PGN, apagar uma partida ou apagar tudo. As exclusões pedem confirmação.

### 4.5 Sobre (`/sobre`)

Licenças, créditos, link do código-fonte, explicação do rating aproximado e aviso de que o site não tem ligação com o chess.com.

### 4.6 Acessibilidade

Contraste AA nos textos, navegação por teclado, lances anunciados para leitores de tela e áreas de toque de pelo menos 44 px nos botões. Classificações de lance usam ícone e texto, além da cor.

No tabuleiro, o Tab dá o foco, as setas escolhem a casa, Enter pega e solta a peça e Esc cancela. O leitor de tela ouve a casa ("e2, peão branco") e os lances por extenso ("Karina jogou cavalo para f6").

## 5. Regras da partida

- **Fim de jogo:** xeque-mate, afogamento, repetição tripla, 50 lances, material insuficiente, tempo esgotado e desistência. Repetição tripla e 50 lances encerram automaticamente.
- **Tempo esgotado:** perde quem ficou sem tempo. Se o adversário não tem material para dar mate, é empate.
- **Relógio:** começa após o primeiro lance das brancas. É calculado pela diferença entre horários, e não pela contagem de ciclos, para não atrasar quando a aba fica em segundo plano.
- **Página fechada:** a partida é recuperada. O relógio pausa enquanto ela está fechada.
- **Desfazer:** volta à sua última vez de jogar, junto com os relógios daquele momento. Também cancela um lance que o bot esteja calculando. Pode ser usado depois do fim, exceto após desistência.
- **Placar:** partidas com dica, desfazer ou barra de avaliação são marcadas "com ajuda" e ficam separadas no placar contra o bot. Partidas jogadas com o Stockfish no lugar do Maia-3 ficam no histórico, mas não entram no placar.

## 6. Treino

### 6.1 Dica

O Stockfish em força máxima analisa a posição por até 1 s. O primeiro toque destaca a peça, e o segundo mostra o lance com uma seta. A dica some quando você joga.

### 6.2 Barra de avaliação

Desligada por padrão. Mostra a avaliação do Stockfish do ponto de vista das brancas, atualizada a cada lance.

### 6.3 Análise da partida

Cada posição é analisada pelo Stockfish até a profundidade 14, com limite de 1 s. Há barra de progresso e opção de cancelar. O resultado fica salvo.

A avaliação em centésimos de peão vira chance de vitória (0 a 100):

`chance = 50 + 50 × (2 / (1 + e^(−0,00368208 × cp)) − 1)`

Mate a favor vale 100 e mate contra vale 0. A classificação usa a chance perdida com o lance:

| Classificação | Chance perdida |
|---|---|
| Melhor | É a primeira escolha do motor |
| Excelente | menos de 2 |
| Bom | de 2 a menos de 5 |
| Imprecisão | de 5 a menos de 10 |
| Erro | de 10 a menos de 20 |
| Erro grave | 20 ou mais |

Precisão de um lance, limitada entre 0 e 100: `103,1668 × e^(−0,04354 × perda) − 3,1669`. A precisão do jogador segue a conta do Lichess: metade vem da média dos lances, ponderada pela variação da chance de vitória em torno de cada um, e metade da média harmônica. Assim, uma partida já decidida não esconde o erro que a decidiu. Ela não será igual à do chess.com, cuja fórmula é outra.

## 7. Arquitetura

Site estático em React, TypeScript e Vite, sem servidor próprio.

```
Telas (React)
   │
   ├── Partida ──── Regras (chess.js) + relógio
   │      │
   │      └── Bot: "qual é o lance deste bot aqui?"
   │              ├── Maia-3    → Web Worker (onnxruntime-web)
   │              └── Stockfish → Web Worker (UCI)
   │
   ├── Treino e análise ──── Stockfish (o mesmo worker, em fila)
   │
   └── Armazenamento (IndexedDB)
```

| Módulo | Responsabilidade | Depende de |
|---|---|---|
| `game` | Estado da partida, regras, relógio, desfazer e PGN | `chess.js` |
| `engines/stockfish` | Falar UCI com o worker, enfileirar, cancelar e reiniciar | `stockfish` |
| `engines/maia` | Converter posição, executar o modelo e devolver probabilidades | `onnxruntime-web` |
| `bots` | Catálogo, repertório e escolha do lance | `engines` |
| `analysis` | Chance de vitória, classificação e precisão | `engines/stockfish` |
| `storage` | Salvar e ler partidas e análises | IndexedDB |
| `ui` | Telas e componentes | Todos os anteriores |

`game` e os cálculos de `analysis` são funções puras, testáveis sem navegador. As telas não falam diretamente com os workers.

### 7.1 Contrato do bot

```ts
type BotRequest = {
  botId: string
  fen: string
  moves: string[]       // lances em UCI desde o início
  remainingMs: number | null // tempo no relógio do bot, ou null sem relógio
  signal: AbortSignal   // cancelado ao desfazer, desistir ou sair
}

type BotReply = { move: string; source: 'book' | 'maia' | 'stockfish' }
```

A tela confere se a posição ainda é a mesma antes de aplicar a resposta. Respostas atrasadas são ignoradas.

### 7.2 Dependências e downloads

| Arquivo | Tamanho sem compressão | Licença |
|---|---|---|
| Stockfish 19 lite, uma thread | 1,9 MB | GPL-3.0 |
| Maia-3 5M fp16 em ONNX | 10,8 MB | AGPL-3.0 |
| Runtime do `onnxruntime-web` (WASM) | 14,8 MB | MIT |
| **Total** | **27,5 MB** | |

- O Stockfish é baixado ao abrir o site. O Maia e seu runtime, só ao iniciar a primeira partida contra um bot que os usa, com barra de progresso.
- Usa-se a versão WASM de uma thread, que não exige cabeçalhos especiais na hospedagem. WebGPU fica fora: o runtime dobra de tamanho, e o modelo é pequeno.
- O modelo é servido pelo próprio site, em versão fixa e com SHA-256 conferido. O arquivo vem de uma [conversão feita por terceiros](https://huggingface.co/bqrio/maia3-onnx), não da equipe do Maia. Por isso, a etapa 2 compara sua saída com a do [modelo oficial](https://github.com/CSSLab/maia3).
- Se a hospedagem comprimir o runtime, o download do Maia cai de 25,6 MB para cerca de 15 MB.
- O modelo é carregado com `graphOptimizationLevel: 'basic'`, exigência documentada da versão fp16.

### 7.3 Dados salvos

- **Partida:** id, versão do formato, bot, cor, tempo, lances com relógio, resultado, motivo, datas e ajudas usadas.
- **Análise:** id da partida, lances analisados, avaliação e continuação recomendada de cada posição. Classificação e precisão são calculadas ao abrir, para poderem mudar sem analisar tudo de novo.
- **Preferências:** som, barra de avaliação, última cor e último tempo. Ficam no `localStorage`, que responde na hora e evita que a tela mude depois de aberta.

Nenhum dado sai do navegador, e o site não usa rastreamento.

## 8. Falhas

| Situação | Comportamento |
|---|---|
| Maia não baixa ou não carrega | Avisa e oferece "Tentar de novo" ou "Jogar com Stockfish". A troca nunca é silenciosa, e a partida registra o motor usado |
| Motor sem resposta por 10 s | Reinicia o worker e tenta uma vez. Se falhar de novo, pausa o relógio e mostra "Tentar de novo" |
| Motor devolve lance ilegal | Descarta, registra no console e pede outro uma vez. Depois, segue a regra acima |
| Navegador sem WebAssembly | Explica o problema na tela inicial e não abre a partida |
| Armazenamento cheio ou bloqueado | A partida continua, com aviso de que não será salva |
| Sem internet na primeira visita a um bot Maia | Explica que o download inicial precisa de conexão |

No modo Stockfish de emergência, bots abaixo de 1320 ficam mais fortes que o rating indicado, pois esse é o mínimo do motor. O aviso diz isso.

## 9. Calibração

Roda no computador de desenvolvimento, fora do site, com os mesmos módulos de bot.

1. **Ordem:** 200 partidas entre cada par de bots vizinhos, com cores alternadas. O bot mais forte precisa marcar mais de 50% dos pontos. A diferença de Elo medida deve ficar a até 100 pontos da nominal.
2. **Comparação com pessoas:** para cada bot numerado, 200 partidas públicas de blitz do chess.com com jogadores a até 50 pontos do rating, no máximo 10 de cada jogador. Delas saem 600 posições, do 10º ao 119º meio-lance, em que a pessoa medida tinha a vez. O bot é medido nas mesmas posições: assim, a dificuldade das posições é a mesma para os dois. O Stockfish avalia todos os lances legais até a profundidade 10. No Maia-3, cada lance pesa com a probabilidade de o bot jogá-lo. Compara a perda média de chance e a frequência de erros graves. Meta: diferença de até 20% da tendência das pessoas, uma curva ajustada aos 19 ratings juntos, porque a medida de um rating sozinho oscila tanto quanto a meta.
3. **Ajuste:** muda apenas o rating interno e a temperatura dos bots de Maia-3, ou o `UCI_Elo` dos bots de Stockfish, e repete. Entre os ajustes que deixam um bot de Maia-3 dentro da meta do item 2, a ferramenta escolhe os que mais aproximam a diferença de força entre vizinhos da diferença nominal. A força prevista vem de um modelo ajustado aos torneios: `0,525 × rating interno + 171 × ln(1 / temperatura)`, válido para ratings internos de 700 a 2200. Cada bot fica pelo menos 40 pontos de força acima do anterior.

As duas metas competem: bots que erram como as pessoas do mesmo rating ficam mais próximos entre si do que os ratings indicam. Quando não dá para cumprir as duas, vale a comparação com pessoas, e a diferença de força fica registrada.

A ferramenta de duelos e uma primeira correção das temperaturas entram já na etapa 2.

O bot que não atingir a meta continua no site com o desvio registrado na documentação do projeto. O Titã entra só no item 1, sem a exigência de diferença nominal.

A coleta usa a API pública do chess.com, com requisições em sequência. Os dados ficam fora do repositório, e só os resultados agregados são publicados.

## 10. Testes

- **Unitários (Vitest):** fim de jogo, relógio, desfazer, PGN, conversão de posição para o Maia, espelhamento de lances, catálogo, chance de vitória e classificação.
- **Referência do Maia:** pelo menos 50 posições, incluindo pretas, roque, en passant e promoção, comparadas com a saída do modelo oficial. Tolerância de 0,005 por probabilidade.
- **Integração:** partidas completas entre bots sem lance ilegal, cancelamento e reinício dos workers.
- **Navegador (Playwright):** jogar, desfazer, pedir dica, recuperar a partida, analisar, exportar e jogar offline, em 375 × 667 e 1440 × 900, com Chromium e WebKit. O teste offline desliga o próprio servidor no meio. Contraste e tamanho dos botões são medidos em todas as telas.
- **Manual:** um iPhone e um Android reais antes de publicar.

Metas em um celular intermediário: lance do Maia em até 1 s depois de carregado e tela sem travar enquanto o motor calcula.

## 11. Etapas

Cada etapa termina com algo utilizável.

1. **Partida completa:** tabuleiro, regras, relógio, layout responsivo e bots de Stockfish.
2. **Elenco completo:** Maia-3, os 20 bots, repertórios e tela de escolha.
3. **Treino:** dica, desfazer e barra de avaliação.
4. **Análise e histórico:** armazenamento, recuperação da partida, classificação, gráfico, precisão e PGN.
5. **Lançamento:** calibração, modo offline, acessibilidade e publicação em hospedagem estática.

## 12. Riscos

| Risco | Resposta |
|---|---|
| Força real diferente do rating exibido | Calibração da seção 9 e aviso de rating aproximado |
| Maia sem cálculo de variantes falha em finais e táticas nos níveis Expert | Medir na calibração. Se a meta falhar, João e Iara passam para o Stockfish |
| Pouca memória em celulares antigos | Modelo de 5M, carregamento sob demanda e opção de Stockfish |
| Conversão ONNX de terceiros incorreta | Comparação com o modelo oficial antes do uso |
| Semelhança visual excessiva com o chess.com | Marca, logo, avatares e sons próprios, com aviso na tela Sobre |

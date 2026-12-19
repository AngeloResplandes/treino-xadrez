# Calibração dos bots

Medida em dezembro de 2026, com o Maia-3 e o Stockfish 19 lite do site.

## Método

**Pessoas.** Para cada bot com rating, 200 partidas públicas de blitz do chess.com, de jogadores a até 50 pontos do rating do bot e no máximo 10 partidas de cada um. Elas foram coletadas pela API pública com `tools/collect-games.mjs`, a partir do ranking de blitz e descendo pelos adversários. Ficaram de fora partidas com menos de 20 meios-lances e partidas de posição inicial diferente.

**Posições.** De cada rating, 600 posições sorteadas entre o 10º e o 119º meio-lance, sempre com a vez da pessoa medida. A abertura fica de fora porque pessoas e bots seguem linhas decoradas.

**Medidas.** O Stockfish avalia todos os lances legais de cada posição até a profundidade 10. A perda de um lance é a chance de vitória perdida, como na análise do site. São comparadas a perda média e a frequência de erros graves, que perdem 20 pontos ou mais.

- Pessoas: o lance que jogaram.
- Bots de Maia-3: todos os lances, cada um pesado pela probabilidade de o bot jogá-lo, já com a temperatura.
- Bots de Stockfish: um lance por posição, jogado como na partida.

**Meta.** A especificação pede as duas medidas a até 20% das pessoas. Com 600 posições, a medida de um rating sozinho oscila cerca de 20% em torno da tendência, tanto quanto a meta. Por isso, a meta de cada bot é a tendência das pessoas: uma curva exponencial ajustada aos 19 ratings juntos.

**Ajuste.** Para cada bot de Maia-3, `tools/compare.mjs --tune` mede o rating interno do catálogo ±500, de 100 em 100, com temperaturas de 0,2 a 2,0. Ficam só os ajustes com rating interno entre 700 e 2200 e, se houver, os que deixam as duas medidas dentro da meta. Entre eles, a ferramenta escolhe a sequência que mais aproxima a diferença de força entre vizinhos da diferença nominal, com cada bot pelo menos 40 pontos de força acima do anterior.

**Modelo de força.** A força prevista de um bot de Maia-3 é `0,525 × rating interno + 171 × ln(1 / temperatura)`, ajustada aos resultados de 16 duelos entre bots. Ela só vale para ratings internos de 700 a 2200, a faixa desses duelos.

**Stockfish.** Os bots de Stockfish jogam com `UCI_Elo` 225 abaixo do rating. Karina ficou com 1975 porque, com 2075, ganhava de João por mais do que os 50 pontos nominais. Os outros seguem a diferença nominal entre os ratings.

**Ordem de força.** Um torneio de 200 partidas entre cada par de vizinhos confere que o mais forte vence o mais fraco. O Stockfish joga com 600 ms por lance, então o torneio precisa do computador na tomada, sem modo de economia de energia e sem repouso.

## Pessoas

| Rating | Perda média: medida / tendência | Erros graves a cada 100 lances: medida / tendência |
|---|---|---|
| 250 | 6,2 / 5,9 | 10,2 / 8,6 |
| 500 | 5,0 / 5,5 | 6,5 / 7,6 |
| 750 | 5,4 / 5,1 | 7,2 / 6,7 |
| 950 | 4,3 / 4,8 | 5,5 / 6,0 |
| 1000 | 4,4 / 4,7 | 5,3 / 5,9 |
| 1200 | 5,2 / 4,5 | 7,3 / 5,3 |
| 1400 | 3,7 / 4,2 | 3,3 / 4,8 |
| 1550 | 3,8 / 4,0 | 3,7 / 4,5 |
| 1600 | 4,6 / 4,0 | 6,0 / 4,3 |
| 1750 | 3,6 / 3,8 | 3,5 / 4,0 |
| 1900 | 3,7 / 3,6 | 4,0 / 3,7 |
| 2000 | 3,8 / 3,5 | 3,7 / 3,6 |
| 2080 | 3,5 / 3,5 | 2,3 / 3,4 |
| 2150 | 3,7 / 3,4 | 5,0 / 3,3 |
| 2200 | 3,4 / 3,3 | 3,7 / 3,2 |
| 2300 | 3,1 / 3,2 | 2,5 / 3,1 |
| 2400 | 3,5 / 3,1 | 3,5 / 2,9 |
| 2500 | 3,0 / 3,1 | 2,5 / 2,8 |
| 2700 | 2,5 / 2,9 | 2,5 / 2,5 |

A perda média cai de 6,2 em 250 para 2,5 em 2700. Em blitz, mesmo pessoas fortes perdem bastante chance por lance, por causa do relógio.

## Bots e pessoas

| Bot | Rating | Perda média: bot / pessoas | Erros graves a cada 100 lances: bot / pessoas | Situação |
|---|---|---|---|---|
| Nina | 250 | 6,5 / 5,9 (+11%) | 10,0 / 8,6 (+17%) | ok |
| Beto | 500 | 5,4 / 5,5 (-1%) | 7,7 / 7,6 (+1%) | ok |
| Lia | 750 | 5,0 / 5,1 (-1%) | 6,8 / 6,7 (+2%) | ok |
| Tomás | 950 | 4,5 / 4,8 (-6%) | 6,0 / 6,0 (+0%) | ok |
| Ana | 1000 | 4,2 / 4,7 (-11%) | 5,1 / 5,9 (-14%) | ok |
| Bruno | 1200 | 4,9 / 4,5 (+10%) | 6,4 / 5,3 (+20%) | ok |
| Clara | 1400 | 4,3 / 4,2 (+3%) | 5,4 / 4,8 (+13%) | ok |
| Davi | 1550 | 4,1 / 4,0 (+1%) | 4,8 / 4,5 (+7%) | ok |
| Elisa | 1600 | 3,7 / 4,0 (-7%) | 4,4 / 4,3 (+0%) | ok |
| Fábio | 1750 | 3,5 / 3,8 (-7%) | 4,6 / 4,0 (+15%) | ok |
| Gabi | 1900 | 3,2 / 3,6 (-13%) | 3,6 / 3,7 (-3%) | ok |
| Hugo | 2000 | 3,4 / 3,5 (-4%) | 3,7 / 3,6 (+4%) | ok |
| Iara | 2080 | 3,1 / 3,5 (-10%) | 2,8 / 3,4 (-17%) | ok |
| João | 2150 | 3,1 / 3,4 (-9%) | 3,6 / 3,3 (+9%) | ok |
| Karina | 2200 | 3,3 / 3,3 (-1%) | 3,2 / 3,2 (-1%) | ok |
| Léo | 2300 | 2,9 / 3,2 (-11%) | 1,5 / 3,1 (-51%) | fora da meta |
| Marta | 2400 | 3,5 / 3,1 (+11%) | 2,8 / 2,9 (-3%) | ok |
| Nilo | 2500 | 2,6 / 3,1 (-14%) | 1,0 / 2,8 (-64%) | fora da meta |
| Olga | 2700 | 2,3 / 2,9 (-20%) | 2,0 / 2,5 (-20%) | ok |

## Ajustes

Nos bots de Maia-3, rating interno @ temperatura.

| Bot | Antes | Depois |
|---|---|---|
| Nina | 915 @ 1,6 | 715 @ 0,9 |
| Beto | 1090 @ 1,45 | 890 @ 0,9 |
| Lia | 1258 @ 1,3 | 1058 @ 0,8 |
| Tomás | 1393 @ 1,2 | 1193 @ 0,8 |
| Ana | 1425 @ 1,15 | 1325 @ 0,8 |
| Bruno | 1555 @ 1 | 1455 @ 0,8 |
| Clara | 1685 @ 0,85 | 1585 @ 0,8 |
| Davi | 1785 @ 0,7 | 1685 @ 0,8 |
| Elisa | 1820 @ 0,65 | 1720 @ 0,7 |
| Fábio | 1915 @ 0,55 | 1815 @ 0,7 |
| Gabi | 2015 @ 0,45 | 1915 @ 0,7 |
| Hugo | 2080 @ 0,4 | 2080 @ 0,7 |
| Iara | 2132 @ 0,35 | 2132 @ 0,6 |
| João | 2178 @ 0,3 | 2178 @ 0,5 |
| Karina | `UCI_Elo` 2075 | `UCI_Elo` 1975 |
| Léo | `UCI_Elo` 2135 | `UCI_Elo` 2075 |
| Marta | `UCI_Elo` 2190 | `UCI_Elo` 2175 |
| Nilo | `UCI_Elo` 2245 | `UCI_Elo` 2275 |
| Olga | `UCI_Elo` 2350 | `UCI_Elo` 2475 |

Antes da calibração, as temperaturas iam de 1,6 a 0,3 para afastar as forças nos duelos. Medidos contra pessoas, os bots fracos erravam mais que elas, e os fortes, menos.

## Torneio

| Duelo | Placar do mais forte | Diferença medida | Indicada | Situação |
|---|---|---|---|---|
| Nina × Beto | +127 =25 -48 (70%) | 145 ± 52 | 250 | fora da meta |
| Beto × Lia | +139 =20 -41 (75%) | 186 ± 55 | 250 | ok |
| Lia × Tomás | +114 =20 -66 (62%) | 85 ± 50 | 200 | fora da meta |
| Tomás × Ana | +112 =29 -59 (63%) | 94 ± 50 | 50 | ok |
| Ana × Bruno | +102 =19 -79 (56%) | 40 ± 48 | 200 | fora da meta |
| Bruno × Clara | +109 =26 -65 (61%) | 78 ± 49 | 200 | fora da meta |
| Clara × Davi | +96 =28 -76 (55%) | 35 ± 48 | 150 | fora da meta |
| Davi × Elisa | +97 =22 -81 (54%) | 28 ± 48 | 50 | ok |
| Elisa × Fábio (600 partidas) | +282 =68 -250 (53%) | 19 ± 28 | 150 | fora da meta |
| Fábio × Gabi | +94 =25 -81 (53%) | 23 ± 48 | 150 | fora da meta |
| Gabi × Hugo | +100 =26 -74 (56%) | 45 ± 49 | 100 | ok |
| Hugo × Iara | +112 =27 -61 (63%) | 91 ± 50 | 80 | ok |
| Iara × João | +94 =37 -69 (56%) | 44 ± 49 | 70 | ok |
| João × Karina | +125 =17 -58 (67%) | 121 ± 51 | 50 | ok |
| Karina × Léo | +110 =8 -82 (57%) | 49 ± 49 | 100 | ok |
| Léo × Marta | +118 =4 -78 (60%) | 70 ± 49 | 100 | ok |
| Marta × Nilo | +111 =8 -81 (57%) | 53 ± 49 | 100 | ok |
| Nilo × Olga | +120 =7 -73 (62%) | 83 ± 50 | 200 | fora da meta |
| Olga × Titã | +200 =0 -0 (100%) | 1040 ± 482 | — | ok |

## Diferenças que ficam

**Léo e Nilo erram menos feio que as pessoas.** Os dois ficam dentro da meta na perda média, mas cometem cerca de metade, ou menos, dos erros graves. O Stockfish não tem ajuste para isso. Os bots de Stockfish são medidos com um lance por posição, então a frequência de erros graves de cada um vem de 6 a 20 erros e oscila bastante.

**Os bots ficam mais próximos entre si do que os ratings indicam.** De Nina a João são 1.900 pontos de rating, e as diferenças medidas somam cerca de 900. Oito pares saem da meta de 100 pontos: Nina × Beto, Lia × Tomás, Ana × Bruno, Bruno × Clara, Clara × Davi, Elisa × Fábio, Fábio × Gabi e Nilo × Olga. Entre os bots de Maia-3, as duas metas competem: para afastar mais as forças, eles teriam de errar mais, ou menos, que as pessoas. Foi mantida a semelhança com as pessoas.

**Nem toda ordem está provada.** O mais forte fez mais da metade dos pontos em todos os pares. Em oito deles, porém, a margem de erro ainda alcança o empate: Ana × Bruno, Clara × Davi, Davi × Elisa, Elisa × Fábio, Fábio × Gabi, Gabi × Hugo, Iara × João e Karina × Léo.

**Ajuste e conferência usam as mesmas posições.** Os ajustes dos bots de Maia-3 foram escolhidos nas 600 posições da tabela. Em posições novas, a semelhança com as pessoas pode ser um pouco menor.

**Elisa × Fábio teve partidas extras.** Nas primeiras 200, Fábio fez 49,75% dos pontos. Nas 400 seguintes, 54%. A tabela mostra as 600 juntas: 52,7%.

**Os pares com Stockfish foram jogados duas vezes.** Na primeira, o computador passou para a bateria no meio do torneio. Só a segunda, na tomada, está na tabela. Os últimos dois minutos de Olga × Titã também rodaram na bateria, em um duelo que o Titã venceu por 200 a 0.

## Como repetir

```bash
node tools/collect-games.mjs 200
node tools/compare.mjs --tune
node tools/tournament.mjs 200 --save .calibracao/torneio
node tools/compare.mjs
```

A coleta baixa cerca de 37 MB. A primeira comparação leva cerca de 1 hora em um Mac com 10 núcleos, e o torneio, cerca de 3 horas, com o computador na tomada. Os dados ficam em `.calibracao/`, fora do repositório.

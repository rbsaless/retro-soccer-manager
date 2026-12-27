# Retro Soccer: World Edition

![Logo oficial](assets/logo-retro-soccer-world-edition.png)

Jogo de futebol retrô de seleções e clubes, feito em HTML, CSS e JavaScript puro, sem etapa de build. O campo usa proporções oficiais (105 x 68 m em escala própria), com grande/pequena área, marca do pênalti, círculo central e gol na mesma razão do campo real.

**Jogar online:** https://raw.githack.com/rbsaless/retro-soccer-v3/main/index.html

## Controles

- Setas: mover
- S: passe
- D: chute (segure para carregar a força; sem Q ele sobe, carga máxima pode isolar ou buscar o ângulo)
- Q + D: chute rasteiro (segure Q junto da carga: ganha força, mas vai rasteiro; Q fora da carga baixa a mentalidade)
- Lateral, tiro de meta e escanteio: setas miram, S cobra curto e D cobra forte/longe
- E: correr
- ESC: pausar

## Estrutura

```text
index.html        página do jogo
css/              estilos
js/               lógica do jogo
js/data/          dados dos times
squads-data.js    elencos gerados (arquivo grande, fica na raiz)
musicas/          trilhas e sons
assets/           logo oficial e imagens do jogo
tools/            scripts de apoio (não fazem parte do jogo)
```

Para rodar localmente, sirva a pasta com qualquer servidor estático, por exemplo `python3 -m http.server`, e abra o endereço no navegador.

## Modo Dirigente (Manager)

Cópia adaptada do Retro Soccer V3 com o **Modo Dirigente** permanente no menu
principal: você escolhe um clube de qualquer divisão (Séries A, B, C ou D),
escala o time e escolhe formação e estilo tático. Em cada jogo do seu time
você escolhe como participar: **jogar** controlando os jogadores,
**assistir** comandando da área técnica (a CPU joga com a sua tática) ou
**simular** o resultado na hora.

Calendário da temporada: **Estadual** primeiro (clubes do estado do seu
time), depois o **Brasileirão** da sua divisão (38 rodadas) com **Copa do
Brasil** (chave de 64) e **Libertadores** (desde as oitavas: 4 brasileiros
x 4 argentinos + 8 sul-americanos) intercaladas entre as rodadas. As outras
divisões simulam rodada a rodada. Mata-matas em ida e volta, vale o
agregado, **sem regra do gol fora de casa**: empatou no somatório, pênaltis.
O último jogo do ano é o **Mundial**: campeão da Libertadores contra o
**Barcelona** (liga provisória "Outras", só nesta versão), jogo único —
empate no tempo normal vai direto pros pênaltis, sem prorrogação.
Fim de temporada com campeões (incl. o mundial), acesso/rebaixamento
(4 sobem, 4 descem) e
classificados à Libertadores. Progresso salvo no navegador (localStorage).

Hub do modo com abas: Início, Calendário, Jogos, Tabela, Copas e
Escalação/Tática. Código do modo em `js/manager.js`.

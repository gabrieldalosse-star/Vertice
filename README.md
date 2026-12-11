# Vértice
Aplicativo web de prescrição e acompanhamento de sessões para treinadores. A prévia local começa com atletas fictícios. Um projeto Firebase configurado começa com a conta do treinador vazia.

## Teste rápido
Com Node.js 20 ou superior, rode `npm start` na pasta que contém este arquivo e abra http://127.0.0.1:4173. Nenhuma instalação de dependências é necessária. Rode `npm test` para verificar o motor de datas, os ciclos e os cálculos.

Escolha um atleta. Observe os ciclos em vigor, monte um treino com dois exercícios de força e salve. A data determina a qual microciclo a sessão pertence. Confira a mesma sessão nas páginas de mesociclo e macrociclo. Experimente os recortes por dia, semana e mês. Em Biblioteca, cadastre um exercício ou edite sua descrição e seu vídeo. Na demonstração, os registros ficam no navegador e os vídeos no IndexedDB.

## Publicação
O [tutorial Firebase e GitHub Pages](docs/FIREBASE.md) cobre login Google, persistência por treinador, regras, vídeos e hospedagem. O site usa caminhos relativos para funcionar sob o nome do repositório. O acesso implementado é o do treinador. Os atletas são cadastros selecionáveis dentro dessa conta.

## Organização
- `index.html` inicia o aplicativo.
- `web/model.js` valida a periodização e calcula as métricas.
- `web/app.js` controla navegação, visualizações e persistência da demo.
- `web/forms.js` implementa os editores de atletas, exercícios, sessões e ciclos.
- `web/store.js` integra autenticação, transações e arquivos do Firebase.
- `web/config.js` recebe a configuração pública do aplicativo web.
- `tests/` contém os testes de regressão.
- As regras do Firestore e do Storage estão na raiz.

## Critérios das métricas
Volume-carga por exercício de força = séries × repetições × carga externa total em kg. Exemplo: 3 × 8 × 40 = 960 kg. Registre 20 kg para dois halteres de 10 kg usados simultaneamente. Se a carga varia entre séries, adicione linhas separadas. Para unilateral, registre o total de repetições efetivamente contabilizadas na série. A tonelagem depende do exercício, amplitude e equipamento. Leia a evolução no contexto da própria prescrição.

Séries por grupamento contam as séries de força atribuídas ao grupamento principal. A meta semanal é individual, editável e definida pelo treinador. Saltos, distância e tempo usam unidades separadas. Uma sessão concluída substitui os valores planejados pelos executados nos totais da agenda. Carga interna (UA) = minutos realizados × PSE da sessão (0–10). Exemplo: 50 min × 5 = 250 UA. A PSE representa o relato do atleta. O sistema não estabelece limites clínicos de fadiga ou um mínimo universal de séries.

## Referências de produto e método
O calendário com montagem de sessões e exercícios personalizáveis toma como referência o [guia do TrainingPeaks](https://www.trainingpeaks.com/learn/trainingpeaks-athlete-user-guide/). A biblioteca junto da programação também aparece no [TrainHeroic](https://www.trainheroic.com/strength-training-plans/). A escolha de implementação do Vértice foi manter a atribuição automática por data e separar as unidades ao agregar os ciclos. Não foi feito benchmark de velocidade entre produtos.

- [IUSCA — Resistance Training Recommendations to Maximize Muscle Hypertrophy](https://doi.org/10.47206/ijsc.v1i1.81).
- [World Rugby — medição prática da carga de sessão](https://www.world.rugby/the-game/player-welfare/medical/player-load/coaches-guidance).
- [Consenso do COI sobre monitoramento de carga](https://bjsm.bmj.com/content/50/17/1030).

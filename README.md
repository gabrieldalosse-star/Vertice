# BEZERK

[Abrir no GitHub Pages](https://gabrieldalosse-star.github.io/Vertice/) · [Código da versão atual](vertice/)

Aplicativo multiesportivo com prescrição de treinos, periodização, vídeos, registro por série, cronômetro, mensagens e acompanhamento de frequência e esforço. O aluno vê a sequência completa e inicia o treino pelo botão fixo no topo.

## Acesso

O GitHub Pages executa o BEZERK diretamente, sem redirecionamento e sem conta externa. O modo local guarda treinos e vídeos no navegador. Os perfis locais são uma forma de navegação, sem isolamento entre pessoas com acesso ao aparelho. Use apenas em dispositivo pessoal. Limpar os dados do site apaga os registros locais.

A instalação privada é separada e não compartilha dados com o Pages. O treinador cadastra o e-mail da conta ChatGPT do aluno, libera o mesmo e-mail no compartilhamento do site e envia o link individual. O servidor verifica a identidade e restringe os treinos ao vínculo cadastrado. A prévia do treinador não registra sessões em nome do aluno.

## Desenvolvimento

Com Node.js 24 e Bash, execute os comandos a partir da raiz do repositório.

```sh
npm test
npm run build
npm run validate
npm start
```

Acesse http://127.0.0.1:3000. Os comandos da raiz usam o projeto atual em vertice/. O servidor local simula a identidade de um treinador e usa dados em memória descartados ao reiniciar. Mantenha esse servidor restrito ao desenvolvimento local.

## Hospedagem

O Worker em dist/server/index.js requer D1 como DB, R2 como BUCKET e OWNER_EMAIL configurado no ambiente do servidor. A identidade depende do gateway autenticado do Sites. Não exponha o Worker diretamente a clientes que possam definir os cabeçalhos de identidade. Mantenha o site privado e as credenciais fora do repositório.

A versão ativa está em vertice/. Os arquivos anteriores de Firebase na raiz pertencem à implementação legada. A publicação no GitHub não migra os dados antigos nem atualiza automaticamente o Worker.

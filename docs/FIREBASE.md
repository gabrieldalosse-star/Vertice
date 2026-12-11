# Conectar o Vértice ao Firebase e publicar no GitHub Pages

A configuração tem duas partes. O GitHub Pages entrega a interface. O Firebase identifica o treinador, armazena cadastros e treinos no Firestore e recebe os vídeos no Cloud Storage. Use um projeto Firebase exclusivo para o Vértice. A publicação das regras abaixo substitui as regras dos serviços no projeto escolhido.

## 1. Criar o projeto e registrar o app Web

1. Abra o [Console Firebase](https://console.firebase.google.com), crie o projeto e anote seu **ID do projeto**. Analytics é opcional.
2. Em **Configurações do projeto → Geral → Seus aplicativos**, registre um aplicativo Web pelo ícone **</>**. A hospedagem será feita pelo GitHub Pages.
3. Copie o objeto de configuração fornecido pelo console. Em `web/config.js`, substitua `null` pelo objeto completo. Preserve o nome `window.firebaseConfig`. O resultado segue este formato:

```js
window.firebaseConfig = {
  apiKey: "COPIE_DO_CONSOLE",
  authDomain: "COPIE_DO_CONSOLE",
  projectId: "COPIE_DO_CONSOLE",
  storageBucket: "COPIE_DO_CONSOLE",
  messagingSenderId: "COPIE_DO_CONSOLE",
  appId: "COPIE_DO_CONSOLE"
};
```

Use exatamente o nome do bucket fornecido pelo console. Caso tenha registrado o app web antes de criar o bucket, confira esse campo novamente após o passo 3. A configuração Web identifica o app e pode acompanhar o código público. Chaves privadas, credenciais do Admin SDK e arquivos de conta de serviço devem ficar fora do repositório. As regras nos passos seguintes controlam o acesso aos dados. [Configuração Web](https://firebase.google.com/docs/web/setup) · [Chaves de API](https://firebase.google.com/docs/projects/api-keys)

## 2. Ativar a conta Google e o Firestore

1. Abra **Authentication → Método de login**. Habilite **Google**, selecione o e-mail de suporte e salve.
2. Em **Authentication → Configurações → Domínios autorizados**, adicione somente o host que servirá o app, por exemplo `seu-usuario.github.io`. Para testes locais, adicione também `localhost`. Para domínio próprio, adicione o host final correspondente.
3. Em **Firestore Database → Criar banco de dados**, escolha o banco padrão `(default)`, edição compatível com o SDK Firebase Web, região e modo de produção. Os documentos serão criados pelo app conforme você cadastrar seus atletas.
4. Uma conta Google identifica um treinador. O espaço real começa com os dados desse UID. Esta versão não concede automaticamente acesso ao atleta cadastrado nem compartilha atletas entre treinadores.

[Login Google na Web](https://firebase.google.com/docs/auth/web/google-signin) · [Primeiros passos no Firestore](https://firebase.google.com/docs/firestore/quickstart)

## 3. Preparar o armazenamento de vídeos

1. Em **Storage → Primeiros passos**, provisione o bucket padrão. O Firebase exige o plano **Blaze** para manter acesso ao Cloud Storage. Revise a região e os preços antes de vincular o faturamento. Consumo de armazenamento e transferência pode gerar cobrança.
2. Em `docs/cors.example.json`, substitua `SEU-USUARIO` pelo dono do repositório. Se usar domínio próprio, inclua sua origem completa, com HTTPS. A origem de produção termina no host, mesmo quando o app abre em `/vertice/`. Para desenvolvimento local, mantenha a origem e a porta em que o servidor realmente roda.
3. Pelo Google Cloud Shell, envie o arquivo CORS ajustado e configure o bucket usando o nome exato apresentado em Storage. Execute na pasta que contém o arquivo:

```sh
gsutil cors set cors.example.json gs://NOME-EXATO-DO-BUCKET
gsutil cors get gs://NOME-EXATO-DO-BUCKET
```

O app grava o caminho interno do vídeo no exercício. Na reprodução, o SDK verifica o acesso do usuário e cria uma URL temporária no navegador. A reprodução depende do suporte do navegador ao codec do arquivo. Para demonstrativos, prefira MP4/H.264. A validação aceita MP4, WebM e MOV de até 50 MiB cada. O download carrega o clipe inteiro em memória. Upload e gravação do exercício são operações distintas. Se o cadastro falhar após o envio, confira e remova eventuais clipes órfãos pelo console.

[Condições do Storage](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024) · [Download autenticado e CORS](https://firebase.google.com/docs/storage/web/download-files)

## 4. Publicar as regras de acesso

No Console, abra **Firestore Database → Regras**, cole o conteúdo de `firestore.rules` e publique. Depois abra **Storage → Regras**, cole `storage.rules` e publique. Para automatizar a mesma operação, use o terminal na raiz do projeto com a CLI Firebase instalada e uma conta que tenha permissão no projeto:

```sh
firebase login
firebase projects:list
firebase deploy --only firestore:rules,storage --project SEU-ID-DE-PROJETO
```

Os arquivos de regras acompanham o código para revisão de alterações. Cada usuário Google autenticado pode criar seu próprio espaço de treinador. Se a sua implantação for restrita a técnicos previamente autorizados, implemente a aprovação de contas nas regras antes de abrir o cadastro ao público. [Publicar regras](https://firebase.google.com/docs/rules/manage-deploy)

## 5. Testar no computador

Com Node.js e npm instalados, abra o terminal na pasta que contém `index.html` e execute:

```sh
npx --yes http-server@14.1.1 . -p 8080 -c-1
```

Abra [localhost:8080](http://localhost:8080), permita o pop-up de autenticação e entre com sua conta Google. A demonstração pode ser usada com `window.firebaseConfig = null`. Para testar as integrações reais, sirva a página por HTTP local ou HTTPS.

## 6. Publicar a página de teste no GitHub

1. Crie um repositório, por exemplo `vertice`. Uma opção simples para contas gratuitas é o repositório público, com dados dos atletas mantidos exclusivamente no Firebase.
2. Envie **o conteúdo da pasta do projeto**. Confira que `index.html` e a pasta `web/` aparecem na raiz da branch `main`. Você pode usar **Add file → Upload files** ou, ao começar com um repositório remoto vazio, os comandos abaixo:

```sh
git init -b main
git add .
git commit -m "Adiciona protótipo do Vértice"
git remote add origin https://github.com/SEU-USUARIO/vertice.git
git push -u origin main
```

3. Em **Settings → Pages → Build and deployment**, escolha **Deploy from a branch**, branch **main**, pasta **/(root)** e salve.
4. Acompanhe **Actions** até a implantação terminar. Abra o endereço que o GitHub informar. Para o exemplo, será `https://SEU-USUARIO.github.io/vertice/`.
5. Confirme que o domínio dessa URL consta em Authentication e a origem em CORS. Faça login, selecione seu atleta e confirme os dados após atualizar a página.

[Publicação a partir de uma branch](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 7. Validar o primeiro acesso

- Cadastre um atleta fictício na conta Google A. Reabra a página e confira o cadastro no seletor.
- Crie seus ciclos e um treino em uma data coberta pelos três níveis. Confira o treino nos totais e confira se mudar o filtro apenas troca o período exibido.
- Edite um exercício, envie um clipe pequeno e reproduza após recarregar. O Firestore deve exibir o registro do exercício e o Storage o objeto de vídeo.
- Abra uma janela privativa. Entre com a conta B. O atleta e o vídeo da conta A devem permanecer privados.
- No **Rules Playground**, simule uma leitura de documento de A como usuário B ou sem autenticação. O resultado esperado é acesso negado.

## Estrutura dos dados

| Local | Conteúdo |
| --- | --- |
| Firestore `coaches/{uid}/athletes/{id}` | Cadastro vinculado à conta do treinador |
| Firestore `coaches/{uid}/cycles/{id}` | Planejamento dos ciclos |
| Firestore `coaches/{uid}/sessions/{id}` | Prescrição e informações de volume |
| Firestore `coaches/{uid}/exercises/{id}` | Ficha editável e referência ao vídeo |
| Storage `coaches/{uid}/videos/{id}` | Arquivo de vídeo demonstrativo |

A gravação usa transações com revisão por documento. Se o mesmo registro mudar em outro navegador, recarregue a versão atual antes de reaplicar a edição. Para este protótipo, as coleções do treinador são carregadas quando requisitadas. Uma base com múltiplas temporadas e milhares de sessões deve usar consultas por atleta e intervalo paginadas antes de ampliar o uso.

## Solucionar problemas

| Sintoma | O que conferir |
| --- | --- |
| Abre sempre na demonstração | Confira se a versão publicada de `web/config.js` contém a configuração do app. |
| Login bloqueado ou domínio não autorizado | Permita o pop-up iniciado pelo botão de login, habilite Google e confira o host em Authentication. |
| Permission denied | Confirme o usuário atual, o ID do projeto e se as duas regras foram publicadas no destino correto. |
| Upload falha | Verifique tipo, tamanho, bucket, conexão e plano do projeto. |
| Vídeo salvo mas falha na reprodução | Compare a origem e a porta no CORS, confirme as regras de leitura e teste um MP4/H.264. |
| Página retorna 404 | Confira `index.html` na raiz da branch escolhida e a URL em Settings → Pages. |

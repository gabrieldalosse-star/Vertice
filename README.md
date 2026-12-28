# BEZERK

[Acesso online](https://gabrieldalosse-star.github.io/Vertice/bezerk.html) · [Dados locais anteriores](https://gabrieldalosse-star.github.io/Vertice/local.html)

## Ativação do Firebase

O app Web usa o projeto vertice-50b4e. Antes de cadastrar alunos, confirme o projeto no console, ative E-mail/senha e Google em Authentication e autorize gabrieldalosse-star.github.io. Use Firestore padrão. Revise as regras atuais, preserve as rotas de outros sistemas e incorpore os blocos de firestore.rules. Não deixe regras globais permissivas. Publicar no GitHub não publica regras no Firebase.

No console, crie o documento bezerkConfig/access com o campo de texto email igual ao e-mail verificado do treinador em minúsculas. Esse documento só pode ser alterado pela administração. Não grave senhas no Firestore. A configuração Web pública não contém credenciais administrativas.

## Como usar

Entre como treinador. Em Alunos, cadastre o e-mail do atleta, selecione o perfil e copie o link do aluno. Envie o link individual. O aluno deve guardá-lo e sempre usá-lo para entrar. Pode entrar com Google ou criar uma conta, confirmar o e-mail e entrar novamente. Para suspender ou reativar o vínculo use Alunos. A sessão termina ao recarregar. O cronômetro é retomado no mesmo navegador após novo login.

A área online usa links HTTPS de vídeos. O modo local permanece independente, sem autenticação ou sincronização. Não use o modo local em aparelhos compartilhados. Os dados locais não são enviados ao Firebase. A aplicação privada em vertice/ usa seu próprio servidor.

## Validação

Execute npm test. Após ativar o projeto, valide com duas contas de teste, incluindo convite trocado, bloqueio, conclusão do treino, retorno do resultado e tentativa de acesso de aluno ao painel do treinador.

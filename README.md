# NAE — protótipo acadêmico

Painel local para organizar acolhimentos do NAE, com dados iniciais fictícios. Por enquanto, o modo de demonstração permite entrar com qualquer e-mail e senha preenchidos.

## Executar localmente

Requer Node.js instalado.

```powershell
npm.cmd install
npm.cmd run dev
```

Abra `http://localhost:5173`. O React/Vite atende a interface e o Express disponibiliza a API local em `http://localhost:3001/api`.

Para executar a versão compilada, rode `npm.cmd run build` e depois `npm.cmd start`. A aplicação e a API ficam disponíveis em `http://localhost:3001`.

Os testes de regressão são executados com `npm.cmd test`. Eles usam arquivos temporários separados e não alteram os registros locais do protótipo.

## Primeiro acesso

Abra `http://localhost:5173` e clique em **Entrar**. O formulário já vem com `teste@exemplo.com` e senha `123`; você pode usar qualquer outro e-mail válido e qualquer senha preenchida. Não precisa de cadastro nem aprovação. A sessão é identificada como **Demonstração** e permite testar todas as telas; a senha informada não é salva.

## Ativar contas aprovadas futuramente

O fluxo de aprovação continua disponível para quando for necessário. Para ativá-lo, defina `$env:NAE_AUTH_MODE = 'approved'` e reinicie o servidor. Sem essa configuração, o padrão é `demo`.

Ao ativar as contas aprovadas, o e-mail e a senha inicial do administrador ficam em `server/admin-access.txt`, arquivo local ignorado pelo Git. A senha não aparece no terminal nem no código da interface.

Para definir as credenciais iniciais antes de iniciar um banco novo:

```powershell
$env:NAE_ADMIN_EMAIL = 'seu.email@uninassau.edu.br'
$env:NAE_ADMIN_PASSWORD = 'SubstituaPorUmaSenhaUnica!2026'
npm.cmd run dev
```

A senha exige 12 a 200 caracteres, com maiúscula, minúscula, número e símbolo. As variáveis configuram somente a criação inicial; não substituem uma conta existente. Para configurar os domínios aceitos, use `NAE_INSTITUTIONAL_DOMAINS` com valores separados por vírgula. Os padrões locais são `uninassau.edu.br,sereducacional.com`; confirme os domínios usados pela instituição antes da implantação. Em HTTPS, configure `NAE_COOKIE_SECURE=true`.

Novos usuários usam **Solicitar cadastro**, informam e-mail institucional e criam a senha. O cadastro permanece pendente até o administrador conferir o vínculo e aprovar as permissões. A categoria declarada e o domínio do e-mail não concedem acesso automático. Em Administração, **Gerenciar privilégios** permite revisar permissões, revogar ou reativar acesso com justificativa e confirmação. A revisão de privilégios e a revogação encerram as sessões anteriores; o último administrador ativo é preservado. O histórico das decisões fica na Auditoria.

## Telas disponíveis

- Visão geral com cartões alinhados e ajuda sob demanda.
- Agenda com dados operacionais, disponibilidade, cadastro e status do atendimento.
- Estudantes com ficha, síntese do acompanhamento, providências e retorno previsto por atendimento. Salvar uma previsão de retorno não cria agendamento; use **Novo atendimento** para reservar o horário.
- Registros restritos com autorização específica, histórico e anexos PDF/PNG/JPEG de até 5 MiB. Upload, substituição, remoção e download passam pelo servidor autenticado.
- Encaminhamentos com registro e histórico do NAE. O NAE não altera o status de análise da Coordenação; a interface não simula envio, visualização ou resposta institucional.
- Informativos com edição, publicação e agendamento por data futura dentro do editor.
- Relatórios agregados, Administração de usuários e Auditoria, conforme as permissões da conta.

Os registros, contas, solicitações, sessões e eventos ficam em `server/data.json`, criado no primeiro início. Atualizações preservam o banco existente e acrescentam os campos necessários. Os anexos ficam em `server/restricted-attachments/`, fora dos arquivos públicos. Faça backup dos dois em conjunto. Não exclua o banco para atualizar o sistema: isso remove também as contas e a Auditoria.

## Catálogo acadêmico

As opções novas de curso e turno usam um catálogo conservador da oferta presencial documentada de Aracaju no [Anexo I do regulamento oficial de 2026.2, página 5](https://lps-static.sereducacional.com/bo-assets/uploads/REGULAMENTO_REGULAR_VESTIBULAR_E_ENEM_PRESENCIAL_2026_2_UNINASSAU_de_01_07_a_31_07_8a60ad1122.pdf). A lista está centralizada em `src/lib/academicOffer.js` e é validada também pela API. Arquitetura e Urbanismo e o turno Integral não aparecem em novos cadastros porque não foram confirmados nessa fonte. Cursos e turnos antigos permanecem na ficha e podem ser mantidos ao editar outros dados.

Isso não constitui uma validação integral da oferta atual ou das modalidades digitais. O [edital de Aracaju para 2027.1](https://lps-static.sereducacional.com/bo-assets/uploads/EDITAL_PROCESSO_SELETIVO_CENTRO_UNIVERSITARIO_MAURICIO_DE_NASSAU_UNINASSAU_ARACAJU_2027_1_a6c764e7eb.pdf) remete à consulta no portal de inscrição; a ampliação do catálogo depende da confirmação institucional por curso, turno e modalidade.

## Revisão do relatório de ajustes

- Visão geral: cartões e painéis compartilham a mesma grade, incluindo a coluna de encaminhamentos, com empilhamento em telas menores.
- Agenda: removidos os blocos “Disponibilidade a validar”, “Próxima etapa” e os lembretes; o acompanhamento educacional e o retorno previsto ficam na ficha.
- Estudantes e registros: indicação discreta de registro restrito, orientações em Ajuda, anexos funcionais e conteúdo protegido por permissões no modo de contas aprovadas.
- Encaminhamentos: edição do andamento da Coordenação bloqueada na interface e API. Somente registro e histórico local do NAE são exibidos; nenhuma resposta institucional é simulada.
- Informativos: removida a ação duplicada “Agendar rascunho”; agendamento dentro do editor, com data futura.
- Relatórios: cartões e painéis compartilham a mesma grade; o resumo de encaminhamentos exibe seu rótulo e total. As explicações dos filtros ficam em Ajuda. Status e responsável filtram estudantes com atendimentos correspondentes, sem presumir vínculo com um atendimento específico ou resposta da Coordenação.
- Administração e Auditoria: gerenciamento de privilégios, confirmação, justificativa, revogação e registro do responsável estão implementados para contas aprovadas. Mensagens distinguem essa revogação do acesso aberto de demonstração.

Exceção solicitada para esta fase: manter login aberto em demonstração. Pendências externas: confirmação institucional da oferta atual por curso/turno/modalidade e integração para receber o andamento real da Coordenação. Essas pendências não devem ser apresentadas como concluídas.

## Acessibilidade e assistente de dúvidas

No canto inferior direito, **Ajuda** abre o assistente com perguntas sugeridas e campo para dúvidas. As respostas são orientações locais sobre as funções do NAE, sem IA externa, consulta a fichas ou envio de conversa ao servidor. A conversa pode ser limpa e não é gravada após recarregar a página.

O botão **Recursos de acessibilidade**, acima de Ajuda, oferece três opções de aparência (Padrão, Alto contraste escuro e Alto contraste claro), redução de movimento e leitura opcional ao apontar com o mouse ou focar com o teclado. A leitura começa somente após ativação e para com **Esc** ou **Parar leitura**. Exige uma voz local em português disponibilizada pelo navegador/dispositivo; se não existir, o painel informa a indisponibilidade. Valores de campos, senhas e conteúdo dos registros restritos não entram na leitura automática. Preferências visuais são lembradas no dispositivo, mas a voz não é reativada após recarregar.

Os temas de alto contraste ajustam texto, superfícies, campos, ícones, links sublinhados, estados e foco do teclado. O escuro usa fundo preto, texto branco e links amarelos; o claro usa superfícies brancas, texto escuro e links azuis. A escolha é pessoal e fica salva neste navegador. Preferências antigas de contraste migram para o tema claro. Padrão restaura a aparência original. Nenhum tema aplica filtros ou inversão em imagens, altera a grade ou impede as cores forçadas do sistema operacional (`forced-colors`). Ampliação usa o zoom nativo do navegador; o painel informa os atalhos.

A referência para o escuro é o [eMAG 3.1, seção 4.2](https://emag.governoeletronico.gov.br/#s4.2), com alternativas claras e escuras porque a preferência varia entre pessoas com baixa visão ([RNIB, Colour and contrast](https://media.rnib.org.uk/documents/Colour_and_contrast_for_people_with_sight_loss_2020.pdf)). Os temas buscam contraste de texto de pelo menos 7:1. A validação automatizada de telas e formulários não equivale à certificação de acessibilidade de toda a aplicação.

A navegação mantém foco visível, permite pular para o conteúdo, anuncia a tela pelo foco no título e trata os diálogos pelo teclado. Esses recursos complementam leitores de tela como NVDA e VoiceOver. Ainda é necessária validação com usuários e tecnologias assistivas reais; os testes automatizados não comprovam conformidade integral com WCAG.

## Limites desta versão

Esta continua sendo uma aplicação acadêmica local, sem integração com identidade institucional, envio de e-mail/WhatsApp, recuperação automática de senha ou resposta da Coordenação. Contas locais, senhas com scrypt, sessões HttpOnly e permissões por ação estão implementadas. O administrador confere o vínculo externamente. Alunos consultam apenas a própria matrícula; professores e coordenadores não recebem dados de encaminhamentos enquanto não houver vínculo autorizado implementado. A gestão de contas não concede automaticamente acesso clínico ou à Auditoria.

Use dados fictícios neste ambiente. O armazenamento em arquivos locais ainda não substitui infraestrutura institucional, criptografia de dados em repouso, gestão de credenciais, retenção, backup e validação de segurança/LGPD para produção.

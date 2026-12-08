import { canAccessPage } from './permissions.js';

const normalize = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

export const supportTopics = [
  { id: 'access', question: 'Como entrar no sistema?' },
  { id: 'agenda', question: 'Como agendar um atendimento?' },
  { id: 'students', question: 'Onde encontro a ficha do estudante?' },
  { id: 'follow-up', question: 'Como registrar um retorno?' },
  { id: 'attachments', question: 'Como anexar um documento?' },
  { id: 'referrals', question: 'Como acompanhar um encaminhamento?' },
  { id: 'publications', question: 'Como agendar um informativo?' },
  { id: 'reports', question: 'Como consultar os relatórios?' },
  { id: 'accessibility', question: 'Como ativar a leitura em voz alta?' },
  { id: 'privacy', question: 'Quem pode consultar registros restritos?' },
  { id: 'administration', question: 'Como revogar o acesso de um usuário?' },
  { id: 'audit', question: 'Onde consultar a Auditoria?' },
];

const pageTopics = { agenda: 'agenda', students: 'students', referrals: 'referrals', informatives: 'publications', reports: 'reports', admin: 'administration', audit: 'audit', 'new-appointment': 'agenda', 'new-student': 'students' };
const navigate = (page, label) => ({ type: 'navigate', page, label });
const answer = (id, title, paragraphs, action) => ({ id, title, paragraphs, ...(action ? { action } : {}) });

function topicAnswer(topic, context) {
  switch (topic) {
    case 'access': return context.demo
      ? answer(topic, 'Acesso de demonstração', ['Por enquanto, use qualquer e-mail válido e qualquer senha preenchida. O exemplo teste@exemplo.com com senha 123 já aparece no formulário.', 'Não é necessário solicitar cadastro ou aguardar aprovação. A sessão de demonstração permite testar as telas e não salva a senha informada.'])
      : answer(topic, 'Acesso à conta', ['Entre com sua conta aprovada. Se ainda não tiver acesso, use Solicitar cadastro na tela de entrada. O administrador confere o vínculo institucional e aprova as permissões.', 'Se perdeu a senha ou a autorização, procure o administrador responsável pelo NAE. A recuperação por e-mail ainda não está integrada.']);
    case 'agenda': return answer(topic, 'Agendar um atendimento', ['Na Agenda, escolha Novo atendimento. Selecione o estudante, confira a data e escolha um horário disponível. Depois, confirme o agendamento.', 'Se o estudante ainda não estiver cadastrado, faça primeiro o cadastro na área Estudantes. O sistema verifica conflitos de horário ao salvar.'], navigate('agenda', 'Abrir Agenda'));
    case 'students': return answer(topic, 'Ficha do estudante', ['Em Estudantes, busque pelo nome ou pela matrícula e escolha Abrir ficha.', 'A ficha reúne o acompanhamento, os atendimentos e os encaminhamentos disponíveis para sua conta. Registros restritos exigem uma permissão específica.'], navigate('students', 'Abrir Estudantes'));
    case 'follow-up': return answer(topic, 'Acompanhamento e retorno', ['Abra a ficha em Estudantes e selecione o atendimento de referência. Registre a síntese, os combinados, as próximas providências e o retorno previsto.', 'Salvar uma data de retorno na ficha não reserva um horário. Para confirmar o retorno na Agenda, crie também um Novo atendimento.'], navigate('students', 'Abrir fichas dos estudantes'));
    case 'attachments': return answer(topic, 'Anexar um documento', ['Abra a ficha do estudante e entre em Consultar registros restritos. Crie ou edite um registro, escolha Selecionar arquivo e salve o registro.', 'São aceitos PDF, PNG e JPG de até 5 MiB. Para substituir ou remover um anexo, edite o registro e salve novamente. A consulta e os anexos dependem das permissões da conta.'], navigate('students', 'Abrir Estudantes'));
    case 'welcome': return answer(topic, 'Como posso ajudar?', ['Posso explicar como usar a Agenda, as fichas, os anexos, os encaminhamentos e os informativos. Escolha uma sugestão ou escreva sua dúvida.']);
    case 'referrals': return answer(topic, 'Encaminhamentos à Coordenação', ['Em Encaminhamentos à Coordenação, consulte a solicitação e abra seu histórico. Para criar uma solicitação, use Registrar encaminhamento ou a opção disponível na ficha.', 'O NAE registra o contexto educacional e o apoio solicitado. O andamento da análise pertence à Coordenação. Este ambiente não confirma envio, visualização ou resposta institucional.'], navigate('referrals', 'Abrir Encaminhamentos'));
    case 'publications': return answer(topic, 'Editar e agendar informativos', ['Na área de informativos, escolha Editar para ajustar uma publicação ou um rascunho. No editor, informe o início da publicação e escolha Agendar quando a data for futura.', 'Salvar rascunho guarda o conteúdo para continuar depois; Agendar define quando a publicação ficará disponível no sistema. A seleção de e-mail ou WhatsApp não envia mensagens, pois esses canais ainda não estão integrados.'], navigate('informatives', 'Abrir Informativos'));
    case 'reports': return answer(topic, 'Consultar os relatórios', ['Em Relatórios, selecione o período e os demais filtros e escolha Aplicar filtros. Os cartões e gráficos mostram os totais correspondentes.', 'Os relatórios usam dados agregados e não incluem anexos ou conteúdo dos registros restritos. Não há uma função de exportação de relatório nesta versão.'], navigate('reports', 'Abrir Relatórios'));
    case 'accessibility': return answer(topic, 'Recursos de acessibilidade', ['Abra Acessibilidade para ativar a leitura em voz alta, ajustar o contraste ou reduzir movimentos. A leitura é opcional e depende de uma voz compatível disponível no navegador.', 'Você também pode navegar com Tab e Shift + Tab, ativar botões com Enter ou Espaço e fechar painéis com Escape. A leitura do site complementa o leitor de tela que você já utiliza.'], { type: 'accessibility', label: 'Abrir Acessibilidade' });
    case 'privacy': return answer(topic, 'Privacidade e permissões', ['O acesso aos registros restritos depende de uma autorização específica. Um cargo ou a gestão de contas não libera automaticamente documentos e observações protegidas.', 'Este assistente explica o uso do sistema e não consulta fichas, documentos ou diagnósticos. Evite enviar nomes, matrículas, laudos ou outros dados pessoais na conversa.'], { type: 'help', label: 'Abrir Ajuda e suporte' });
    case 'documents': return answer(topic, 'Acolhimento e documentos', ['Laudo ou diagnóstico não são obrigatórios para o acolhimento no NAE. O atendimento é educacional e não emite diagnósticos.', 'Quando um documento for recebido, o registro deve ficar na área restrita e incluir apenas o necessário. Dúvidas sobre a situação de uma pessoa devem ser tratadas diretamente com a equipe responsável.'], navigate('students', 'Abrir Estudantes'));
    case 'administration': return answer(topic, 'Gerenciar acessos', ['Na Administração, analise as solicitações de cadastro ou escolha Gerenciar privilégios em uma conta. Confira o vínculo e a finalidade antes de conceder permissões.', 'A revogação exige justificativa e confirmação, encerra as sessões da conta e fica registrada na Auditoria. No modo de demonstração, a entrada continua aberta para testes.'], navigate('admin', 'Abrir Administração'));
    case 'audit': return answer(topic, 'Histórico de Auditoria', ['A Auditoria registra responsáveis, horários, ações e resultados. Use a busca e o filtro por área para encontrar um evento e abra Ver evento para consultar seus metadados.', 'Os eventos não podem ser editados pela interface. A consulta à Auditoria não libera o conteúdo de registros restritos.'], navigate('audit', 'Abrir Auditoria'));
    case 'clinical': return answer(topic, 'Ajuda sobre o uso do sistema', ['Posso orientar o uso do NAE, mas não avalio diagnósticos, sintomas ou tratamentos e não consulto a situação individual de um estudante.', 'Para uma orientação sobre uma pessoa, procure a equipe responsável pelo NAE da sua instituição. Não inclua documentos ou informações de saúde nesta conversa.'], { type: 'help', label: 'Abrir Ajuda e suporte' });
    default: return answer('unknown', 'Vamos escolher um assunto', ['Não encontrei uma orientação segura para essa pergunta na ajuda do sistema. Posso explicar agendamentos, fichas, anexos, encaminhamentos, informativos e acessibilidade.', 'Escolha um dos assuntos ou procure a equipe responsável pelo NAE da sua instituição para uma dúvida específica.'], { type: 'help', label: 'Abrir Ajuda e suporte' });
  }
}

function findTopic(question, currentPage) {
  const query = normalize(question);
  if (!query) return 'unknown';
  if (/^(oi|ola|bom dia|boa tarde|boa noite|ajuda|obrigad[oa])$/.test(query)) return 'welcome';
  if (/\b(diagnostico|laudo)\b/.test(query) && /\b(obrigatori[oa]|precis[oa]|exigid[oa]|sem)\b/.test(query)) return 'documents';
  if (/\b(remedio|medicamento|tratamento|sintoma|diagnosticar|cura|depressao|ansiedade)\b/.test(query) || /\b(diagnostico|cid)\b/.test(query)) return 'clinical';
  if (/acessibil|leitor de tela|\b(nvda|jaws|voiceover|cego|cega|voz|mouse|teclado|tab|contraste|ouvir|ler|leitura)\b/.test(query)) return 'accessibility';
  if (/\bauditor|historico de (evento|acao)/.test(query)) return 'audit';
  if (/\brevog|privilegio|administracao|aprovar cadastro|aprovar solicitacao|gerenciar usuario/.test(query)) return 'administration';
  if (/\b(entrar|login|senha|email|acesso|aprovacao)\b|e mail|solicitar cadastro/.test(query)) return 'access';
  if (/\bprivac|\bpermiss|\brestrit|confiden|\blgpd\b|\bsensiv/.test(query) && !/anex|arquivo|documento/.test(query)) return 'privacy';
  if (/informativo|publica|rascunho|banner|notifica|whatsapp/.test(query)) return 'publications';
  if (/encaminh|coorden/.test(query)) return 'referrals';
  if (/anex|documento|laudo|atestado|arquivo|\b(pdf|png|jpg|jpeg)\b/.test(query)) return 'attachments';
  if (/acompanh|combinad|sintese|retorno|proxima acao/.test(query)) return 'follow-up';
  if (/relatorio|indicador|grafico|exportar/.test(query)) return 'reports';
  if (/agend|horario|atendimento|acolhimento/.test(query)) return 'agenda';
  if (/estudant|\baluno|ficha|matricula|cadastro/.test(query)) return 'students';
  if (/filtro|filtrar|busca|buscar/.test(query)) return pageTopics[currentPage] || 'unknown';
  return 'unknown';
}

export function getSupportAnswer(question, { demo = false, currentPage = '', isAuthenticated = false, permissions = [] } = {}) {
  const result = topicAnswer(findTopic(question, currentPage), { demo });
  if (result.action?.type === 'navigate' && (!isAuthenticated || !canAccessPage({ permissions }, result.action.page))) {
    const { action, ...withoutNavigation } = result;
    return withoutNavigation;
  }
  return result;
}

export function getSupportSuggestions(currentPage = '', isAuthenticated = false) {
  const first = isAuthenticated ? pageTopics[currentPage] || 'agenda' : 'access';
  const ids = [...new Set([first, 'accessibility', isAuthenticated ? 'attachments' : 'agenda', 'referrals'])];
  return ids.map((id) => supportTopics.find((topic) => topic.id === id)).filter(Boolean).slice(0, 4);
}

export function redactSupportQuestion(question) {
  return String(question).trim().slice(0, 300)
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[e-mail oculto]')
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[identificação oculta]')
    .replace(/(?:\(\d{2}\)|\b\d{2})\s?9?\d{4}[- ]?\d{4}\b/g, '[telefone oculto]');
}

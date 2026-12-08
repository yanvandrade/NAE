import { useState } from 'react';
import { CircleHelp } from 'lucide-react';
import Modal from './Modal.jsx';

/** Conteúdo dos pop-ups de apoio (frame 11.1 • Ajuda / Pop-ups, categorias e confirmações). */
export const helpTopics = {
  demonstracao: {
    title: 'Acesso para testes',
    sections: [
      ['Entrar na demonstração', 'Use qualquer e-mail com formato válido e qualquer senha preenchida. Por exemplo, teste@exemplo.com e 123. Não é necessário solicitar cadastro ou aguardar aprovação.'],
      ['Área de testes', 'A sessão de demonstração permite testar todas as telas. Ela não cria uma conta institucional e não salva a senha informada.'],
    ],
  },
  acesso: {
    title: 'Contas e autorizações',
    sections: [
      ['Solicitar acesso', 'Use seu e-mail institucional e crie uma senha. A solicitação fica pendente até um administrador conferir o vínculo, a função e a finalidade. O domínio do e-mail e a categoria declarada não liberam acesso.'],
      ['Permissões da conta', 'O acesso é direcionado automaticamente pelas permissões aprovadas. Gestão de contas, Auditoria e registros restritos exigem concessões separadas. Autorize apenas as ações necessárias à função.'],
      ['Revogação', 'Ao encerrar o vínculo ou mudar a função, o administrador pode revogar o acesso com confirmação e justificativa. A revogação encerra as sessões e registra o responsável na Auditoria.'],
      ['Ambiente local', 'As contas e aprovações são registradas neste sistema. Não há integração com o cadastro institucional nem verificação automática de vínculo ou envio de e-mail.'],
      ['Modo de demonstração', 'Enquanto o acesso para testes estiver aberto, qualquer e-mail válido e senha preenchida permitem entrar. Revogar uma conta aprovada não bloqueia esse acesso de demonstração. A proteção por conta só vigora no modo de contas aprovadas.'],
    ],
  },
  acompanhamento: {
    title: 'Acompanhamento do estudante',
    sections: [
      ['Onde registrar', 'Na ficha, selecione um atendimento para consultar ou registrar a síntese, os combinados e as próximas providências. Registre somente o contexto educacional necessário. Documentos e informações sensíveis ficam nos registros restritos.'],
      ['Retorno previsto', 'Salvar a data e a hora de retorno registra a previsão na ficha. Para reservar um horário, use Novo atendimento e confirme a disponibilidade na Agenda.'],
      ['Encaminhar uma demanda', 'Registre a solicitação à Coordenação a partir da ficha ou de Encaminhamentos. O registro local não comprova envio, visualização ou resposta.'],
    ],
  },
  encaminhamentos: {
    title: 'Encaminhamentos à Coordenação',
    sections: [
      ['Responsabilidades', 'O NAE registra a necessidade educacional e acompanha a solicitação. A Coordenação analisa e define a orientação final. O NAE não altera o andamento da análise da Coordenação.'],
      ['Situação disponível', 'O sistema mantém o registro e o histórico local do NAE. Sem integração institucional, não há confirmação de envio, visualização ou resposta da Coordenação.'],
      ['Dados necessários', 'Inclua apenas o contexto educacional e os apoios solicitados. Não copie laudos, diagnósticos, CID ou documentos restritos para o encaminhamento.'],
    ],
  },
  relatorios: {
    title: 'Relatórios e filtros',
    sections: [
      ['Indicadores', 'Os totais consideram o período e os filtros selecionados. Os relatórios não exibem documentos ou conteúdo dos registros restritos.'],
      ['Filtros dos encaminhamentos', 'Data e curso filtram as solicitações registradas. O período acadêmico usa o cadastro atual do estudante. Status e responsável selecionam estudantes com atendimentos correspondentes; não representam o status nem o responsável da análise da Coordenação. Não há vínculo entre uma solicitação e um atendimento específico.'],
      ['Oferta acadêmica', 'As novas opções de cursos e turnos usam um catálogo conservador da oferta presencial documentada de Aracaju em 2026.2. Arquitetura e Urbanismo e Integral aguardam confirmação específica. Valores antigos são preservados na ficha.'],
      ['Compartilhamento', 'Recortes pequenos podem identificar estudantes. A divulgação e a validação de relatórios oficiais dependem dos responsáveis institucionais.'],
    ],
  },
  auditoria: {
    title: 'Histórico de Auditoria',
    sections: [
      ['O que é registrado', 'Ações administrativas, decisões de cadastro, alterações de privilégios, revogações e operações nos registros incluem responsável, data, recurso e resultado. Os eventos não podem ser editados pela interface.'],
      ['Conteúdo protegido', 'A permissão de consultar Auditoria não libera documentos ou conteúdo de registros restritos. O histórico exibe metadados e os nomes dos campos alterados.'],
      ['Registros iniciais', 'Eventos iniciais de demonstração podem coexistir com os eventos criados no uso deste ambiente local. A trilha em arquivo local ainda depende de infraestrutura institucional para produção.'],
    ],
  },
  cadastro: {
    title: 'Cadastro e agendamento',
    sections: [
      ['Dados necessários', 'Nome, matrícula e curso obrigatórios. Demais campos opcionais. Confira cadastros existentes para evitar duplicidade.'],
      ['Identificação manual', 'Sem matrícula conhecida, use o registro manual restrito. Só o nome é obrigatório.'],
      ['Antes de agendar', 'Confira estudante, motivo, responsável autorizado, data e horário. Se houver conflito, escolha outro horário. O acompanhamento fica na ficha do estudante.'],
      ['Cursos e turnos', 'As opções seguem a oferta presencial documentada de Aracaju em 2026.2. A inclusão de outras modalidades, Arquitetura e Urbanismo ou Integral depende de confirmação institucional específica.'],
    ],
  },
  privacidade: {
    title: 'Privacidade e autorização',
    sections: [
      ['Acesso individual', 'Autorize por usuário, recurso, ação, finalidade e vigência. Cargo, perfil ou gestão de contas não liberam registros nem Auditoria.'],
      ['Compartilhamento mínimo', 'Professores recebem só orientações autorizadas da Coordenação, sem laudo, diagnóstico, CID ou histórico restrito.'],
      ['Responsabilidades', 'O NAE registra e acompanha; a Coordenação define a orientação final. Não copie documentos para encaminhamentos.'],
    ],
  },
  documentos: {
    title: 'Documentos e acolhimento',
    sections: [
      ['Acolhimento sem laudo', 'Diagnóstico, CID e laudo não são exigidos. O NAE é educacional e não emite diagnósticos ou laudos.'],
      ['Registro fiel à fonte', 'Registre só o necessário, conforme a fonte. Não infira condição ou suporte. Tipo e datas desconhecidos podem ficar em branco; anexo opcional.'],
      ['Onde consultar', 'Ficha → Registros e documentos → Consultar registros. Acesso individual autorizado. Relatórios usam dados agregados.'],
    ],
  },
  publicacao: {
    title: 'Publicação e notificações',
    sections: [
      ['Público e período', 'Público: alunos ou alunos e professores. Período independente do evento; fim opcional, até encerramento manual.'],
      ['Conteúdo obrigatório e opcional', 'Título, descrição e início da publicação obrigatórios. Imagem, dados do evento e link opcionais. Vagas limitadas exigem quantidade.'],
      ['Notificações', 'Nenhuma, e-mail, WhatsApp ou ambos. Exige público cadastrado e contato válido. Não há envio real; selecionar canal não comprova envio.'],
    ],
  },
  perfil: {
    title: 'Perfil e conta',
    sections: [
      ['Permissões aprovadas', 'O perfil identifica a função. As permissões individuais aprovadas definem as áreas e ações disponíveis.'],
      ['Conta e sessão', 'O administrador revisa privilégios e revoga o acesso com justificativa. A revogação ou revisão de permissões encerra as sessões da conta.'],
    ],
  },
  historico: {
    title: 'Histórico e notificações',
    sections: [
      ['Autoria restrita ao histórico', 'Criar, editar, publicar, encerrar ou retirar registra autoria e data/hora. Autoria não aparece ao aluno.'],
      ['Sem comprovante de envio', 'O histórico registra o canal escolhido por ação. Só uma integração real pode fornecer resultado ou comprovante.'],
    ],
  },
};

export function HelpDialog({ topic, onClose }) {
  const content = helpTopics[topic];
  if (!content) return null;
  return <Modal title={content.title} onClose={onClose}>
    <div className="help-dialog">
      {content.sections.map(([title, text]) => <section key={title}><h3>{title}</h3><p>{text}</p></section>)}
      <button type="button" className="button outline" onClick={onClose}>Entendi</button>
    </div>
  </Modal>;
}

/** Botão de informação que abre um dos tópicos de apoio. */
export function HelpButton({ topic, children, className = '' }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={`button outline help-button ${className}`} onClick={() => setOpen(true)}><CircleHelp size={15} />{children || helpTopics[topic]?.title}</button>
    {open && <HelpDialog topic={topic} onClose={() => setOpen(false)} />}
  </>;
}

export function HelpCenter({ onClose }) {
  const [topic, setTopic] = useState('');
  if (topic) return <HelpDialog topic={topic} onClose={() => setTopic('')} />;
  return <Modal title="Ajuda e suporte" subtitle="Informações no momento certo • orientações de uso da interface." onClose={onClose}>
    <div className="help-center">
      {['acesso', 'cadastro', 'acompanhamento', 'encaminhamentos', 'privacidade', 'documentos', 'publicacao', 'perfil', 'historico', 'relatorios', 'auditoria'].map((key) => <button type="button" key={key} className="help-center-card" onClick={() => setTopic(key)}>
        <span><CircleHelp size={18} /></span>
        <strong>{helpTopics[key].title}</strong>
        <small>{helpTopics[key].sections.map(([title]) => title).join(' • ')}</small>
      </button>)}
      <p className="help-center-note">Ambiente local com dados iniciais fictícios. Mensagens e sistemas institucionais ainda não estão integrados.</p>
    </div>
  </Modal>;
}

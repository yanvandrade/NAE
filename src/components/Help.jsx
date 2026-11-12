import { useState } from 'react';
import { CircleHelp } from 'lucide-react';
import Modal from './Modal.jsx';

/** Conteúdo dos pop-ups de apoio (frame 11.1 • Ajuda / Pop-ups, categorias e confirmações). */
export const helpTopics = {
  cadastro: {
    title: 'Cadastro e agendamento',
    sections: [
      ['Dados necessários', 'Nome, matrícula e curso obrigatórios. Demais campos opcionais. Confira cadastros existentes para evitar duplicidade.'],
      ['Identificação manual', 'Sem matrícula conhecida, use o registro manual restrito. Só o nome é obrigatório.'],
      ['Antes de agendar', 'Confira estudante, motivo, responsável autorizado, data e horário. Se houver conflito, escolha outro horário. Acompanhe em “Ver atendimento”.'],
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
      ['Atendimento NAE', 'Exemplo limitado a consultar e editar REG-001. Não inclui outros registros ou gestão de usuários.'],
      ['Conta e sessão', 'Perfil, suspensão e reativação exigem autorização própria. Conta não integrada; efeitos sobre sessões não implementados.'],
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
      {['cadastro', 'privacidade', 'documentos', 'publicacao', 'perfil', 'historico'].map((key) => <button type="button" key={key} className="help-center-card" onClick={() => setTopic(key)}>
        <span><CircleHelp size={18} /></span>
        <strong>{helpTopics[key].title}</strong>
        <small>{helpTopics[key].sections.map(([title]) => title).join(' • ')}</small>
      </button>)}
      <p className="help-center-note">Demonstração com dados fictícios. Não há suporte institucional, autenticação ou envio real de mensagens.</p>
    </div>
  </Modal>;
}

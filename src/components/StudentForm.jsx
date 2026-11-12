import { useId, useState } from 'react';
import { Check } from 'lucide-react';
import { hasStudentPeriod } from '../lib/students.js';
import { HelpButton } from './Help.jsx';

const periods = Array.from({ length: 10 }, (_, index) => `${index + 1}º período`);
const shifts = ['Manhã', 'Tarde', 'Noite', 'Integral'];
const knownCourses = ['Administração', 'Arquitetura e Urbanismo', 'Ciência da Computação', 'Ciências Contábeis', 'Direito', 'Educação Física', 'Enfermagem', 'Engenharia Civil', 'Fisioterapia', 'Nutrição', 'Odontologia', 'Pedagogia', 'Psicologia'];

export default function StudentForm({ student, courses = [], layout = 'modal', onSave, onCancel, busy }) {
  const courseListId = useId();
  const [form, setForm] = useState(() => ({
    name: student?.name || '',
    enrollment: student?.enrollment || '',
    course: student?.course || '',
    period: hasStudentPeriod(student?.period) ? student.period : '',
    shift: student?.shift || '',
    className: student?.className || '',
    email: student?.email || '',
    phone: student?.phone || '',
    responsible: student?.responsible || 'Equipe NAE',
  }));
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const periodOptions = form.period && !periods.includes(form.period) ? [form.period, ...periods] : periods;
  const submit = (event) => {
    event.preventDefault();
    onSave({ ...form, name: form.name.trim(), enrollment: form.enrollment.trim(), course: form.course.trim(), responsible: form.responsible.trim() || 'Equipe NAE' });
  };

  const actions = <div className="form-actions"><button type="button" className="button outline" onClick={onCancel}>Cancelar</button><button className="button primary" disabled={busy}><Check size={16} />{busy ? 'Salvando…' : student ? 'Salvar alterações' : 'Cadastrar estudante'}</button></div>;
  return <form className={layout === 'page' ? 'workspace-form-layout' : 'form-layout'} onSubmit={submit}>
    <div className={`form-section student-form ${layout === 'page' ? 'panel' : ''}`}>
      <h2 className="full">Dados cadastrais</h2>
      <label className="field full">Nome completo <span>*</span><input required maxLength="100" value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="Digite o nome completo" /></label>
      <label className="field">Matrícula <span>*</span><input required maxLength="30" inputMode="numeric" pattern="[0-9]+" title="Use somente números" value={form.enrollment} onChange={(event) => update('enrollment', event.target.value.replace(/\D/g, ''))} placeholder="Número da matrícula" /></label>
      <label className="field">Curso <span>*</span><input required maxLength="100" list={courseListId} value={form.course} onChange={(event) => update('course', event.target.value)} placeholder="Selecione o curso" /><datalist id={courseListId}>{[...new Set([...courses, ...knownCourses])].sort().map((course) => <option key={course} value={course} />)}</datalist></label>
      <label className="field">Período (opcional)<select value={form.period} onChange={(event) => update('period', event.target.value)}><option value="">Em branco • ainda sem período</option>{periodOptions.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="field">Turno (opcional)<select value={form.shift} onChange={(event) => update('shift', event.target.value)}><option value="">Selecione o turno</option>{shifts.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="field">Turma (opcional)<input maxLength="100" value={form.className} onChange={(event) => update('className', event.target.value)} placeholder="Digite a turma" /></label>
      <span className="form-spacer" aria-hidden="true" />
      <label className="field">E-mail institucional (opcional)<input type="email" maxLength="254" value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="estudante@instituicao.edu.br" /></label>
      <label className="field">Telefone (opcional)<input type="tel" maxLength="40" value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="(79) 00000-0000" /></label>
      <label className="field full">Responsável pelo acompanhamento (opcional)<input maxLength="120" value={form.responsible} onChange={(event) => update('responsible', event.target.value)} placeholder="Equipe NAE" /></label>
      <p className="form-disclaimer full">* Nome, matrícula e curso obrigatórios. Demais campos opcionais.</p>
      {layout === 'page' && actions}
    </div>
    <div className={`form-side ${layout === 'page' ? 'panel' : ''}`}><div className={layout === 'page' ? 'review-copy' : 'info-box'}><h3>Revisão dos dados cadastrais</h3><p><strong>Confira matrícula, curso e contato. Sem cadastro real; não insira dados reais.</strong></p><p>Sem período definido? Deixe em branco e informe depois, editando a ficha.</p><HelpButton topic="cadastro">Cadastro e revisão dos dados</HelpButton></div></div>
    {layout !== 'page' && actions}
  </form>;
}

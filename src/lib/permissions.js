export const permissionGroups = [
  ['Estudantes', [['students:read', 'Consultar estudantes'], ['students:write', 'Cadastrar e editar estudantes']]],
  ['Agenda', [['appointments:read', 'Consultar agendamentos'], ['appointments:write', 'Agendar e registrar acompanhamento']]],
  ['Encaminhamentos', [['referrals:read', 'Consultar encaminhamentos'], ['referrals:write', 'Registrar e editar solicitações do NAE']]],
  ['Registros restritos', [['records:read', 'Consultar registros restritos'], ['records:write', 'Criar e editar registros restritos'], ['records:attachments', 'Anexar e baixar documentos']]],
  ['Informativos e relatórios', [['informatives:read', 'Consultar informativos'], ['informatives:write', 'Gerenciar publicações'], ['reports:read', 'Consultar relatórios']]],
  ['Gestão de acesso', [['users:manage', 'Gerenciar contas e privilégios'], ['audit:read', 'Consultar Auditoria']]],
];
export const profileOptions = ['Equipe NAE', 'Coordenador', 'Professor', 'Aluno', 'Administrador', 'Aprovador', 'Auditor'];
export const allowedProfilePermissions = (profile) => {
  if (profile === 'Aluno') return ['students:read', 'informatives:read'];
  if (profile === 'Professor' || profile === 'Coordenador') return ['referrals:read', 'informatives:read'];
  return permissionGroups.flatMap(([, options]) => options.map(([permission]) => permission));
};
export const hasPermission = (user, permission) => user?.permissions?.includes(permission) || false;
export const pagePermissions = {
  overview: ['students:read', 'appointments:read', 'referrals:read'],
  agenda: ['appointments:read', 'students:read'],
  students: ['students:read'],
  referrals: ['referrals:read'],
  informatives: ['informatives:read'],
  reports: ['reports:read', 'students:read', 'appointments:read', 'referrals:read'],
  admin: ['users:manage'], audit: ['audit:read'],
};
export const canAccessPage = (user, page) => (pagePermissions[page] || []).every((permission) => hasPermission(user, permission));

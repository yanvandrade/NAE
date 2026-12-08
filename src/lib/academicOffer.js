// Oferta presencial documentada para Aracaju em 2026.2, Anexo I, página 5.
// Catálogo conservador; não equivale à oferta completa de 2027.1.
export const academicOfferSource = 'https://lps-static.sereducacional.com/bo-assets/uploads/REGULAMENTO_REGULAR_VESTIBULAR_E_ENEM_PRESENCIAL_2026_2_UNINASSAU_de_01_07_a_31_07_8a60ad1122.pdf';
export const academicOffer = Object.freeze({
  'Administração': ['Noite'],
  'Biomedicina': ['Noite'],
  'Ciência da Computação': ['Noite'],
  'Análise e Desenvolvimento de Sistemas': ['Noite'],
  'Estética e Cosméticos': ['Noite'],
  'Direito': ['Manhã', 'Noite'],
  'Educação Física': ['Manhã', 'Noite'],
  'Enfermagem': ['Manhã', 'Noite'],
  'Farmácia': ['Manhã', 'Noite'],
  'Fisioterapia': ['Manhã', 'Noite'],
  'Fonoaudiologia': ['Manhã', 'Noite'],
  'Medicina Veterinária': ['Noite'],
  'Odontologia': ['Manhã', 'Noite'],
  'Psicologia': ['Manhã', 'Noite'],
  'Terapia Ocupacional': ['Manhã', 'Noite'],
});
export const academicCourses = Object.keys(academicOffer).sort((a, b) => a.localeCompare(b, 'pt-BR'));
export const academicShifts = ['Manhã', 'Noite'];
export const getCourseShifts = (course) => Object.hasOwn(academicOffer, course) ? [...academicOffer[course]] : [];
export const validateAcademicSelection = (course, shift = '') => Object.hasOwn(academicOffer, course) && (!shift || academicOffer[course].includes(shift));

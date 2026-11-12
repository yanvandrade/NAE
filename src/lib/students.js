const missingPeriodLabels = new Set(['', 'nao informado', 'nao informada', 'a informar', 'nao definido', 'sem periodo', 'sem periodo definido', 'ainda sem periodo definido', '-', '—']);

export function hasStudentPeriod(value) {
  if (typeof value !== 'string' || value.trim().length > 100) return false;
  const normalized = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('pt-BR');
  return !missingPeriodLabels.has(normalized);
}

export const displayStudentPeriod = (value) => hasStudentPeriod(value) ? value.trim() : 'Ainda sem período definido';

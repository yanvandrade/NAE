export async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options, credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const data = await response.json().catch(() => { throw new Error('O servidor não respondeu corretamente. Tente novamente.'); });
  if (!response.ok) {
    if (response.status === 401 && !url.includes('/auth/login')) window.dispatchEvent(new Event('nae-session-expired'));
    throw new Error(data.error || 'Não foi possível concluir a solicitação.');
  }
  return data;
}

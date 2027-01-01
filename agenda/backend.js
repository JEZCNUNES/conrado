// Escolhe a fonte de dados da agenda.
// • Produção: API na Cloudflare (backend-cloudflare.js).
// • Demonstração local: só em localhost/127.0.0.1, ativada com ?demo=1
//   (desativa com ?demo=0). Usa dados fictícios guardados no navegador.

const DEMO_FLAG = 'conrado-agenda-demo';

function isLocalHost() {
  return ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
}

export function isDemoMode() {
  if (!isLocalHost()) return false;
  const param = new URLSearchParams(location.search).get('demo');
  try {
    if (param === '1') localStorage.setItem(DEMO_FLAG, '1');
    if (param === '0') localStorage.removeItem(DEMO_FLAG);
    return localStorage.getItem(DEMO_FLAG) === '1';
  } catch {
    return param === '1';
  }
}

let backendPromise;
export function getBackend() {
  if (!backendPromise) {
    backendPromise = (async () => {
      if (isDemoMode()) {
        try {
          const mod = await import('./demo/backend-demo.js?v=20270101');
          return mod.createDemoBackend();
        } catch (err) {
          console.warn('Modo demonstração indisponível; usando a API.', err);
        }
      }
      const mod = await import('./backend-cloudflare.js?v=20270101');
      return mod.createCloudflareBackend();
    })();
  }
  return backendPromise;
}

export class AgendaError extends Error {
  constructor(message, { code = 'unknown', cause } = {}) {
    super(message);
    this.code = code;
    this.cause = cause;
  }
}

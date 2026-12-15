/*
 * Configuração pública do projeto Firebase (objeto firebaseConfig do console). Não é senha: o acesso aos dados é
 * protegido pelo login Google e pelas regras do Firestore. Preenchida aqui, vale para todos os computadores; em
 * branco (null), a plataforma pede para colar a configuração na primeira abertura, só naquele computador.
 *
 * Exemplo, depois de criar o projeto no console do Firebase:
 *   firebaseConfig: {
 *     apiKey: 'AIza...',
 *     authDomain: 'pasep-corumba.firebaseapp.com',
 *     projectId: 'pasep-corumba',
 *     storageBucket: 'pasep-corumba.firebasestorage.app',
 *     messagingSenderId: '123456789012',
 *     appId: '1:123456789012:web:abc123'
 *   },
 *
 * ente: nome do ente no Firestore (pasep/{ente}/exercicios/{ano}). Mantenha o mesmo em todos os computadores.
 *
 * conferencia: endereço público da página de conferência (verificar.html), que vai no QR code dos relatórios e das CIs.
 */
window.PASEP_NUVEM = {
  firebaseConfig: {
    apiKey: 'AIzaSyAFNO9w0uSR0kORkGVxI6a0Ud9mzUgRgEc',
    authDomain: 'pasep-corumba.firebaseapp.com',
    projectId: 'pasep-corumba',
    storageBucket: 'pasep-corumba.firebasestorage.app',
    messagingSenderId: '254456805664',
    appId: '1:254456805664:web:8e5aea42bf922b1234bf45'
  },
  ente: 'corumba',
  conferencia: 'https://camposfabiano1981-hue.github.io/plataforma-pasep/verificar.html'
};

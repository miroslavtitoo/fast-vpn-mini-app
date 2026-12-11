export const froxy = globalThis.document?.documentElement?.dataset.brand === 'froxy';
export const brandName = froxy ? 'FROXY' : 'FAST';
export const brandLogo = froxy ? './assets/froxy/brand.svg' : './assets/fast.svg';

export function froxyArt(scene) {
  const art = document.createElement('froxy-art');
  art.className = 'art art-' + scene;
  art.dataset.scene = scene;
  art.setAttribute('aria-hidden', 'true');
  return art;
}

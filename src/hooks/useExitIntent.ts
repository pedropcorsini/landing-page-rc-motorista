import { useCallback, useEffect, useState } from 'react';
import { isWhatsappHref } from '../data/site';

// Ajustes do pop-up de saída. Mexa aqui para deixá-lo mais ou menos insistente.
export const EXIT_POPUP_STORAGE_KEY = 'rc-exit-popup';
/** Computador: o gatilho só fica armado depois deste tempo na página. */
export const DESKTOP_ARM_DELAY = 5_000;
/** Celular: mostra depois deste tempo se ninguém falou com a RC. */
export const MOBILE_IDLE_DELAY = 45_000;
/** Celular: alturas de tela que a pessoa precisa ter rolado antes de a subida contar. */
export const MOBILE_MIN_DEPTH = 1.5;
/** Celular: subida rápida de pelo menos esta distância (px)... */
export const MOBILE_SCROLL_UP_DISTANCE = 250;
/** ...feita dentro deste intervalo (ms). */
export const MOBILE_SCROLL_UP_WINDOW = 300;
/** Rolagem ignorada (ms) depois de um clique em link interno, como "Início" no menu. */
export const ANCHOR_SCROLL_GRACE = 1_500;

function alreadyShown() {
  try {
    return window.sessionStorage.getItem(EXIT_POPUP_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function markShown() {
  try {
    window.sessionStorage.setItem(EXIT_POPUP_STORAGE_KEY, '1');
  } catch {
    // Sem armazenamento (aba anônima, cookies desativados) vale só para esta página aberta.
  }
}

function isTouchDevice() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
}

/**
 * Decide quando mostrar o pop-up de saída: uma vez por visita e nunca para quem já clicou no WhatsApp.
 * No computador, quando o mouse sai pela borda de cima da janela; no celular, numa subida rápida
 * depois de rolar a página ou após um tempo sem contato.
 */
export function useExitIntent() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (alreadyShown()) return;

    const controller = new AbortController();
    const { signal } = controller;
    const timers: number[] = [];
    let lastAnchorClick = -Infinity;

    const disarm = () => {
      controller.abort();
      timers.forEach((timer) => window.clearTimeout(timer));
    };

    const trigger = () => {
      if (signal.aborted) return;
      disarm();
      markShown();
      setOpen(true);
    };

    document.addEventListener(
      'click',
      (event) => {
        if (!(event.target instanceof Element)) return;
        const link = event.target.closest<HTMLAnchorElement>('a[href]');
        if (!link) return;

        // Quem clicou no WhatsApp já está falando com a RC.
        if (isWhatsappHref(link.href)) disarm();
        else if (link.getAttribute('href')?.startsWith('#')) lastAnchorClick = Date.now();
      },
      { signal },
    );

    if (!isTouchDevice()) {
      timers.push(
        window.setTimeout(() => {
          document.addEventListener(
            'mouseout',
            (event) => {
              if (event.relatedTarget === null && event.clientY <= 0) trigger();
            },
            { signal },
          );
        }, DESKTOP_ARM_DELAY),
      );
      return disarm;
    }

    // Ponto mais baixo da página na subida atual, usado para medir a velocidade.
    let peak = { y: window.scrollY, time: Date.now() };
    let reachedDepth = false;

    window.addEventListener(
      'scroll',
      () => {
        const y = window.scrollY;
        const now = Date.now();
        if (y >= window.innerHeight * MOBILE_MIN_DEPTH) reachedDepth = true;

        const followingAnchor = now - lastAnchorClick < ANCHOR_SCROLL_GRACE;
        if (followingAnchor || y >= peak.y || now - peak.time > MOBILE_SCROLL_UP_WINDOW) {
          peak = { y, time: now };
          return;
        }

        if (reachedDepth && peak.y - y >= MOBILE_SCROLL_UP_DISTANCE) trigger();
      },
      { passive: true, signal },
    );

    timers.push(
      window.setTimeout(() => {
        if (document.visibilityState === 'visible') {
          trigger();
          return;
        }
        // Aba em segundo plano: espera a pessoa voltar para ela.
        document.addEventListener(
          'visibilitychange',
          () => {
            if (document.visibilityState === 'visible') trigger();
          },
          { signal },
        );
      }, MOBILE_IDLE_DELAY),
    );

    return disarm;
  }, []);

  const close = useCallback(() => setOpen(false), []);

  return { open, close };
}

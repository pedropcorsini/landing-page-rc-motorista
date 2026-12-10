import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ExitIntentPopup } from './ExitIntentPopup';
import {
  DESKTOP_ARM_DELAY,
  EXIT_POPUP_STORAGE_KEY,
  MOBILE_IDLE_DELAY,
} from '../hooks/useExitIntent';
import { LanguageProvider } from '../i18n/LanguageProvider';

const TITLE = 'Peça seu orçamento em 1 minuto';

function mockPointer(kind: 'fine' | 'coarse') {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes(kind),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

function renderPopup(extra?: ReactNode) {
  return render(
    <LanguageProvider>
      {extra}
      <ExitIntentPopup />
    </LanguageProvider>,
  );
}

function wait(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function leaveThroughTop() {
  fireEvent.mouseOut(document, { clientY: 0, relatedTarget: null });
}

function scrollTo(y: number) {
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true, writable: true });
  fireEvent.scroll(window);
}

/** Rola fundo, para um pouco e sobe 300 px em 100 ms. */
function fastScrollUp() {
  scrollTo(2000);
  wait(1000);
  scrollTo(1950);
  wait(50);
  scrollTo(1800);
  wait(50);
  scrollTo(1650);
}

function popupTitle() {
  return screen.queryByRole('heading', { name: TITLE });
}

function dialog() {
  return document.querySelector<HTMLDialogElement>('dialog.exit-popup')!;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true, writable: true });
  delete (document as { visibilityState?: unknown }).visibilityState;
});

describe('Pop-up de saída no computador', () => {
  beforeEach(() => mockPointer('fine'));

  it('abre quando o mouse sai pela borda de cima, depois do tempo mínimo', () => {
    renderPopup();

    wait(DESKTOP_ARM_DELAY - 100);
    leaveThroughTop();
    expect(popupTitle()).not.toBeInTheDocument();

    wait(100);
    fireEvent.mouseOut(document, { clientY: 300, relatedTarget: null });
    expect(popupTitle()).not.toBeInTheDocument();

    leaveThroughTop();
    expect(popupTitle()).toBeInTheDocument();
    expect(dialog().open).toBe(true);
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(window.sessionStorage.getItem(EXIT_POPUP_STORAGE_KEY)).toBe('1');
  });

  it('não abre de novo na mesma visita', () => {
    window.sessionStorage.setItem(EXIT_POPUP_STORAGE_KEY, '1');
    renderPopup();

    wait(DESKTOP_ARM_DELAY);
    leaveThroughTop();
    expect(popupTitle()).not.toBeInTheDocument();
  });

  it('não abre para quem já clicou no WhatsApp', () => {
    renderPopup(
      <a href="https://wa.me/5511952946402" onClick={(event) => event.preventDefault()}>
        WhatsApp
      </a>,
    );

    fireEvent.click(screen.getByRole('link', { name: 'WhatsApp' }));
    wait(DESKTOP_ARM_DELAY);
    leaveThroughTop();
    expect(popupTitle()).not.toBeInTheDocument();
  });

  it('leva ao WhatsApp com a mensagem de orçamento', () => {
    renderPopup();
    wait(DESKTOP_ARM_DELAY);
    leaveThroughTop();

    const link = screen.getByRole('link', { name: /pedir orçamento no whatsapp/i });
    const message = decodeURIComponent(link.getAttribute('href')!.split('?text=')[1]);
    expect(message).toBe('Olá, vim pelo site e gostaria de um orçamento com a Transporte Executivo RC.');
    expect(link).toHaveAttribute('target', '_blank');

    fireEvent.click(link);
    expect(dialog().open).toBe(false);
    expect(popupTitle()).not.toBeInTheDocument();
  });

  it('traduz o texto e a mensagem para o inglês', () => {
    window.history.replaceState(null, '', '/?lang=en');
    renderPopup();
    wait(DESKTOP_ARM_DELAY);
    leaveThroughTop();

    expect(screen.getByRole('heading', { name: 'Get a quote in 1 minute' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /request a quote on whatsapp/i });
    expect(decodeURIComponent(link.getAttribute('href')!.split('?text=')[1])).toBe(
      'Hello, I came from the website and would like a quote from Transporte Executivo RC.',
    );
  });

  it.each([
    ['o X', () => fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))],
    ['o "Agora não"', () => fireEvent.click(screen.getByRole('button', { name: 'Agora não' }))],
    ['o clique no fundo', () => fireEvent.click(dialog())],
    ['o Esc (close nativo)', () => act(() => dialog().close())],
  ])('fecha com %s e não volta a aparecer', (_, closePopup) => {
    renderPopup();
    wait(DESKTOP_ARM_DELAY);
    leaveThroughTop();
    expect(popupTitle()).toBeInTheDocument();

    closePopup();
    expect(popupTitle()).not.toBeInTheDocument();
    expect(dialog().open).toBe(false);
    expect(document.documentElement.style.overflow).toBe('');

    leaveThroughTop();
    expect(popupTitle()).not.toBeInTheDocument();
  });
});

describe('Pop-up de saída no celular', () => {
  beforeEach(() => mockPointer('coarse'));

  it('abre depois de 45 segundos sem contato', () => {
    renderPopup();

    wait(MOBILE_IDLE_DELAY - 100);
    expect(popupTitle()).not.toBeInTheDocument();

    wait(100);
    expect(popupTitle()).toBeInTheDocument();
  });

  it('espera a aba voltar a ficar visível', () => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    renderPopup();

    wait(MOBILE_IDLE_DELAY);
    expect(popupTitle()).not.toBeInTheDocument();

    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    fireEvent(document, new Event('visibilitychange'));
    expect(popupTitle()).toBeInTheDocument();
  });

  it('abre numa subida rápida depois de rolar a página', () => {
    renderPopup();

    fastScrollUp();
    expect(popupTitle()).toBeInTheDocument();
  });

  it('ignora a subida lenta e a subida antes de rolar fundo', () => {
    renderPopup();

    scrollTo(900);
    wait(1000);
    scrollTo(850);
    wait(50);
    scrollTo(500);
    expect(popupTitle()).not.toBeInTheDocument();

    scrollTo(2000);
    for (const y of [1900, 1800, 1700, 1600]) {
      wait(400);
      scrollTo(y);
    }
    expect(popupTitle()).not.toBeInTheDocument();
  });

  it('ignora a subida logo depois de clicar num link interno', () => {
    renderPopup(
      <a href="#top" onClick={(event) => event.preventDefault()}>
        Início
      </a>,
    );

    scrollTo(2000);
    wait(1000);
    fireEvent.click(screen.getByRole('link', { name: 'Início' }));
    scrollTo(1950);
    wait(50);
    scrollTo(1800);
    wait(50);
    scrollTo(1650);
    expect(popupTitle()).not.toBeInTheDocument();
  });

  it('não abre para quem já clicou no WhatsApp', () => {
    renderPopup(
      <a href="https://wa.me/5511952946402" onClick={(event) => event.preventDefault()}>
        WhatsApp
      </a>,
    );

    fireEvent.click(screen.getByRole('link', { name: 'WhatsApp' }));
    fastScrollUp();
    wait(MOBILE_IDLE_DELAY);
    expect(popupTitle()).not.toBeInTheDocument();
  });
});

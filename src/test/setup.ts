import '@testing-library/jest-dom/vitest';

// O jsdom não implementa o <dialog>: simula open, showModal() e close() com o evento "close".
const dialogPrototype = HTMLDialogElement.prototype;

if (!Object.getOwnPropertyDescriptor(dialogPrototype, 'open')) {
  Object.defineProperty(dialogPrototype, 'open', {
    configurable: true,
    get(this: HTMLDialogElement) {
      return this.hasAttribute('open');
    },
    set(this: HTMLDialogElement, value: boolean) {
      this.toggleAttribute('open', Boolean(value));
    },
  });
}

if (typeof dialogPrototype.showModal !== 'function') {
  dialogPrototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
}

if (typeof dialogPrototype.close !== 'function') {
  dialogPrototype.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}

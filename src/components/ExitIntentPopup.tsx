import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { WhatsAppIcon } from './BrandIcons';
import { buildWhatsappHref } from '../data/site';
import { useExitIntent } from '../hooks/useExitIntent';
import { useLanguage } from '../i18n/LanguageProvider';

/** Pop-up de saída: oferece um orçamento rápido no WhatsApp para quem ia embora sem falar com a RC. */
export function ExitIntentPopup() {
  const { t } = useLanguage();
  const { open, close } = useExitIntent();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;

    // O <dialog> modal prende o foco, fecha no Esc e deixa o resto da página inerte.
    if (!dialog.open) dialog.showModal();

    // Trava a rolagem no <html>: o overflow-x: clip dele impede que um overflow no <body>
    // chegue à janela. O scrollbar-gutter evita que a página pule quando a barra some.
    const root = document.documentElement;
    const previous = { overflow: root.style.overflow, scrollbarGutter: root.style.scrollbarGutter };
    root.style.overflow = 'hidden';
    root.style.scrollbarGutter = 'stable';

    return () => {
      root.style.overflow = previous.overflow;
      root.style.scrollbarGutter = previous.scrollbarGutter;
      if (dialog.open) dialog.close();
    };
  }, [open]);

  // Todo fechamento passa pelo close() nativo; o evento "close" atualiza o estado depois.
  // Assim o link do WhatsApp continua na página até o navegador abrir a conversa.
  const dismiss = () => dialogRef.current?.close();
  const { exitPopup } = t;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={close}
      onClick={(event) => {
        // O clique no fundo escuro tem o próprio <dialog> como alvo.
        if (event.target === event.currentTarget) dismiss();
      }}
      className="exit-popup"
    >
      {open && (
        <div className="exit-popup-card relative overflow-hidden border border-rule bg-paper-2 px-6 pt-9 shadow-lift sm:px-9 sm:pb-8 sm:pt-11">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-accent" />
          <button
            type="button"
            onClick={dismiss}
            aria-label={exitPopup.closeAria}
            className="absolute right-2 top-3 grid h-11 w-11 place-items-center rounded-md text-muted transition-colors hover:bg-paper-3 hover:text-ink sm:right-3"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>

          <p className="pr-10 text-[0.9375rem] font-semibold text-accent">{exitPopup.eyebrow}</p>
          <h2
            id={titleId}
            className="mt-3 pr-6 font-display text-[length:var(--text-2xl)] font-semibold leading-[1.1] tracking-[-0.015em] text-ink"
          >
            {exitPopup.title}
          </h2>
          <p id={descriptionId} className="mt-4 text-[1rem] leading-relaxed text-muted">
            {exitPopup.description}
          </p>
          <p className="mt-5 flex items-center gap-2 text-[0.875rem] font-semibold text-ink-2">
            <span aria-hidden="true" className="relative flex h-2 w-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-whatsapp opacity-75 motion-reduce:animate-none" />
              <span className="relative h-2 w-2 rounded-full bg-whatsapp" />
            </span>
            {t.ui.floatOnline}
          </p>

          <div className="mt-7 flex flex-col gap-1">
            <a
              href={buildWhatsappHref(t.whatsapp.quote)}
              target="_blank"
              rel="noreferrer"
              onClick={dismiss}
              className="btn-cta min-h-[52px] w-full gap-2.5 whitespace-normal px-6 text-center text-[1rem]"
            >
              <WhatsAppIcon className="h-5 w-5 flex-none" />
              {exitPopup.cta}
            </a>
            <button
              type="button"
              onClick={dismiss}
              className="min-h-[44px] rounded-full text-[0.9375rem] font-semibold text-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
            >
              {exitPopup.dismiss}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

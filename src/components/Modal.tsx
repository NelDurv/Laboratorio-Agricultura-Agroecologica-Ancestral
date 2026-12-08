import React, { useEffect, useRef } from 'react';

interface ModalProps {
  /** Id del elemento que titula el diálogo. */
  labelledBy: string;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}

/**
 * Diálogo modal basado en `<dialog>` nativo: aporta focus trap, cierre con
 * Escape y bloqueo del resto de la página sin reimplementar la lógica.
 * Se monta solo cuando está abierto.
 */
export function Modal({ labelledBy, onClose, children, className = '' }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (typeof dialog.showModal === 'function' && !dialog.open) {
      dialog.showModal();
    } else if (!dialog.open) {
      dialog.setAttribute('open', '');
    }

    const handleClose = () => onCloseRef.current();
    dialog.addEventListener('close', handleClose);

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (dialog.open) {
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby={labelledBy}
      className={`m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-transparent p-0 backdrop:bg-black/40 ${className}`}
    >
      {children}
    </dialog>
  );
}

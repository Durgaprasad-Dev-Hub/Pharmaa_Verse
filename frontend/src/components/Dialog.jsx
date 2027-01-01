import { useEffect, useRef } from 'react';
import Icon from './Icon';

export default function Dialog({ title, drawer, workspace, onClose, children }) {
  const ref = useRef(null);
  useEffect(function () {
    const dialog = ref.current;
    const focused = document.activeElement;
    dialog.showModal();
    document.body.classList.add('dialog-open');
    return function () {
      dialog.close();
      document.body.classList.remove('dialog-open');
      if (focused instanceof HTMLElement && focused.isConnected) focused.focus({ preventScroll: true });
    };
  }, []);

  const className = workspace ? 'dialog workspace-dialog' : drawer ? 'dialog drawer' : 'dialog';
  return <dialog ref={ref} className={className} aria-labelledby="dialog-title"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="dialog-inner">
      <div className="dialog-head">
        <h2 id="dialog-title">{title}</h2>
        <button className="icon-button" type="button" onClick={onClose} aria-label="Close dialog"><Icon name="close" /></button>
      </div>
      <div className="dialog-body">{children}</div>
    </div>
  </dialog>;
}

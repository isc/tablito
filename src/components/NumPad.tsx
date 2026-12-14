import { useState, useCallback, useEffect, useRef } from 'react';
import { useNumPadStrings } from '../i18n/session';

/**
 * La plus longue réponse attendue : 81 (9 × 9). La validation passe toujours
 * par « OK », même à 2 chiffres (specs §3.3) : une faute de frappe s'efface,
 * et le geste est le même en multiplication qu'en division.
 */
const DEFAULT_MAX_DIGITS = 2;

interface NumPadProps {
  onSubmit: (value: number) => void;
  disabled?: boolean;
  /** 3 au niveau 4, dont les produits vont jusqu'à 810 (specs §12bis.5). */
  maxDigits?: number;
}

export default function NumPad({
  onSubmit,
  disabled = false,
  maxDigits = DEFAULT_MAX_DIGITS,
}: NumPadProps) {
  const t = useNumPadStrings();
  // `input` est miroré dans `inputRef` pour éviter les closures stales :
  // sous Preact, deux pressions clavier rapides peuvent voir la même closure
  // capturée si on dépend de `input` dans les useCallback.
  const [input, setInput] = useState('');
  const inputRef = useRef('');
  const setInputBoth = useCallback((next: string) => {
    inputRef.current = next;
    setInput(next);
  }, []);

  // Reset l'input quand on re-active le pad (= nouvelle question). On le fait
  // en render-time synchrone (pattern React 18 pour state dérivé de props) :
  // un useEffect serait async-microtask sous Preact et laisserait passer des
  // touches voyant encore l'ancienne valeur d'`inputRef`.
  const [prevDisabled, setPrevDisabled] = useState(disabled);
  if (prevDisabled !== disabled) {
    setPrevDisabled(disabled);
    if (!disabled) {
      // Garde de transition (prev !== next) → ne peut pas créer de boucle.
      // eslint-disable-next-line react-hooks/refs
      inputRef.current = '';
      setInput('');
    }
  }

  const handleDigit = useCallback(
    (digit: number) => {
      if (disabled || inputRef.current.length >= maxDigits) return;
      setInputBoth(inputRef.current + digit.toString());
    },
    [disabled, maxDigits, setInputBoth],
  );

  const handleBackspace = useCallback(() => {
    if (disabled) return;
    setInputBoth(inputRef.current.slice(0, -1));
  }, [disabled, setInputBoth]);

  const handleOk = useCallback(() => {
    if (disabled || inputRef.current.length === 0) return;
    onSubmit(parseInt(inputRef.current, 10));
  }, [disabled, onSubmit]);

  // Listener clavier : attaché UNE fois au montage, dispatch via ref pour
  // éviter de dé-/réattacher à chaque render. Sans ça, sous Preact, des
  // pressions peuvent tomber dans la fenêtre où l'ancien listener a été
  // retiré et le nouveau pas encore attaché.
  // L'écriture du ref est synchrone (en render-time) : repousser dans un
  // useEffect serait microtask-async sous Preact et laisserait passer des
  // touches dispatchées vers des callbacks stales (ex: `disabled=true` après
  // une réponse, alors qu'on vient de passer à false).
  const callbacksRef = useRef({ handleDigit, handleBackspace, handleOk });
  // eslint-disable-next-line react-hooks/refs
  callbacksRef.current = { handleDigit, handleBackspace, handleOk };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const cb = callbacksRef.current;
      if (e.key >= '0' && e.key <= '9') {
        cb.handleDigit(parseInt(e.key, 10));
      } else if (e.key === 'Backspace') {
        cb.handleBackspace();
      } else if (e.key === 'Enter') {
        cb.handleOk();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="pad-container numpad-container">
      <div className="numpad-display" aria-live="polite">
        {input || ''}
        {!disabled && <span className="caret" />}
      </div>
      <div className="numpad-grid">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
          <button
            key={d}
            className="pad-btn numpad-btn"
            onClick={() => handleDigit(d)}
            disabled={disabled}
            aria-label={d.toString()}
          >
            {d}
          </button>
        ))}
        <button
          className="pad-btn numpad-btn pad-btn-backspace numpad-btn-backspace"
          onClick={handleBackspace}
          disabled={disabled || input.length === 0}
          aria-label={t.backspace}
        >
          ⌫
        </button>
        <button
          className="pad-btn numpad-btn"
          onClick={() => handleDigit(0)}
          disabled={disabled}
          aria-label="0"
        >
          0
        </button>
        <button
          className="pad-btn numpad-btn pad-btn-ok numpad-btn-ok"
          onClick={handleOk}
          disabled={disabled || input.length === 0}
          aria-label={t.submit}
        >
          OK
        </button>
      </div>
    </div>
  );
}

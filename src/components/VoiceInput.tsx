import { useCallback, useEffect, useRef, useState } from 'react';
import NumPad from './NumPad';
import { parseSpokenAnswer, speechRecognitionLang } from '../lib/parseSpokenNumber';
import { parseSpokenQuotientAndRemainder } from '../lib/parseSpokenRemainder';
import type { Lang } from '../i18n/lang';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useLatestRef } from '../hooks/useLatestRef';
import { isAndroid } from '../lib/install';
import { voiceLog } from '../lib/voiceDebug';
import { useInputMode } from '../hooks/useInputMode';
import { useLang } from '../i18n/lang';
import { useVoiceStrings } from '../i18n/voice';

interface VoiceInputProps {
  onSubmit: (value: number) => void;
  disabled?: boolean;
  // If the TTS is speaking the question, pause listening until it's done.
  isSpeaking?: boolean;
  // Token that changes between questions so we can restart listening.
  questionToken?: string | number;
  // Expected answer — if provided, we validate instantly when the transcript
  // matches it (fast path for correct answers, immune to TTS echo since the
  // echo would say the operands, not the product).
  expectedValue?: number;
  // Lecture d'un nombre seul (défaut : parseSpokenAnswer). Le reste du niveau 3
  // accepte aussi « rien », « ça tombe juste ».
  parseNumber?: Parse<number>;
  // Clavier de repli : 3 chiffres au niveau 4 (cf. NumPad).
  maxDigits?: number;
  // Niveau 3, étape du quotient (specs §12.5) : l'enfant peut donner le reste
  // dans la même phrase (« six, reste trois »), qui part alors par
  // `pair.onSubmit`. Le quotient juste dit seul n'est plus validé à la volée :
  // il couperait la phrase avant le reste — et sur Android, la relance
  // « Et il reste combien ? » fermerait le micro dessus.
  pair?: { expectedRemainder: number; onSubmit: (quotient: number, remainder: number) => void };
}

export const MAX_PARSE_FAILS_BEFORE_KEYPAD = 3;
// After the TTS ends, Chrome's recognition may still emit a final carrying
// speaker→mic echo. Drop non-matching finals within this window so the echo
// doesn't count as a wrong answer or push the user to the keypad fallback.
export const POST_TTS_GRACE_MS = 2000;
// With the mic running continuously across questions, the trailing final of
// utterance N (or a late interim) can arrive after the question has advanced
// and get re-submitted as the answer to question N+1. We don't blanket-drop
// in this window (would block a fast user chaining answers) — we only drop
// events that echo the value we just submitted, which is the actual signature
// of a same-utterance trailing event.
const POST_SUBMIT_DEAF_MS = 800;
// Safety net for the expectTrailingFinal flag: if for some reason the final
// never arrives (recognizer error, abort), don't keep dropping events forever.
export const TRAILING_FINAL_TIMEOUT_MS = 5000;
// Sur Android, la Web Speech API est adossée au SpeechRecognizer natif :
// sessions mono-énoncé (bip système à chaque démarrage) et pas d'annulation
// d'écho. Micro ouvert pendant la voix de synthèse, le recognizer capture la
// question elle-même, termine sa session dessus, et la réponse de l'enfant
// tombe dans le trou mort entre deux sessions — l'app « bipe et attend ».
// On coupe donc le micro pendant la TTS et on le rouvre dès qu'elle finit :
// le bip de démarrage devient un signal « à toi de parler ». Sur iOS (reco
// on-device + annulation d'écho, ding à chaque toggle), on garde au contraire
// le micro ouvert toute la séance et on filtre l'écho par fenêtre de grâce.

type Parse<T> = (input: string, lang: Lang) => T | null;

function pickBest<T>(primary: string, alternatives: string[], lang: Lang, parse: Parse<T>): T | null {
  for (const c of [primary, ...alternatives]) {
    const n = parse(c, lang);
    if (n !== null) return n;
  }
  return null;
}

export default function VoiceInput({
  onSubmit,
  disabled = false,
  isSpeaking = false,
  questionToken,
  expectedValue,
  parseNumber = parseSpokenAnswer,
  maxDigits,
  pair,
}: VoiceInputProps) {
  const [showKeypad, setShowKeypad] = useState(false);
  const [, setParseFails] = useState(0);
  const pauseMicDuringTTS = isAndroid();
  // Même plateforme, autre motif : le recognizer Android rate souvent un mot
  // isolé (« quatre ») mais capte très bien les phrases — on coache la
  // formulation. Flag distinct de la politique micro pour que chacun porte
  // sa propre raison si l'un des deux évolue.
  const coachSentenceAnswer = isAndroid();
  const { setInputMode } = useInputMode();
  const { lang } = useLang();
  const t = useVoiceStrings();
  // Lus dans les callbacks de reconnaissance sans les recréer à chaque render.
  const langRef = useLatestRef(lang);
  const disabledRef = useLatestRef(disabled);
  const expectedRef = useLatestRef(expectedValue);
  const pairRef = useLatestRef(pair);
  const parseNumberRef = useLatestRef(parseNumber);
  const [prevQuestionToken, setPrevQuestionToken] = useState(questionToken);
  const lastSpeakEndRef = useRef<number>(0);
  const lastSubmitAtRef = useRef<number>(0);
  const lastSubmittedValueRef = useRef<number | null>(null);
  // Set to true when a fast-path interim submit fires. With continuous=false,
  // the recognizer will deliver exactly one final for that utterance — we
  // drop it. The timeout is a safety net in case the final never arrives.
  const expectTrailingFinalRef = useRef(false);
  const trailingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    voiceLog('tts', isSpeaking ? 'speaking' : 'ended');
    if (!isSpeaking) {
      lastSpeakEndRef.current = Date.now();
    }
  }, [isSpeaking]);

  if (questionToken !== prevQuestionToken) {
    setPrevQuestionToken(questionToken);
    setParseFails(0);
  }

  const isEchoOfLastSubmit = useCallback((value: number | null) => {
    if (value === null || value !== lastSubmittedValueRef.current) return false;
    return Date.now() - lastSubmitAtRef.current < POST_SUBMIT_DEAF_MS;
  }, []);

  const clearTrailingFinal = useCallback(() => {
    expectTrailingFinalRef.current = false;
    if (trailingTimeoutRef.current) {
      clearTimeout(trailingTimeoutRef.current);
      trailingTimeoutRef.current = null;
    }
  }, []);

  const markSubmit = useCallback((value: number) => {
    setParseFails(0);
    lastSubmitAtRef.current = Date.now();
    lastSubmittedValueRef.current = value;
  }, []);

  const handleFinal = useCallback(
    (transcript: string, alternatives: string[]) => {
      const expected = expectedRef.current;
      const pairTarget = pairRef.current;
      const spoken = pairTarget
        ? pickBest(transcript, alternatives, langRef.current, parseSpokenQuotientAndRemainder)
        : null;
      const best = pairTarget
        ? spoken?.quotient ?? null
        : pickBest(transcript, alternatives, langRef.current, parseNumberRef.current);
      const sinceSpeakEndMs = Date.now() - lastSpeakEndRef.current;
      // Drop the trailing final from a fast-path-submitted utterance. With
      // continuous=false, exactly one final follows the interim that triggered
      // submit — and on iOS it can arrive 2-3 s later (TTS of the next question
      // delays silence detection), well past any reasonable time window.
      if (expectTrailingFinalRef.current) {
        voiceLog('drop:trailing-final');
        clearTrailingFinal();
        return;
      }
      if (disabledRef.current) {
        voiceLog('drop:disabled');
        return;
      }
      // Heuristique "chiffre redoublé" : quand l'enfant répète son chiffre
      // ("huit huit"), iOS fusionne souvent les digits en un seul nombre
      // ("88"). Si expected est 1..9 et best vaut exactement 11×expected,
      // on interprète comme une répétition de la bonne réponse. (La
      // répétition mot-à-mot non fusionnée — "huit huit" tel quel — est
      // gérée sans contexte dans spokenNumber.ts.)
      let bestEffective = best;
      if (
        expected !== undefined
        && expected >= 1 && expected <= 9
        && best !== null
        && best === expected * 11
      ) {
        bestEffective = expected;
      }
      if (isEchoOfLastSubmit(bestEffective)) {
        voiceLog('drop:echo-of-submit', String(bestEffective));
        return;
      }
      // Micro coupé pendant la TTS (Android) : aucun écho possible, et jeter
      // les finals post-TTS avalerait la réponse rapide d'un enfant qui se
      // trompe. La fenêtre de grâce ne s'applique qu'au mode micro-ouvert.
      const withinGrace = !pauseMicDuringTTS && sinceSpeakEndMs < POST_TTS_GRACE_MS;
      if (withinGrace && (bestEffective === null || bestEffective !== expected)) {
        // Drop echo silently — don't count it as a user parse failure,
        // otherwise 3 consecutive echoes would flip us to the keypad.
        voiceLog('drop:grace', `best=${bestEffective} sinceTTS=${sinceSpeakEndMs}ms`);
        return;
      }
      if (pairTarget && spoken?.remainder != null) {
        voiceLog('submit:final-pair', `${spoken.quotient} r ${spoken.remainder}`);
        markSubmit(spoken.quotient);
        pairTarget.onSubmit(spoken.quotient, spoken.remainder);
      } else if (bestEffective !== null) {
        voiceLog('submit:final', String(bestEffective));
        markSubmit(bestEffective);
        onSubmit(bestEffective);
      } else {
        voiceLog('parse-fail');
        setParseFails((n) => {
          const next = n + 1;
          if (next >= MAX_PARSE_FAILS_BEFORE_KEYPAD) {
            setShowKeypad(true);
          }
          return next;
        });
      }
    },
    [
      onSubmit,
      isEchoOfLastSubmit,
      pauseMicDuringTTS,
      clearTrailingFinal,
      markSubmit,
      disabledRef,
      expectedRef,
      pairRef,
      parseNumberRef,
      langRef,
    ],
  );

  // Soumission à la volée : le final de la même phrase arrivera ensuite, et
  // doit être jeté (cf. expectTrailingFinalRef).
  const markInterimSubmit = useCallback((value: number) => {
    markSubmit(value);
    expectTrailingFinalRef.current = true;
    if (trailingTimeoutRef.current) clearTimeout(trailingTimeoutRef.current);
    trailingTimeoutRef.current = setTimeout(() => {
      expectTrailingFinalRef.current = false;
      trailingTimeoutRef.current = null;
    }, TRAILING_FINAL_TIMEOUT_MS);
  }, [markSubmit]);

  const handleInterim = useCallback(
    (text: string) => {
      const expected = expectedRef.current;
      const pairTarget = pairRef.current;
      if (pairTarget) {
        // Seule la phrase complète et juste part à la volée ; un quotient seul
        // attend le final, le temps que l'enfant ajoute le reste.
        const spoken = parseSpokenQuotientAndRemainder(text, langRef.current);
        if (
          !spoken || disabledRef.current || isEchoOfLastSubmit(spoken.quotient)
          || spoken.quotient !== expected || spoken.remainder !== pairTarget.expectedRemainder
        ) return;
        voiceLog('submit:interim-fast-path-pair', `${spoken.quotient} r ${spoken.remainder}`);
        markInterimSubmit(spoken.quotient);
        pairTarget.onSubmit(spoken.quotient, spoken.remainder);
        return;
      }
      const parsed = parseNumberRef.current(text, langRef.current);
      if (isEchoOfLastSubmit(parsed)) return;
      // We deliberately don't display interim transcripts to the user:
      // showing "40" while they're still saying "quarante-deux" → 42 is
      // confusing. We still parse interims here for the fast-path submit
      // below — feedback comes from the session UI once the answer is in.
      if (expected === undefined || disabledRef.current) return;
      if (parsed === expected) {
        voiceLog('submit:interim-fast-path', String(expected));
        markInterimSubmit(expected);
        onSubmit(expected);
      }
    },
    [onSubmit, isEchoOfLastSubmit, markInterimSubmit, disabledRef, expectedRef, pairRef, parseNumberRef, langRef],
  );

  const { start, abort, isListening, error, isSupported } = useSpeechRecognition({
    onFinal: handleFinal,
    onInterim: handleInterim,
    lang: speechRecognitionLang(lang),
  });

  // Keep the mic on for the whole session — don't restart between questions
  // or pause during TTS. iOS plays a system "ding" on every recognition
  // start/stop, so toggling per question makes a beep storm. Echoes from the
  // TTS are dropped by the POST_TTS_GRACE_MS window, and the disabledRef
  // guard in handleFinal prevents accidental submissions during feedback.
  //
  // Sur Android en revanche, micPaused coupe le micro pendant la synthèse
  // (voir le commentaire de tête de fichier) : la dépendance dérivée reste
  // constamment false sur iOS, donc les toggles TTS n'y re-déclenchent jamais
  // l'effet. Chaque abort lève aussi l'attente d'un final traînant : après
  // abort(), ce final n'arrivera jamais, et le flag laissé armé avalerait la
  // première vraie réponse à la réouverture du micro.
  const micPaused = pauseMicDuringTTS && isSpeaking;
  useEffect(() => {
    if (!isSupported) return;
    if (showKeypad || micPaused) {
      voiceLog('mic:closed', micPaused ? 'tts-speaking' : 'keypad');
      abort();
      clearTrailingFinal();
      return;
    }
    start();
    return () => {
      abort();
      clearTrailingFinal();
    };
  }, [isSupported, showKeypad, micPaused, start, abort, clearTrailingFinal]);

  // La clé vide le clavier entre le quotient et le reste du niveau 3, où il ne
  // passe pas par `disabled` : sans elle, 6 puis 3 donnait 63.
  const keypad = <NumPad key={questionToken} onSubmit={onSubmit} disabled={disabled} maxDigits={maxDigits} />;

  // If unsupported, fall through to the keypad.
  if (!isSupported) return keypad;

  if (showKeypad) {
    return (
      <div className="voice-fallback">
        <div className="voice-fallback-msg">
          {t.hardToHear}
        </div>
        {keypad}
        <button
          className="voice-retry-btn"
          onClick={() => {
            setShowKeypad(false);
            setParseFails(0);
          }}
          disabled={disabled}
          aria-label={t.retryWithVoice}
        >
          {'🎤'} {t.retryWithVoice}
        </button>
      </div>
    );
  }

  const permissionBlocked = error === 'not-allowed' || error === 'service-not-allowed';
  const networkError = error === 'network';

  return (
    <div className="voice-input">
      <button
        type="button"
        className={`voice-mic${isListening ? ' listening' : ''}${disabled ? ' disabled' : ''}`}
        onClick={() => {
          if (disabled) return;
          if (isListening) {
            abort();
            clearTrailingFinal();
          } else {
            start();
          }
        }}
        aria-label={isListening ? t.listening : t.speak}
        aria-pressed={isListening}
        disabled={disabled}
      >
        <span className="voice-mic-icon">{'🎤'}</span>
        {isListening && <span className="voice-mic-ring" aria-hidden="true" />}
      </button>

      <div className="voice-transcript" aria-live="polite">
        {isListening ? (coachSentenceAnswer ? t.sentenceHint : t.listeningHint) : t.tapToSpeak}
      </div>

      {permissionBlocked && (
        <div className="voice-error">
          {t.micBlocked}
        </div>
      )}
      {networkError && (
        <div className="voice-error">
          {t.needsInternet}
        </div>
      )}

      <button
        type="button"
        className="session-input-switch"
        onClick={() => setInputMode('keypad')}
        disabled={disabled}
      >
        {'⌨️'} {t.useKeyboard}
      </button>
    </div>
  );
}

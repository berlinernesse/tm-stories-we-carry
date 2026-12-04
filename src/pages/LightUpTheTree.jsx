import React, {useEffect, useMemo, useRef, useState} from 'react';
import '../styles/tree.css';
import {createTreeScene} from './tree/scene.js';
import {
  TOPICS, ACHIEVEMENTS, DEFAULT_WORD, DEFAULT_WORD_MEANING,
  WORD_GOAL, POINTS_PER_SPEECH, POINTS_PER_WORD,
} from './tree/content.js';

const pad = n => String(n).padStart(2, '0');
const clock = n => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
const signal = n => (n >= 120 ? 'red' : n >= 90 ? 'yellow' : n >= 60 ? 'green' : 'idle');

function useTimer() {
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const started = useRef(0);
  useEffect(() => {
    if (!running) return;
    started.current = Date.now() - seconds * 1000;
    const h = setInterval(() => setSeconds(Math.floor((Date.now() - started.current) / 1000)), 250);
    return () => clearInterval(h);
  }, [running]);
  return {
    seconds, running, phase: signal(seconds),
    toggle: () => setRunning(r => !r),
    reset: () => { setRunning(false); setSeconds(0); },
  };
}

export default function LightUpTheTree() {
  const mount = useRef(null);
  const api = useRef(null);
  const [current, setCurrent] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(() => TOPICS.map(() => false));
  const [words, setWords] = useState(0);
  const [word, setWord] = useState(DEFAULT_WORD);
  const [meaning, setMeaning] = useState(DEFAULT_WORD_MEANING);
  const [editingWord, setEditingWord] = useState(false);
  const [finale, setFinale] = useState('none'); // none | flying | white | shown
  const [toast, setToast] = useState('');
  const timer = useTimer();

  const doneCount = done.filter(Boolean).length;
  const wordShare = Math.min(1, words / WORD_GOAL);
  const speechShare = doneCount / TOPICS.length;
  // Either goal on its own fully lights the tree; every speech and every
  // use of the word still adds more light along the way.
  const lit = 1 - (1 - speechShare) * (1 - wordShare);
  const points = doneCount * POINTS_PER_SPEECH + words * POINTS_PER_WORD;
  const fullyLit = lit >= 0.999;

  // build the scene once
  useEffect(() => {
    const s = createTreeScene(mount.current, {
      topics: TOPICS,
      word: DEFAULT_WORD,
      onOrnamentClick: () => setFlipped(f => !f),
      onStarReached: () => setFinale('white'),
    });
    api.current = s;
    document.fonts?.ready.then(() => api.current === s && s.repaint(DEFAULT_WORD));
    return () => { s.dispose(); api.current = null; };
  }, []);

  // fill exactly the space below the collection header, whatever its height
  const page = useRef(null);
  useEffect(() => {
    const fit = () => {
      const el = page.current;
      if (!el || !el.offsetParent) return;
      el.style.height = `${Math.max(480, window.innerHeight - el.getBoundingClientRect().top - window.scrollY)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(document.body);
    window.addEventListener('resize', fit);
    return () => { ro.disconnect(); window.removeEventListener('resize', fit); };
  }, []);

  useEffect(() => { api.current?.focus(current); }, [current]);
  useEffect(() => { api.current?.setFlipped(current, flipped); }, [flipped, current]);
  useEffect(() => { api.current?.setLit(lit); }, [lit]);
  useEffect(() => { api.current?.setDone(done); }, [done]);
  useEffect(() => { api.current?.setWord(word || '…'); }, [word]);

  const wasFullyLit = useRef(false);
  useEffect(() => {
    if (fullyLit && !wasFullyLit.current && finale === 'none') {
      setToast(words >= WORD_GOAL && doneCount < TOPICS.length
        ? `“${word}” used ${WORD_GOAL} times. The whole tree is lit!`
        : 'The whole tree is lit!');
      const h = setTimeout(() => setToast(''), 4200);
      wasFullyLit.current = true;
      return () => clearTimeout(h);
    }
    if (!fullyLit) wasFullyLit.current = false;
  }, [fullyLit]);

  useEffect(() => {
    if (finale !== 'white') return;
    const h = setTimeout(() => setFinale('shown'), 1300);
    return () => clearTimeout(h);
  }, [finale]);

  const goTo = i => {
    if (finale !== 'none') return;
    if (i === current) return;
    setFlipped(false);
    timer.reset();
    setCurrent(i);
  };

  const complete = () => {
    const next = done.map((d, i) => d || i === current);
    setDone(next);
    setFlipped(false);
    timer.reset();
    const after = [...next.keys()].find(i => i > current && !next[i]) ?? next.findIndex(d => !d);
    if (after === -1 || after === undefined) {
      setFinale('flying');
      setTimeout(() => api.current?.flyToStar(), 700);
    } else {
      setTimeout(() => setCurrent(after), 450);
    }
  };

  const undoComplete = i => setDone(d => d.map((v, k) => (k === i ? false : v)));

  const restart = () => {
    setDone(TOPICS.map(() => false));
    setWords(0);
    setFlipped(false);
    timer.reset();
    setFinale('none');
    setCurrent(0);
    api.current?.focus(0);
  };

  // presenter shortcuts: W adds a use of the word, T starts/stops the timer
  useEffect(() => {
    const onKey = e => {
      if (e.target.closest('input, textarea') || mount.current?.closest('[hidden]')) return;
      if (e.key === 'w' || e.key === 'W') setWords(n => (e.shiftKey ? Math.max(0, n - 1) : n + 1));
      if (e.key === 't' || e.key === 'T') timer.toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const topic = TOPICS[current];
  const isDone = done[current];

  return <section className="lt-page" ref={page}>
    <div className="lt-canvas" ref={mount} aria-hidden="true"/>
    <div className="lt-vignette"/>

    {/* title + word of the day */}
    <aside className="lt-card lt-intro">
      <div className="lt-kicker">TABLE TOPICS × GRAMMARIAN</div>
      <h1>Light Up <em>the Tree</em></h1>
      <p className="lt-goal">Finish a topic and use the Word of the Day to earn light. Reach the star to light the whole tree.</p>
      <div className="lt-word">
        <small>WORD OF THE DAY</small>
        {editingWord
          ? <form onSubmit={e => { e.preventDefault(); setEditingWord(false); }} className="lt-word-edit">
              <input autoFocus value={word} onChange={e => setWord(e.target.value)} aria-label="Word of the Day"/>
              <input value={meaning} onChange={e => setMeaning(e.target.value)} aria-label="Meaning" placeholder="Meaning"/>
              <button type="submit">Save</button>
            </form>
          : <>
              <h2 onDoubleClick={() => setEditingWord(true)} title="Double-click to change">{word}</h2>
              <p>{meaning}</p>
              <button className="lt-link" onClick={() => setEditingWord(true)}>Change word</button>
            </>}
      </div>
      <div className="lt-word-count">
        <div className="lt-word-count-head"><span>Times used</span><strong>{words}<small> / {WORD_GOAL}</small></strong></div>
        <div className="lt-bar"><i style={{width: `${wordShare * 100}%`}}/></div>
        <div className="lt-word-buttons">
          <button onClick={() => setWords(n => Math.max(0, n - 1))} aria-label="Remove one use" disabled={!words}>−</button>
          <button className="lt-add-word" onClick={() => setWords(n => n + 1)}>＋ Word used</button>
        </div>
      </div>
    </aside>

    {/* score */}
    <aside className="lt-card lt-score">
      <div className="lt-points"><small>POINTS</small><strong>{points}</strong></div>
      <div className="lt-lit">
        <div className="lt-lit-head"><span>Tree lit</span><b>{Math.round(lit * 100)}%</b></div>
        <div className="lt-bar lt-bar-gold"><i style={{width: `${lit * 100}%`}}/></div>
      </div>
      <div className="lt-topics-head"><span>Topics</span><b>{doneCount}/{TOPICS.length}</b></div>
      <ol className="lt-dots">
        {TOPICS.map((t, i) => <li key={i}>
          <button
            className={`${i === current ? 'is-current' : ''} ${done[i] ? 'is-done' : ''}`}
            onClick={() => goTo(i)}
            onContextMenu={e => { if (done[i]) { e.preventDefault(); undoComplete(i); } }}
            aria-label={`Topic ${i + 1}${done[i] ? ', completed' : ''}`}
            title={done[i] ? 'Completed. Right-click to undo.' : `Go to topic ${i + 1}`}
          >{done[i] ? '✓' : i + 1}</button>
        </li>)}
      </ol>
      <p className="lt-scoring">{POINTS_PER_SPEECH} pts per topic · {POINTS_PER_WORD} pts per use of “{word}”</p>
    </aside>

    {/* presenter bar */}
    {finale === 'none' && <div className={`lt-bar-dock lt-signal-${flipped ? timer.phase : 'idle'}`}>
      <div className="lt-now">
        <small>ORNAMENT {pad(current + 1)} OF {TOPICS.length}{isDone ? ' · DONE' : ''}</small>
        <strong>{flipped ? 'Your topic is on the ornament' : 'Tap the ornament to reveal your topic'}</strong>
        <span className="lt-sr">{topic.prompt}</span>
      </div>
      {flipped
        ? <div className="lt-controls">
            <div className={`lt-clock lt-clock-${timer.phase}`} aria-live="off">{clock(timer.seconds)}</div>
            <button className="lt-btn" onClick={timer.toggle}>{timer.running ? 'Pause' : timer.seconds ? 'Resume' : 'Start timer'}</button>
            <button className="lt-btn lt-ghost" onClick={timer.reset} disabled={!timer.seconds}>Reset</button>
            <button className="lt-btn lt-ghost" onClick={() => setFlipped(false)}>Turn back</button>
            <button className="lt-btn lt-primary" onClick={complete}>{isDone ? 'Done again ✓' : 'Speech complete ✓'}</button>
          </div>
        : <div className="lt-controls">
            <button className="lt-btn lt-ghost" onClick={() => goTo(Math.max(0, current - 1))} disabled={current === 0}>↓ Lower</button>
            <button className="lt-btn lt-primary" onClick={() => setFlipped(true)}>Reveal topic</button>
            <button className="lt-btn lt-ghost" onClick={() => goTo(Math.min(TOPICS.length - 1, current + 1))} disabled={current === TOPICS.length - 1}>Higher ↑</button>
          </div>}
      <div className="lt-timer-key"><span>1:00</span><span>1:30</span><span>2:00</span></div>
    </div>}

    {toast && <div className="lt-toast" role="status">✦ {toast}</div>}

    {/* finale */}
    {(finale === 'white' || finale === 'shown') && <div className={`lt-finale ${finale === 'shown' ? 'is-shown' : ''}`}>
      <div className="lt-finale-inner">
        <div className="lt-kicker dark">THE STAR IS LIT</div>
        <h2>Look how far we’ve come.</h2>
        <div className="lt-recap">
          <div><strong>{doneCount}</strong><span>Table Topics</span></div>
          <div><strong>{words}</strong><span>times we said “{word}”</span></div>
          <div><strong>{points}</strong><span>points of light</span></div>
        </div>
        <h3>Toastmasters, one speech at a time</h3>
        <ol className="lt-achievements">
          {ACHIEVEMENTS.map(a => <li key={a.year}><b>{a.year}</b><strong>{a.title}</strong><p>{a.text}</p></li>)}
        </ol>
        <div className="lt-finale-actions">
          <button className="lt-btn lt-primary" onClick={restart}>Start a new session</button>
        </div>
      </div>
    </div>}
  </section>;
}

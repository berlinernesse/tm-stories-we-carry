import React, {useEffect, useMemo, useRef, useState} from 'react';
import '../styles/tree.css';
import {createTreeScene} from './tree/scene.js';
import useMeetingState from '../hooks/useMeetingState.js';
import {supabase} from '../lib/supabase.js';
import song from '../assets/tree/be-not-parted-from-your-beloved.mp3';
import {playStarBurst} from './tree/sfx.js';
import Wrapped from './tree/Wrapped.jsx';
import Loading from './tree/Loading.jsx';

const MUSIC_VOLUME = 0.35;
const LOCAL_WORD_GOAL = 20; // Local demo mode; Supabase supplies max_words in live mode.

// render quality, lowest to highest (default Medium); 'auto' adapts to the machine
const QUALITY = ['low', 'medium', 'high', 'ultra'];
const QUALITY_LABEL = {auto: 'Auto', low: 'Low', medium: 'Med', high: 'High', ultra: 'Ultra'};

// glide an audio element's volume to `to` over `ms`, then call `done`
function fadeVolume(a, to, ms, done) {
  clearInterval(a._fade);
  const from = a.volume, t0 = performance.now();
  a._fade = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    a.volume = from + (to - from) * k;
    if (k === 1) { clearInterval(a._fade); done?.(); }
  }, 30);
}
import {
  TOPICS, ACHIEVEMENTS, DEFAULT_WORD, DEFAULT_WORD_MEANING,
  GOAL_POINTS, POINTS_PER_SPEECH, POINTS_PER_WORD,
  WRAPPED_CLUB, WRAPPED_YEAR,
} from './tree/content.js';

const pad = n => String(n).padStart(2, '0');

// "A Festive Reprise", one letter at a time, each fading in from a soft blur
const letters = (text, from) => [...text].map((ch, i) =>
  <span key={i} style={{'--i': from + i}}>{ch === ' ' ? '\u00a0' : ch}</span>);
const SNOW = Array.from({length: 36}, (_, i) => ({
  left: (i * 37.3) % 100, size: 2 + (i * 7) % 4, delay: -((i * 1.7) % 12), dur: 9 + (i * 5) % 8, drift: ((i * 13) % 40) - 20,
}));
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

export default function LightUpTheTree({active = true}) {
  const mount = useRef(null);
  const music = useRef(null);
  const [quality, setQuality] = useState(() => {
    try { const q = localStorage.getItem('lt-quality'); return q === 'auto' || QUALITY.includes(q) ? q : 'medium'; } catch { return 'medium'; }
  });
  const stepQuality = dir => setQuality(q => {
    const i = q === 'auto' ? 2 : QUALITY.indexOf(q);
    return QUALITY[Math.max(0, Math.min(QUALITY.length - 1, i + dir))];
  });
  const [musicOn, setMusicOn] = useState(() => {
    try { return localStorage.getItem('lt-music') !== 'off'; } catch { return true; }
  });

  const api = useRef(null);
  const [current, setCurrent] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(() => TOPICS.map(() => false));
  // Local mode works without Supabase; configured mode is controlled from /admin.
  const [localWords, setLocalWords] = useState(0);
  const [localWord, setLocalWord] = useState(DEFAULT_WORD);
  const [localMeaning, setLocalMeaning] = useState(DEFAULT_WORD_MEANING);
  const {meeting, error: meetingError, realtime} = useMeetingState();
  const remote = Boolean(supabase);
  const wordGoal = remote ? (meeting?.max_words ?? LOCAL_WORD_GOAL) : LOCAL_WORD_GOAL;
  const words = remote ? (meeting?.word_count ?? 0) : localWords;
  const word = remote ? (meeting?.word_of_the_day ?? DEFAULT_WORD) : localWord;
  const meaning = remote ? (meeting?.word_meaning ?? DEFAULT_WORD_MEANING) : localMeaning;
  const [editingWord, setEditingWord] = useState(false);
  const [finale, setFinale] = useState('none'); // none | flying | white | wrapped | shown | tree
  const [toast, setToast] = useState('');
  const [forceLit, setForceLit] = useState(false); // set by the hidden star fallback
  const timer = useTimer();
  // loading → title (cinematic start screen) → live
  const [stage, setStage] = useState('loading');
  const [loadProgress, setLoadProgress] = useState(0);
  const [titleGone, setTitleGone] = useState(false);
  const [loadingGone, setLoadingGone] = useState(false);
  useEffect(() => {
    if (stage === 'loading') return;
    const h = setTimeout(() => setLoadingGone(true), 1000);
    return () => clearTimeout(h);
  }, [stage]);
  const begin = () => {
    if (stage !== 'title') return;
    setStage('live');
    api.current?.begin();
    setTimeout(() => setTitleGone(true), 2700);
  };

  const doneCount = done.filter(Boolean).length;
  // Either goal on its own fully lights the tree; every speech and every
  // use of the word still adds more light along the way.
  const points = doneCount * POINTS_PER_SPEECH + words * POINTS_PER_WORD;
  const lit = forceLit ? 1 : Math.min(1, points / GOAL_POINTS);
  const fullyLit = lit >= 0.999;

  // build the scene once
  useEffect(() => {
    const s = createTreeScene(mount.current, {
      topics: TOPICS,
      word: DEFAULT_WORD,
      onOrnamentClick: () => setFlipped(f => !f),
      onStarReached: () => setFinale('white'),
      onLoadProgress: k => setLoadProgress(p => Math.max(p, k)),
      onReady: () => document.fonts?.ready.then(() => setStage(st => (st === 'loading' ? 'title' : st))) ?? setStage('title'),
      holdIntro: true,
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
  useEffect(() => {
    api.current?.setQuality(quality);
    try { localStorage.setItem('lt-quality', quality); } catch { /* not remembered */ }
  }, [quality]);
  // nothing to draw while the achievements screen covers the tree
  useEffect(() => { api.current?.setPaused(finale === 'wrapped' || finale === 'shown'); }, [finale]);
  useEffect(() => { api.current?.setFlipped(current, flipped); }, [flipped, current]);
  useEffect(() => { api.current?.setLit(lit); }, [lit]);
  useEffect(() => { api.current?.setDone(done); }, [done]);
  useEffect(() => { api.current?.setWord(word || '…'); }, [word]);

  // A remote initial fetch restores the existing belly size silently; only
  // subsequent count increases play the cookie animation. Undo/Reset rewinds.
  const previousReindeerCount = useRef(null);
  useEffect(() => {
    if (remote && !meeting) return;
    const previous = previousReindeerCount.current;
    api.current?.setReindeerCount(words, {animate: previous !== null && words > previous});
    previousReindeerCount.current = words;
  }, [words, remote, meeting]);

  const wasFullyLit = useRef(false);
  useEffect(() => {
    if (fullyLit && !wasFullyLit.current && finale === 'none') {
      setToast('Tree lit!');
      const h = setTimeout(() => setToast(''), 4200);
      wasFullyLit.current = true;
      return () => clearTimeout(h);
    }
    if (!fullyLit) wasFullyLit.current = false;
  }, [fullyLit]);

  useEffect(() => {
    if (finale !== 'white') return;
    // hold the white while the burst rings, then play Wrapped
    const h = setTimeout(() => setFinale('wrapped'), 1100);
    return () => clearTimeout(h);
  }, [finale]);

  // music: plays while this tab is showing, except from the flight to the
  // star through the achievements; "View tree" or "Restart" brings it back.
  // Browsers only allow sound after a click or key press, so it waits for one.
  const quiet = finale === 'flying' || finale === 'white' || finale === 'wrapped' || finale === 'shown';
  useEffect(() => {
    const a = music.current ??= Object.assign(new Audio(song), {loop: true, volume: 0});
    try { localStorage.setItem('lt-music', musicOn ? 'on' : 'off'); } catch { /* not remembered */ }
    if (!active || !musicOn || quiet) {
      if (!a.paused) fadeVolume(a, 0, 400, () => a.pause());
      return;
    }
    const start = () => {
      if (a.paused) { a.volume = 0; a.play().catch(() => {}); }
      fadeVolume(a, MUSIC_VOLUME, 1200);
    };
    start();
    window.addEventListener('pointerdown', start, {once: true});
    window.addEventListener('keydown', start, {once: true});
    return () => {
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
    };
  }, [active, musicOn, quiet]);
  useEffect(() => () => { const a = music.current; if (a) { clearInterval(a._fade); a.pause(); } }, []);

  // the twinkling burst as the screen turns white
  useEffect(() => { if (finale === 'white') playStarBurst(); }, [finale]);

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
      setTimeout(() => api.current?.flyToStar(), 250);
    } else {
      setTimeout(() => setCurrent(after), 150);
    }
  };

  // Fallback for the host: light everything and fly to the star now,
  // whatever the progress (time ran out, a topic was skipped, …).
  const skipToStar = () => {
    if (finale !== 'none') return;
    setForceLit(true);
    setFlipped(false);
    timer.reset();
    setFinale('flying');
    setTimeout(() => api.current?.flyToStar(), 250);
  };

  const viewWholeTree = () => {
    setFinale('tree');
    api.current?.viewWholeTree();
  };

  const undoComplete = i => setDone(d => d.map((v, k) => (k === i ? false : v)));

  const restart = () => {
    setDone(TOPICS.map(() => false));
    // Resetting the presentation must not reset the shared meeting counter.
    if (!remote) setLocalWords(0);
    setFlipped(false);
    timer.reset();
    setFinale('none');
    setForceLit(false);
    setCurrent(0);
    api.current?.focus(0);
  };

  // presenter shortcuts: W adds a use of the word, T starts/stops the timer,
  // Shift+S skips to the star finale
  useEffect(() => {
    const onKey = e => {
      if (e.target.closest('input, textarea') || mount.current?.closest('[hidden]')) return;
      if (stage !== 'live') {
        if (stage === 'title' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); begin(); }
        return;
      }
      if (!remote && (e.key === 'w' || e.key === 'W')) setLocalWords(n => (e.shiftKey ? Math.max(0, n - 1) : Math.min(LOCAL_WORD_GOAL, n + 1)));
      if (e.key === 't' || e.key === 'T') timer.toggle();
      if (e.key === 'S' && e.shiftKey) skipToStar();
      if (e.key === 'm' || e.key === 'M') setMusicOn(m => !m);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const topic = TOPICS[current];

  return <section className={`lt-page ${finale === 'tree' ? 'is-viewing' : ''} ${stage !== 'live' ? 'is-intro' : !titleGone ? 'is-entering' : ''}`} ref={page} style={{'--lit': lit}}>
    <div className="lt-canvas" ref={mount} aria-hidden="true"/>
    <div className="lt-vignette"/>

    {/* cinematic start screen, over the tree drifting in the dark */}
    {stage !== 'loading' && !titleGone && <div className={`lt-title ${stage === 'live' ? 'is-leaving' : ''}`}>
      <div className="lt-snow" aria-hidden="true">
        {SNOW.map((f, i) => <i key={i} style={{left: `${f.left}%`, width: f.size, height: f.size,
          animationDelay: `${f.delay}s`, animationDuration: `${f.dur}s`, '--drift': `${f.drift}px`}}/>)}
      </div>
      <div className="lt-letterbox is-top"/>
      <div className="lt-letterbox is-bottom"/>
      <div className="lt-title-inner">
        <span className="lt-title-kicker">{WRAPPED_CLUB} · {WRAPPED_YEAR}</span>
        <h1 className="lt-title-h" aria-label="A Festive Reprise">
          {letters('A Festive ', 0)}<em>{letters('Reprise', 10)}</em>
        </h1>
        <div className="lt-title-rule"/>
        <p className="lt-title-sub">Word of the Day · <b>{word}</b></p>
        <button className="lt-title-begin" onClick={begin}>Begin <span aria-hidden="true">✦</span></button>
      </div>
    </div>}
    {!loadingGone && <Loading progress={loadProgress} leaving={stage !== 'loading'}/>}

    {/* hidden fallback: an invisible hotspot at the top centre, where the star is */}
    {finale === 'none' && <button className="lt-secret" onClick={skipToStar} aria-label="Skip to the star finale"/>}

    {/* title + word of the day */}
    <aside className="lt-card lt-intro">
      <h1>A Festive <em>Reprise</em></h1>
      <div className="lt-word">
        <small>WORD OF THE DAY</small>
        {editingWord && !remote
          ? <form onSubmit={e => { e.preventDefault(); setEditingWord(false); }} className="lt-word-edit">
              <input autoFocus value={localWord} onChange={e => setLocalWord(e.target.value)} aria-label="Word of the Day"/>
              <input value={localMeaning} onChange={e => setLocalMeaning(e.target.value)} aria-label="Meaning" placeholder="Meaning"/>
              <button type="submit">Save</button>
            </form>
          : <>
              <h2 onDoubleClick={() => { if (!remote) setEditingWord(true); }} title={remote ? 'Managed by admin' : 'Double-click to change'}>{word}</h2>
              <p>{meaning}</p>
              {!remote && <button className="lt-link" onClick={() => setEditingWord(true)} aria-label="Change word" title="Change word">✎</button>}
            </>}
      </div>
      <div className="lt-word-count">
        <div className="lt-word-count-head"><span/><strong>{remote && !meeting ? '—' : words}<small> / {wordGoal}</small></strong></div>
        <div className="lt-bar"><i style={{width: `${Math.min(1, words * POINTS_PER_WORD / GOAL_POINTS) * 100}%`}}/></div>
        {remote ? <div className="lt-remote-status" role="status">
          {meetingError ? 'Connection issue — check admin/backend' : realtime ? '● Live · controlled by admin' : '○ Connecting to admin…'}
        </div> : <div className="lt-word-buttons">
          <button onClick={() => setLocalWords(n => Math.max(0, n - 1))} aria-label="Remove one use" disabled={!words}>−</button>
          <button className="lt-add-word" onClick={() => setLocalWords(n => Math.min(LOCAL_WORD_GOAL, n + 1))} aria-label="Add one use" disabled={words >= LOCAL_WORD_GOAL}>＋1</button>
        </div>}
      </div>

      {/* Scoring now shares the left card with the Word of the Day.
          Keeping the existing topic buttons preserves navigation and undo. */}
      <section className="lt-score-merged" aria-label="Tree lighting progress">
        <div className="lt-points"><small>POINTS</small><strong>{points}</strong></div>
        <div className="lt-lit">
          <div className="lt-lit-head"><span>Tree lit</span><b>{Math.round(lit * 100)}%</b></div>
          <div className="lt-bar lt-bar-gold"><i style={{width: `${lit * 100}%`}}/></div>
        </div>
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
      </section>
    </aside>

    {/* presenter bar */}
    {finale === 'none' && <div className={`lt-bar-dock lt-signal-${flipped ? timer.phase : 'idle'}`}>
      <span className="lt-sr">{topic.prompt}</span>
      {flipped
        ? <div className="lt-controls">
            <div className={`lt-clock lt-clock-${timer.phase}`} aria-live="off">{clock(timer.seconds)}</div>
            <button className="lt-btn" onClick={timer.toggle}>{timer.running ? 'Pause' : timer.seconds ? 'Resume' : 'Start'}</button>
            <button className="lt-btn lt-ghost" onClick={timer.reset} disabled={!timer.seconds}>Reset</button>
            <button className="lt-btn lt-ghost" onClick={() => setFlipped(false)}>Back</button>
            <button className="lt-btn lt-primary" onClick={complete}>Done ✓</button>
          </div>
        : <div className="lt-controls">
            <button className="lt-btn lt-ghost" onClick={() => goTo(Math.max(0, current - 1))} disabled={current === 0} aria-label="Lower ornament">↓</button>
            <button className="lt-btn lt-primary" onClick={() => setFlipped(true)}>Reveal</button>
            {fullyLit && <button className="lt-btn lt-star" onClick={skipToStar}>Light the star ✦</button>}
            <button className="lt-btn lt-ghost" onClick={() => goTo(Math.min(TOPICS.length - 1, current + 1))} disabled={current === TOPICS.length - 1} aria-label="Higher ornament">↑</button>
          </div>}
    </div>}

    {toast && <div className="lt-toast" role="status">✦ {toast}</div>}

    <div className="lt-quality" role="group" aria-label="Render quality">
      <button onClick={() => stepQuality(-1)} disabled={quality === 'low'} aria-label="Lower quality">−</button>
      <button className="lt-quality-label" onClick={() => setQuality('auto')} title="Render quality. Click for Auto.">{QUALITY_LABEL[quality]}</button>
      <button onClick={() => stepQuality(1)} disabled={quality === 'ultra'} aria-label="Higher quality">+</button>
    </div>

    <button className={`lt-music ${musicOn ? 'is-on' : ''}`} onClick={() => setMusicOn(m => !m)}
      aria-label={musicOn ? 'Mute music' : 'Play music'} aria-pressed={musicOn} title={musicOn ? 'Mute music (M)' : 'Play music (M)'}>
      {musicOn ? '♫' : '♪̸'}
    </button>

    {/* finale */}
    {(finale === 'white' || finale === 'wrapped' || finale === 'shown') && <div className={`lt-finale ${finale === 'shown' ? 'is-shown' : ''}`}>
      {finale === 'wrapped' && <Wrapped word={word} wordsTonight={words} topicsTonight={doneCount} onDone={() => setFinale('shown')}/>}
      <div className="lt-finale-inner">
        <h2>The star is lit.</h2>
        <div className="lt-recap">
          <div><strong>{doneCount}</strong><span>Topics</span></div>
          <div><strong>{words}</strong><span>“{word}”</span></div>
          <div><strong>{points}</strong><span>Points</span></div>
        </div>
        <ol className="lt-achievements">
          {ACHIEVEMENTS.map(a => <li key={a.year}><b>{a.year}</b><strong>{a.title}</strong><p>{a.text}</p></li>)}
        </ol>
        <div className="lt-finale-actions">
          <button className="lt-btn lt-primary" onClick={viewWholeTree}>View tree</button>
          <button className="lt-btn lt-on-light" onClick={restart}>Restart</button>
        </div>
      </div>
    </div>}

    {/* whole-tree view after the finale */}
    {finale === 'tree' && <div className="lt-bar-dock lt-view-dock">
      <div className="lt-controls">
        <button className="lt-btn lt-ghost" onClick={() => setFinale('shown')}>Back</button>
        <button className="lt-btn lt-primary" onClick={restart}>Restart</button>
      </div>
    </div>}
  </section>;
}

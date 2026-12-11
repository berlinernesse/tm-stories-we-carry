import React, {useEffect, useMemo, useState} from 'react';
import {buildWrapped, initials} from './wrappedSlides.js';

// A number that counts up from zero as it appears.
function CountUp({value, ms = 1300, delay = 0}) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf, t0;
    const step = t => {
      t0 ??= t + delay;
      const k = Math.max(0, Math.min(1, (t - t0) / ms));
      setN(Math.round(value * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms, delay]);
  return n.toLocaleString();
}

// A member's photo, or their initials in a gold circle until one is added.
function Face({m, size}) {
  return <span className="lt-face" style={{'--size': `${size}px`}}>
    {m.photo ? <img src={m.photo} alt=""/> : <b>{initials(m)}</b>}
  </span>;
}

const ORDER = [1, 0, 2]; // podium: 2nd, 1st, 3rd from left to right
const RISE = [1.5, 0.9, 0.3]; // seconds: 3rd rises first, 1st last

function Slide({s}) {
  if (s.type === 'title') return <div className="lt-w lt-w-title">
    <span className="lt-w-kicker">{s.kicker}</span>
    <h2>{s.title}</h2>
    <p>{s.sub}</p>
  </div>;

  if (s.type === 'number') return <div className="lt-w lt-w-number">
    <strong><CountUp value={s.value}/></strong>
    <span>{s.label}</span>
    {s.note && <em>{s.note}</em>}
  </div>;

  if (s.type === 'podium') return <div className="lt-w lt-w-podium">
    <span className="lt-w-kicker">{s.kicker}</span>
    <ol>
      {ORDER.filter(i => s.people[i]).map(i => {
        const m = s.people[i];
        return <li key={m.id} className={`is-place-${m.place}`} style={{'--d': `${RISE[i]}s`}}>
          <Face m={m} size={m.place === 1 ? 150 : 112}/>
          <b>{m.name}</b>
          <span><CountUp value={m.value} delay={RISE[i] * 1000}/> {s.unit}</span>
          <i>{m.place}</i>
        </li>;
      })}
    </ol>
    {s.note && <em>{s.note}</em>}
  </div>;

  if (s.type === 'award') {
    const solo = s.people.length === 1;
    return <div className={`lt-w lt-w-award ${s.suspense ? 'has-suspense' : ''}`}>
      {s.suspense && <p className="lt-w-suspense">{s.suspense}</p>}
      <div className="lt-w-reveal">
        <span className="lt-w-kicker">{s.kicker}</span>
        <div className="lt-w-faces">
          {s.people.map(m => <figure key={m.id}>
            <Face m={m} size={solo ? 190 : 150}/>
            <figcaption><b>{m.name}</b>{solo && m.full && m.full !== m.name && <small>{m.full}</small>}</figcaption>
          </figure>)}
        </div>
        <p>{s.reason}</p>
        {s.chips?.length > 0 && <div className="lt-w-chips">{s.chips.map(c => <span key={c}>{c}</span>)}</div>}
      </div>
    </div>;
  }

  if (s.type === 'thanks') return <div className="lt-w lt-w-thanks">
    <span className="lt-w-kicker">{s.kicker}</span>
    <h2>{s.title}</h2>
    <ul>
      {s.people.map((m, i) => <li key={m.id} style={{'--d': `${0.4 + i * 0.07}s`}}>
        <Face m={m} size={54}/><span>{m.name}</span>
      </li>)}
    </ul>
    {s.note && <em>{s.note}</em>}
  </div>;

  return null;
}

// The slideshow: you drive it. A click, Space, →, Enter or PageDown (presentation
// clickers send PageDown/PageUp) moves on; ← or PageUp goes back; Esc or Skip ends it.
export default function Wrapped({word, wordsTonight, topicsTonight, onDone}) {
  // fixed for the whole show, so a late word count doesn't reshuffle the slides
  const slides = useMemo(() => buildWrapped({word, wordsTonight, topicsTonight}), []);
  const [i, setI] = useState(0);
  const next = () => (i + 1 >= slides.length ? onDone() : setI(i + 1));

  useEffect(() => {
    const onKey = e => {
      if ([' ', 'ArrowRight', 'Enter', 'PageDown'].includes(e.key)) { e.preventDefault(); next(); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); setI(n => Math.max(0, n - 1)); }
      if (e.key === 'Escape') onDone();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return <div className="lt-wrapped" onClick={next}>
    <Slide key={i} s={slides[i]}/>
    <div className="lt-wrapped-dots">
      {slides.map((_, k) => <i key={k} className={k === i ? 'is-on' : k < i ? 'is-past' : ''}/>)}
    </div>
    <button className="lt-wrapped-skip" onClick={e => { e.stopPropagation(); onDone(); }}>Skip ›</button>
  </div>;
}

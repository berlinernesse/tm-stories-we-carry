import React, {useEffect, useRef, useState} from 'react';
import '../styles/greatest-compact.css';
import birkinLead from '../assets/birkin-lead-68f78f35bcb69.jpg';
import janeBag from '../assets/janebirkin-bag.jpeg';
import janeBasket from '../assets/janebirkin-basket.jpeg';
import janeDumas from '../assets/janebirkin-jeanlouis.jpg';

// Edit this list to customize your eight Table Topics.
export const TRACKS = [
  {id:1,title:'The Comeback',prompt:'What was one challenge this year that you overcame, and what helped you make your comeback?'},
  {id:2,title:'A New Habit',prompt:'What is a small habit you adopted this year that created an unexpectedly huge difference?'},
  {id:3,title:'The Plot Twist',prompt:'Describe an event or surprise this year that completely flipped your original plans upside down.'},
  {id:4,title:'People Power',prompt:'Who was your personal MVP this year, and what act of support or kindness made you grateful for them?'},
  {id:5,title:'A Regret Rewritten',prompt:'If you could revisit one decision made earlier this year with fresh eyes, what would you rewrite?'},
  {id:6,title:'The Highlight',prompt:'Take us inside the happiest moment you experienced in 2026.'},
  {id:7,title:'The Lesson',prompt:'What painful or funny mistake taught you the most valuable lesson of the year?'},
  {id:8,title:'Next Chapter',prompt:'What is the biggest goal or personal theme you are setting the stage for next year?'},
];
const pad=n=>String(n).padStart(2,'0');
const clock=n=>`${pad(Math.floor(n/60))}:${pad(n%60)}`;
const signal=n=>n>=120?'red':n>=90?'yellow':n>=60?'green':'idle';
const normalizeNames=value=>[...new Map(value.split(/[\n,]/).map(s=>s.trim()).filter(Boolean).map(s=>[s.toLocaleLowerCase(),s])).values()];

function useTimer(){
  const [seconds,setSeconds]=useState(0);
  const [running,setRunning]=useState(false);
  const started=useRef(null);
  useEffect(()=>{
    if(!running) return;
    started.current=Date.now()-seconds*1000;
    const handle=setInterval(()=>setSeconds(Math.floor((Date.now()-started.current)/1000)),250);
    return ()=>clearInterval(handle);
  },[running]);
  const reset=()=>{setRunning(false);setSeconds(0);};
  return {seconds,running,reset,toggle:()=>setRunning(s=>!s),phase:signal(seconds)};
}

function Modal({title,onClose,children,kind=''}){
  useEffect(()=>{
    const handle=e=>{if(e.key==='Escape')onClose();};
    document.addEventListener('keydown',handle);
    return ()=>document.removeEventListener('keydown',handle);
  },[onClose]);
  return <div className="gc-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
    <section className={`gc-modal ${kind}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="gc-modal-handle"/><header className="gc-modal-header"><h2>{title}</h2><button className="gc-close" onClick={onClose} aria-label="Close">×</button></header>
      {children}
    </section>
  </div>;
}

function SpeakerModal({names,setNames,picked,setPicked,spoken,setSpoken,onClose}){
  const roster=normalizeNames(names);
  const available=roster.filter(n=>!spoken.some(s=>s.toLowerCase()===n.toLowerCase()) && n!==picked);
  const pick=()=>{
    const pool=roster.filter(n=>!spoken.some(s=>s.toLowerCase()===n.toLowerCase()) && n!==picked);
    if(!pool.length)return;
    setPicked(pool[Math.floor(Math.random()*pool.length)]);
  };
  const markDone=()=>{if(!picked)return;setSpoken(prev=>[...new Set([...prev,picked])]);setPicked('');};
  return <Modal title="Who's on the Mic?" onClose={onClose} kind="gc-speaker-modal">
    <p className="gc-muted">Enter participants, one per line. Draw without repeating completed speakers.</p>
    <div className="gc-speaker-result"><small>UP NEXT</small><strong>{picked||'Pick someone below'}</strong></div>
    <label htmlFor="gc-roster">Speaker roster</label>
    <textarea id="gc-roster" rows={5} value={names} onChange={e=>{setNames(e.target.value);setPicked('');setSpoken([]);}} placeholder={'Alex\nJamie\nMorgan\nPriya'} />
    <p className="gc-roster-count">{roster.length-spoken.length-(picked?1:0)} available · {spoken.length} spoken</p>
    <div className="gc-modal-actions"><button className="gc-btn gc-primary" disabled={!available.length} onClick={pick}>⤨ Pick next speaker</button><button className="gc-btn gc-secondary" disabled={!picked} onClick={markDone}>Mark as done ✓</button></div>
    {picked&&<button className="gc-text-button" onClick={()=>setPicked('')}>Skip speaker / return to pool</button>}
    {spoken.length>0&&<div className="gc-spoken"><small>ALREADY SPOKEN</small><div>{spoken.map(n=><button key={n} onClick={()=>setSpoken(p=>p.filter(x=>x!==n))} title={`Return ${n} to pool`}>{n} ×</button>)}</div><button className="gc-text-button" onClick={()=>{setSpoken([]);setPicked('');}}>Reset speaker list</button></div>}
    <p className="gc-fine-print">Names are stored only in this page while it remains open.</p>
  </Modal>;
}


function BSideModal({ onClose }) {
  const chapters = [
    {
      year: 'THE BEGINNING',
      title: 'An unconventional style icon',
      image: janeBasket,
      alt: 'Jane Birkin with her signature wicker basket',
      description:
        'Jane Birkin was a British-French actress, singer, and fashion icon. Rather than carrying a conventional handbag, she was famous for using a wicker basket to hold her everyday essentials.'
    },
    {
      year: '1983',
      title: 'A rather fortunate accident',
      image: janeDumas,
      alt: 'Jane Birkin with Jean-Louis Dumas',
      description:
        'On a flight from Paris to London, Birkin accidentally spilled her belongings. Her seatmate was Jean-Louis Dumas, the head of Hermès. Their conversation turned to her struggle to find a spacious, practical handbag.'
    },
    {
      year: '1984',
      title: 'The birth of the Birkin',
      image: janeBag,
      alt: 'Jane Birkin carrying her handbag',
      description:
        'Inspired by their conversation, Hermès developed a roomy leather handbag named after Jane Birkin. What began as a solution to an everyday problem would become a fashion icon.'
    },
    {
      year: '2025',
      title: 'A $10.1 million legacy',
      image: birkinLead,
      alt: "Jane Birkin's original Hermès Birkin bag",
      description:
        "On July 10, 2025, Jane Birkin's original bag sold at Sotheby's Paris for €8.58 million — approximately US$10.1 million, including auction fees."
    }
  ];

  return (
    <Modal
      title="The Birkin Bag"
      onClose={onClose}
      kind="gc-bside-modal"
    >
      <div className="gc-bside-overline">
        THE B-SIDE · DID YOU KNOW?
      </div>

      <p className="gc-bside-intro">
        How did a chance encounter on an airplane
        inspire one of the world's most famous handbags?
      </p>

      <div className="gc-birkin-timeline">
        {chapters.map((chapter, index) => (
          <article className="gc-birkin-chapter" key={chapter.year}>
            <div className="gc-birkin-photo">
              <img
                src={chapter.image}
                alt={chapter.alt}
                loading="lazy"
              />
              <span>{chapter.year}</span>
            </div>

            <div className="gc-birkin-details">
              <small>CHAPTER {String(index + 1).padStart(2, '0')}</small>
              <h3>{chapter.title}</h3>
              <p>{chapter.description}</p>
            </div>
          </article>
        ))}
      </div>

      <div className="gc-birkin-finale">
        <span>THE EXTRAORDINARY PART</span>
        <strong>US$10.1 MILLION</strong>
        <p>
          All from a handbag designed to make everyday life easier.
        </p>
      </div>

      <button
        className="gc-btn gc-dark gc-wide"
        onClick={onClose}
      >
        Return to the tracks →
      </button>
    </Modal>
  );
}


export default function GreatestHits(){
  const [trackIndex,setTrackIndex]=useState(0);
  const [done,setDone]=useState([]);
  const [hidden,setHidden]=useState(true);
  const [speakerOpen,setSpeakerOpen]=useState(false);
  const [bsideOpen,setBsideOpen]=useState(false);
  const [names,setNames]=useState('');
  const [picked,setPicked]=useState('');
  const [spoken,setSpoken]=useState([]);
  const timer=useTimer();
  const track=TRACKS[trackIndex];
  const changeTrack=index=>{
    setTrackIndex((index+TRACKS.length)%TRACKS.length);
    setHidden(true);
    timer.reset();
  };
  const toggleDone=()=>setDone(prev=>prev.includes(track.id)?prev.filter(i=>i!==track.id):[...prev,track.id]);
  return <div className="gc-page"><div className="gc-content">
    <header className="gc-header">
      <div className="gc-meta"><span><i/> TOASTMASTERS · TABLE TOPICS</span><span className="gc-edition">2026 EDITION</span></div>
      <div className="gc-titleline"><div><h1>2026: Greatest Hits</h1><p>Reflecting on the Year — Side A</p></div><div className="gc-progress"><small>PROGRESS</small><strong>Track {pad(track.id)} / {pad(TRACKS.length)}</strong></div></div>
      <div className="gc-wod"><span className="gc-wod-label">WOD</span><div><strong>Contemplate</strong> <em>(v.)</em></div><span className="gc-wod-definition">To think deeply or carefully about something.</span></div>
    </header>

    <div className="gc-shortcuts">
      <button className="gc-shortcut" onClick={()=>setSpeakerOpen(true)}><span><small>ON THE MIC</small><strong>{picked||'Pick a speaker →'}</strong></span><span className="gc-round-symbol">⤨</span></button>
      <button className="gc-shortcut" onClick={()=>setBsideOpen(true)}><span><small>THE B-SIDE · DID YOU KNOW?</small><strong>The Birkin Bag · 1984</strong></span><span className="gc-round-symbol">♫</span></button>
    </div>

    <section className={`gc-sleeve gc-phase-${timer.phase}`} aria-label="Current topic card">
      <div className="gc-record" aria-hidden="true"><span>2026</span></div>
      <div className="gc-paper"><div className="gc-paper-header"><span className="gc-track-badge">TRACK {pad(track.id)} / {pad(TRACKS.length)}</span><span className="gc-playing">NOW PLAYING</span><button className="gc-mark" onClick={toggleDone} aria-pressed={done.includes(track.id)}>{done.includes(track.id)?'✓ Done':'□ Mark done'}</button></div>
        <h2>{track.title}</h2>
        <div className="gc-prompt">
          {hidden
          ? <p className="gc-mystery">✦ Your next story awaits. Ready to reveal?</p>
          : <p>“{track.prompt}”</p>}
        </div>
        <footer className="gc-paper-footer"><span>Tip: Try using “Contemplate”</span><button onClick={()=>setHidden(s=>!s)}>{hidden?'Reveal prompt':'Hide prompt'}</button></footer>
      </div>
    </section>
    <nav className="gc-track-nav" aria-label="Topic navigation"><button onClick={()=>changeTrack(trackIndex-1)}>← Previous track</button><span>{track.id} of {TRACKS.length}</span><button onClick={()=>changeTrack(trackIndex+1)}>Next track →</button></nav>

    <section className="gc-timer" aria-label="Speaking timer"><div className="gc-timer-header"><span>SPEAKING TIMER <i/></span><div className="gc-signals"><span className={timer.phase==='green'?'on green':''}>● 1:00</span><span className={timer.phase==='yellow'?'on yellow':''}>● 1:30</span><span className={timer.phase==='red'?'on red':''}>● 2:00</span></div></div>
      <div className="gc-timer-row"><div><strong className={`gc-timer-digits gc-${timer.phase}`}>{clock(timer.seconds)}</strong><small>{timer.phase==='red'?'2:00 reached':timer.phase==='yellow'?'Yellow signal':timer.phase==='green'?'Minimum time met':'GREEN 1:00 · YELLOW 1:30 · RED 2:00'}</small></div><div className="gc-timer-actions"><button className="gc-btn gc-primary" onClick={timer.toggle}>{timer.running?'Ⅱ Pause':timer.seconds?'▶ Resume':'▶ Start'}</button><button className="gc-btn gc-secondary" onClick={timer.reset} aria-label="Reset timer">↻</button></div></div>
    </section>

    <section className="gc-tracks" aria-label="All eight tracks"><div className="gc-tracks-heading"><h2>ALL TRACKS ({TRACKS.length} TOPICS)</h2><button onClick={()=>{if(window.confirm('Clear all completed track marks?'))setDone([]);}}>Reset progress</button></div>
      <div className="gc-track-scroll">{TRACKS.map((t,i)=><button key={t.id} className={`gc-track-tile ${i===trackIndex?'current':''} ${done.includes(t.id)?'finished':''}`} onClick={()=>changeTrack(i)} aria-current={i===trackIndex?'true':undefined}><small>{pad(t.id)}</small><span>{t.title}</span>{done.includes(t.id)&&<b>✓</b>}</button>)}</div>
      <p className="gc-completion">{done.length} completed · {TRACKS.length-done.length} remaining</p>
    </section>
  </div>
  {speakerOpen&&<SpeakerModal names={names} setNames={setNames} picked={picked} setPicked={setPicked} spoken={spoken} setSpoken={setSpoken} onClose={()=>setSpeakerOpen(false)}/>}
  {bsideOpen&&<BSideModal onClose={()=>setBsideOpen(false)}/>}
  </div>;
}

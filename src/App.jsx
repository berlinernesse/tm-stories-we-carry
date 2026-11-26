import React, {useState} from 'react';
import StoriesWeCarry from './pages/StoriesWeCarry.jsx';
import GreatestHits from './pages/GreatestHits.jsx';

export default function App(){
  const [session,setSession]=useState('greatest');
  return <div className="collection-shell">
    <header className="collection-header"><div className="collection-brand">◇ <span>Toastmasters Collection</span></div><nav className="collection-tabs" aria-label="Meeting collection">
      <button className={`collection-tab ${session==='stories'?'is-active':''}`} onClick={()=>setSession('stories')} aria-current={session==='stories'?'page':undefined}><span className="collection-tab-symbol">✿</span><span><small>2026 · REMEMBRANCE</small>Stories We Carry</span></button>
      <button className={`collection-tab ${session==='greatest'?'is-active':''}`} onClick={()=>setSession('greatest')} aria-current={session==='greatest'?'page':undefined}><span className="collection-tab-symbol">✦</span><span><small>2026 · REFLECTING ON THE YEAR</small>Greatest Hits</span></button>
    </nav></header>
    <div hidden={session!=='stories'}><StoriesWeCarry/></div>
    <div hidden={session!=='greatest'}><GreatestHits/></div>
  </div>
}

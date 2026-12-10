import React, {Suspense, lazy, useState} from 'react';
import StoriesWeCarry from './pages/StoriesWeCarry.jsx';
import GreatestHits from './pages/GreatestHits.jsx';
import TreeLoading from './pages/tree/Loading.jsx';
const LightUpTheTree = lazy(() => import('./pages/LightUpTheTree.jsx'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard.jsx'));

export default function App(){
  const [session,setSession]=useState('tree');
  if (window.location.pathname.replace(/\/$/, '') === '/admin') {
    return <Suspense fallback={<main style={{padding:24}}>Loading admin…</main>}><AdminDashboard/></Suspense>;
  }
  return <div className="collection-shell">
    <header className="collection-header"><div className="collection-brand">◇ <span>Toastmasters Collection</span></div><nav className="collection-tabs" aria-label="Meeting collection">
      <button className={`collection-tab ${session==='stories'?'is-active':''}`} onClick={()=>setSession('stories')} aria-current={session==='stories'?'page':undefined}><span className="collection-tab-symbol">✿</span><span><small>2026 · REMEMBRANCE</small>Stories We Carry</span></button>
      <button className={`collection-tab ${session==='greatest'?'is-active':''}`} onClick={()=>setSession('greatest')} aria-current={session==='greatest'?'page':undefined}><span className="collection-tab-symbol">✦</span><span><small>2026 · REFLECTING ON THE YEAR</small>Greatest Hits</span></button>
      <button className={`collection-tab ${session==='tree'?'is-active':''}`} onClick={()=>setSession('tree')} aria-current={session==='tree'?'page':undefined}><span className="collection-tab-symbol">✧</span><span><small>2026 · CHRISTMAS</small>A Festive Reprise</span></button>
    </nav></header>
    <div hidden={session!=='stories'}><StoriesWeCarry/></div>
    <div hidden={session!=='greatest'}><GreatestHits/></div>
    <div hidden={session!=='tree'}><Suspense fallback={<div style={{position:'relative',height:'calc(100vh - 78px)'}}><TreeLoading/></div>}><LightUpTheTree active={session==='tree'}/></Suspense></div>
  </div>
}

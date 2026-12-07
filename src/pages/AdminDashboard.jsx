import React, {useEffect, useState} from 'react';
import {MEETING_ID, supabase} from '../lib/supabase.js';
import useMeetingState from '../hooks/useMeetingState.js';
import '../styles/admin.css';

export default function AdminDashboard() {
  const {meeting, error: meetingError, realtime} = useMeetingState();
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [word, setWord] = useState('');
  const [meaning, setMeaning] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!supabase) { setChecking(false); return; }
    let mounted = true;
    void supabase.auth.getUser().then(({data}) => {
      if (mounted) { setUser(data.user ?? null); setChecking(false); }
    });
    const {data: {subscription}} = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) { setUser(session?.user ?? null); setChecking(false); }
    });
    return () => { mounted = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!supabase || !user) { setAuthorized(false); setCheckingAccess(false); return; }
    setCheckingAccess(true);
    let active = true;
    void supabase.from('meeting_admins').select('user_id')
      .eq('user_id', user.id).maybeSingle().then(({data, error}) => {
        if (active) {
          setAuthorized(Boolean(data) && !error);
          setCheckingAccess(false);
          if (error) setMessage(error.message);
        }
      });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    if (meeting) { setWord(meeting.word_of_the_day); setMeaning(meeting.word_meaning); }
  }, [meeting?.word_of_the_day, meeting?.word_meaning]);

  const signIn = async (event) => {
    event.preventDefault();
    setBusy(true); setMessage('');
    try {
      const {error} = await supabase.auth.signInWithPassword({email, password});
      if (error) throw error;
      setPassword('');
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  };

  const run = async (operation) => {
    setBusy(true); setMessage('');
    try {
      const {error} = await operation();
      if (error) throw error;
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  };

  if (!supabase) return <main className="admin-shell"><h1>Admin setup needed</h1>
    <p>Create <code>.env.local</code> using your Supabase project URL and publishable key.</p>
    <a href="/">Back to presentation</a></main>;

  return <main className="admin-shell">
    <header className="admin-header"><a href="/">← Presentation</a><span>Toastmasters · Christmas 2026</span></header>
    <section className="admin-card">
      <h1>🎄 Grammarian Controls</h1>
      {checking ? <p>Checking session…</p> : !user ? <form onSubmit={signIn} className="admin-form">
        <label>Email<input required type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)}/></label>
        <label>Password<input required type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}/></label>
        <button disabled={busy} type="submit">Sign in</button>
      </form> : checkingAccess ? <p>Checking admin permissions…</p> : !authorized ? <div>
        <p>Signed in, but this account is not an authorized meeting admin.</p>
        <button onClick={() => void supabase.auth.signOut()}>Sign out</button>
      </div> : <>
        <p className="admin-muted">{realtime ? '● Live updates connected' : '○ Connecting to realtime…'}</p>
        <div className="admin-count"><span>Word of the Day uses</span><strong>{meeting?.word_count ?? '—'} / {meeting?.max_words ?? 20}</strong></div>
        <div className="admin-controls">
          <button disabled={busy || !meeting || meeting.word_count <= 0} onClick={() => void run(() => supabase.rpc('adjust_word_count', {p_delta: -1}))}>− Undo</button>
          <button className="admin-primary" disabled={busy || !meeting || meeting.word_count >= meeting.max_words} onClick={() => void run(() => supabase.rpc('adjust_word_count', {p_delta: 1}))}>+ Word used</button>
        </div>
        <form className="admin-form" onSubmit={e => { e.preventDefault(); void run(() => supabase.from('meeting_state').update({word_of_the_day: word.trim(), word_meaning: meaning.trim(), last_action: 'word_changed', updated_at: new Date().toISOString()}).eq('id', MEETING_ID)); }}>
          <label>Word of the Day<input maxLength={80} required value={word} onChange={e => setWord(e.target.value)}/></label>
          <label>Meaning<input maxLength={300} value={meaning} onChange={e => setMeaning(e.target.value)}/></label>
          <button disabled={busy || !meeting} type="submit">Save word</button>
        </form>
        <div className="admin-bottom">
          <button disabled={busy || !meeting} onClick={() => { if (window.confirm('Reset the word count for everyone?')) void run(() => supabase.from('meeting_state').update({word_count: 0, last_action: 'reset', updated_at: new Date().toISOString()}).eq('id', MEETING_ID)); }}>Reset count</button>
          <button onClick={() => void supabase.auth.signOut()}>Sign out</button>
        </div>
      </>}
      {(message || meetingError) && <p role="alert" className="admin-error">{message || meetingError}</p>}
    </section>
  </main>;
}

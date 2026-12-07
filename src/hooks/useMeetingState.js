import {useEffect, useState} from 'react';
import {MEETING_ID, supabase} from '../lib/supabase.js';

export default function useMeetingState() {
  const [meeting, setMeeting] = useState(null);
  const [error, setError] = useState('');
  const [realtime, setRealtime] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const load = async () => {
      const {data, error: requestError} = await supabase
        .from('meeting_state').select('*').eq('id', MEETING_ID).single();
      if (!active) return;
      if (requestError) setError(requestError.message);
      else { setMeeting(data); setError(''); }
    };
    const channel = supabase.channel('meeting-state:' + MEETING_ID)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'meeting_state',
        filter: `id=eq.${MEETING_ID}`,
      }, ({new: changed}) => {
        if (active) { setMeeting(changed); setError(''); }
      })
      .subscribe(status => {
        if (!active) return;
        setRealtime(status === 'SUBSCRIBED');
        if (status === 'SUBSCRIBED') void load();
      });
    void load();
    return () => { active = false; void supabase.removeChannel(channel); };
  }, []);

  return {meeting, error, realtime, enabled: Boolean(supabase)};
}

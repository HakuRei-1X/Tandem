// What you write while a model works. A run says here how it can take a message; the message joins the work and never stops it.
export const STEER_NOTE = '[The user sent this while you were working. Reply to it in your very next message, briefly, before any more tool calls. If it changes the task, follow it; otherwise continue after replying.]\n\n';
const live = new Map();
// take(id, text, images): true when the running turn has the message. It then sends {said:id} where the model has read it.
export function takes(job, take) {
  if (typeof job !== 'string' || !job) return () => {};
  live.set(job, take);
  return () => { if (live.get(job) === take) live.delete(job); };
}
export const tell = (job, id, text, images = []) => live.get(job)?.(id, STEER_NOTE + text, images) === true;

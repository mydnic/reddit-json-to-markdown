// Reddit post JSON (post URL + ".json") -> compact Markdown for LLM agents.
function decode(s) {
  return (s || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

function mediaUrl(m) {
  if (!m || m.status !== 'valid') return null;
  if (m.s && m.s.gif) return decode(m.s.gif);
  if (m.m && m.id) return `https://i.redd.it/${m.id}.${m.m.split('/')[1]}`;
  return m.s && m.s.u ? decode(m.s.u) : null;
}

// Replace inline media refs like ![img](abc123) with real URLs.
function body(text, mm) {
  return decode(text).replace(/!\[(?:img|gif)\]\(([^)\s]+)\)/g, (all, id) => {
    const u = mediaUrl((mm || {})[id]);
    return u ? `![image](${u})` : all;
  });
}

function date(ts) {
  return new Date(ts * 1000).toISOString().slice(0, 16).replace('T', ' ');
}

function postMedia(d) {
  const out = [];
  const mm = d.media_metadata || {};
  for (const item of (d.gallery_data && d.gallery_data.items) || []) {
    const u = mediaUrl(mm[item.media_id]);
    if (u) out.push(item.caption ? `${u} — ${item.caption}` : u);
  }
  const video = (d.secure_media || d.media || {}).reddit_video;
  if (video) out.push(video.fallback_url);
  if (!d.is_self && !d.gallery_data && !video && d.url) out.push(d.url);
  return out;
}

function comments(children, prefix, indent, out) {
  let n = 0;
  for (const c of children || []) {
    const d = c.data;
    if (c.kind === 'more') {
      if (d.count) out.push(`${indent}- [${d.count} more replies not loaded]`);
      continue;
    }
    if (c.kind !== 't1') continue;
    const path = prefix ? `${prefix}.${++n}` : String(++n);
    const score = d.score_hidden ? 'score hidden' : `${d.score} pts`;
    const tags = [d.is_submitter && 'OP', score, d.edited && 'edited'].filter(Boolean).join(' · ');
    out.push(`${indent}- [${path}] u/${d.author} (${tags})`);
    for (const line of body(d.body, d.media_metadata).split('\n')) {
      out.push(line.trim() ? `${indent}  ${line}` : '');
    }
    if (d.replies) comments(d.replies.data.children, path, indent + '  ', out);
  }
}

function redditToMarkdown(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  if (!Array.isArray(data) || !data[0] || !data[0].data || !data[0].data.children[0]) {
    throw new Error('Unexpected format: paste the JSON of a Reddit post page (URL + ".json").');
  }
  const p = data[0].data.children[0].data;
  const out = [
    `# ${decode(p.title)}`,
    '',
    `r/${p.subreddit} · u/${p.author} (OP) · ${p.score} pts (${Math.round(p.upvote_ratio * 100)}% upvoted) · ${p.num_comments} comments · ${date(p.created_utc)} UTC${p.link_flair_text ? ` · flair: ${p.link_flair_text}` : ''}`,
    `URL: https://www.reddit.com${p.permalink}`,
  ];
  const media = postMedia(p);
  if (media.length) out.push('', 'Media/links:', ...media.map((u) => `- ${u}`));
  if (p.selftext) out.push('', body(p.selftext, p.media_metadata));
  out.push('', '## Comments', '', 'Format: `[path] u/author (pts)`. Indentation = reply nesting; [1.2] is the 2nd reply to [1]. OP = post author.', '');
  comments(data[1] && data[1].data.children, '', '', out);
  return out.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}

if (typeof module !== 'undefined') module.exports = { redditToMarkdown };

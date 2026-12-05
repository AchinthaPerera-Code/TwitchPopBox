// Fetches third-party emotes (7TV, BTTV, FFZ) for a channel.
// Runs in the service worker, so host_permissions bypass CORS.
// Result: { [code]: { u: 1x url, u2: 2x url, r?: width/height, z?: zero-width, p: provider } }

// Optional host permissions, requested only when the user turns emotes on.
export const EMOTE_ORIGINS = ['https://gql.twitch.tv/*', 'https://7tv.io/*', 'https://api.betterttv.net/*'];

const TWITCH_WEB_CLIENT_ID = 'kimne78kx3ncx6brgo4mv6wki5h1ko'; // public web client id, used by BTTV/FFZ/7TV too
const BTTV_ZERO_WIDTH = new Set([
  'SoSnowy', 'IceCold', 'SantaHat', 'TopHat', 'ReinDeer', 'CandyCane', 'cvMask', 'cvHazmat',
]);
const TTL = 10 * 60 * 1000;
const cache = new Map(); // channel -> { at, emotes }

async function getJson(url, init) {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

async function twitchUserId(login) {
  const body = await getJson('https://gql.twitch.tv/gql', {
    method: 'POST',
    headers: { 'Client-Id': TWITCH_WEB_CLIENT_ID, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: 'query($login: String!) { user(login: $login) { id } }',
      variables: { login: login.toLowerCase() },
    }),
  });
  const id = body?.data?.user?.id;
  if (!id) throw new Error(`Twitch user not found: ${login}`);
  return id;
}

export function parse7tv(emotes = []) {
  return emotes.flatMap((e) => {
    const host = e?.data?.host;
    if (!e?.name || !host?.url) return [];
    const base = host.url.startsWith('//') ? `https:${host.url}` : host.url;
    const f1 = host.files?.find((f) => f.name?.startsWith('1x'));
    const zeroWidth = Boolean((e.flags ?? 0) & 1) || Boolean((e.data.flags ?? 0) & 256);
    return [[e.name, {
      u: `${base}/1x.webp`,
      u2: `${base}/2x.webp`,
      ...(f1?.width && f1?.height ? { r: f1.width / f1.height } : {}),
      ...(zeroWidth ? { z: 1 } : {}),
      p: '7TV',
    }]];
  });
}

export function parseBttv(emotes = []) {
  return emotes.flatMap((e) => (e?.id && e?.code ? [[e.code, {
    u: `https://cdn.betterttv.net/emote/${e.id}/1x`,
    u2: `https://cdn.betterttv.net/emote/${e.id}/2x`,
    ...(BTTV_ZERO_WIDTH.has(e.code) ? { z: 1 } : {}),
    p: 'BTTV',
  }]] : []));
}

export function parseFfz(emotes = []) {
  return emotes.flatMap((e) => {
    const img = e?.images;
    if (!e?.code || !img?.['1x']) return [];
    return [[e.code, { u: img['1x'], u2: img['2x'] || img['1x'], p: 'FFZ' }]];
  });
}

export async function fetchEmotes(channel) {
  const key = channel.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.emotes;

  const idPromise = twitchUserId(channel);
  const channelReq = (fn) => idPromise.then(fn);

  // Ordered lowest -> highest priority; later sources override same-named emotes.
  const sources = [
    getJson('https://api.betterttv.net/3/cached/frankerfacez/emotes/global').then(parseFfz),
    getJson('https://api.betterttv.net/3/cached/emotes/global').then(parseBttv),
    getJson('https://7tv.io/v3/emote-sets/global').then((s) => parse7tv(s.emotes)),
    channelReq((id) => getJson(`https://api.betterttv.net/3/cached/frankerfacez/users/twitch/${id}`)).then(parseFfz),
    channelReq((id) => getJson(`https://api.betterttv.net/3/cached/users/twitch/${id}`))
      .then((u) => parseBttv([...(u.channelEmotes ?? []), ...(u.sharedEmotes ?? [])])),
    channelReq((id) => getJson(`https://7tv.io/v3/users/twitch/${id}`)).then((u) => parse7tv(u.emote_set?.emotes)),
  ];

  const emotes = {};
  for (const r of await Promise.allSettled(sources)) {
    if (r.status === 'fulfilled') for (const [code, e] of r.value) emotes[code] = e;
    else console.debug('[PopBox] emote source skipped:', r.reason?.message); // e.g. channel not on 7TV
  }
  cache.set(key, { at: Date.now(), emotes });
  return emotes;
}

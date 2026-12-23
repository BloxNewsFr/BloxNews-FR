const ADMIN_DISCORD_IDS = new Set([
  '1503444854410317984', // fn_n0klip
  '775096691240992798',  // neolixx
]);
const STATS_ADMIN_DISCORD_IDS = new Set([
  ...ADMIN_DISCORD_IDS,
  '965365062334308412', // bryanbg
]);

// ── Modérateurs & permissions ─────────────────────────────────────────
// Les modérateurs sont stockés dans Firebase sous
// site_stats/moderators/<discordId>. Les permissions sont vérifiées côté
// Worker : le client ne fait qu'afficher l'interface correspondante.
const MODERATORS_PATH = 'site_stats/moderators';
const MODERATION_REQUESTS_PATH = 'site_stats/moderation_requests';
const SITE_OWNER_DISCORD_IDS = new Set([...STATS_ADMIN_DISCORD_IDS]);
const ALLOWED_SITE_ORIGINS = new Set([
  'https://bloxnewsfr.github.io',
  'https://bloxnews-fr-neolixxdiamond-8739.vercel.app',
  'https://bloxnews.fr',
  'https://www.bloxnews.fr',
]);

function isAllowedSiteOrigin(origin) {
  return ALLOWED_SITE_ORIGINS.has(origin) ||
    /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(String(origin || ''));
}

function isSiteOwner(discordId) {
  return SITE_OWNER_DISCORD_IDS.has(String(discordId || ''));
}
const MODERATOR_PERMISSIONS = Object.freeze([
  'editCards',
  'createCards',
  'deleteCards',
  'moderateComments',
  'manageUpdates',
  'viewStats',
]);
const MODERATOR_PERMISSION_LABELS = Object.freeze({
  editCards: 'Modifier les cards existantes',
  createCards: 'Créer et publier de nouvelles cards',
  deleteCards: 'Demander la suppression de cards (validation du propriétaire)',
  moderateComments: 'Modérer les commentaires (épingler, supprimer)',
  manageUpdates: 'Créer, modifier et demander la suppression des updates',
  viewStats: 'Consulter les statistiques du site',
});

function normalizeModeratorPermissions(value) {
  const input = value && typeof value === 'object' ? value : {};
  const out = {};
  for (const permission of MODERATOR_PERMISSIONS) out[permission] = input[permission] === true;
  return out;
}

async function getModeratorRecord(env, idToken, discordId) {
  if (!/^\d{5,30}$/.test(String(discordId || ''))) return null;
  const record = await firebaseRequest(env, `${MODERATORS_PATH}/${encodeFirebaseKey(discordId)}`, idToken, 'GET');
  if (!record || typeof record !== 'object') return null;
  return {
    ...record,
    id: String(record.id || discordId),
    permissions: normalizeModeratorPermissions(record.permissions),
  };
}

async function getModeratorAccess(env, idToken, user) {
  if (isSiteOwner(user?.id)) {
    const permissions = normalizeModeratorPermissions(
      Object.fromEntries(MODERATOR_PERMISSIONS.map(permission => [permission, true]))
    );
    return {
      isOwner: true,
      isModerator: false,
      permissions,
      record: null,
    };
  }
  const record = await getModeratorRecord(env, idToken, user?.id);
  return {
    isOwner: false,
    isModerator: !!record,
    permissions: record?.permissions || normalizeModeratorPermissions({}),
    record,
  };
}

async function moderatorCan(env, idToken, discordId, permission) {
  if (isSiteOwner(discordId)) return true;
  const record = await getModeratorRecord(env, idToken, discordId);
  return record?.permissions?.[permission] === true;
}

function publicModeratorRecord(record) {
  if (!record) return null;
  return {
    id: String(record.id || ''),
    username: String(record.username || 'Modérateur').slice(0, 80),
    avatar: typeof record.avatar === 'string' ? record.avatar.slice(0, 500) : '',
    permissions: normalizeModeratorPermissions(record.permissions),
    addedAt: Number(record.addedAt) || 0,
    updatedAt: Number(record.updatedAt) || 0,
    addedBy: String(record.addedBy || '').slice(0, 30),
  };
}

async function listModerators(env, idToken) {
  const raw = await firebaseRequest(env, MODERATORS_PATH, idToken, 'GET') || {};
  return Object.entries(raw)
    .map(([id, record]) => publicModeratorRecord({ ...record, id: record?.id || id }))
    .filter(Boolean)
    .sort((a, b) => b.addedAt - a.addedAt);
}

async function performModerationDeletion(env, idToken, request) {
  const kind = request?.target?.kind;
  const targetId = String(request?.target?.id || '');
  if (kind === 'custom') {
    if (!/^cc_[a-zA-Z0-9_-]{1,80}$/.test(targetId)) throw new Error('Carte invalide.');
    const cards = await firebaseRequest(env, 'custom_cards', idToken, 'GET');
    const entries = Object.entries(cards || {}).filter(([, card]) => card?.id === targetId);
    if (!entries.length) throw new Error('Carte introuvable.');
    await Promise.all(entries.map(([key]) => firebaseRequest(env, `custom_cards/${encodeFirebaseKey(key)}`, idToken, 'DELETE')));
    return;
  }
  if (kind === 'static') {
    if (typeof targetId !== 'string' || targetId.length > 120 || !/^[a-zA-Z0-9_-]+$/.test(targetId)) {
      throw new Error('Identifiant de carte invalide.');
    }
    const current = await firebaseRequest(env, 'deleted_static_ids', idToken, 'GET');
    const ids = Array.isArray(current) ? current : [];
    if (!ids.includes(targetId)) ids.push(targetId);
    await firebaseRequest(env, 'deleted_static_ids', idToken, 'PUT', ids);
    try {
      await firebaseRequest(env, `deleted_static_meta/${encodeFirebaseKey(targetId)}`, idToken, 'PUT', { at: Date.now() });
    } catch (error) {
      console.warn('deleted_static_meta write skipped:', error?.message || error);
    }
    return;
  }
  if (kind === 'update') {
    if (!/^upd_[a-zA-Z0-9_-]{1,80}$/.test(targetId)) throw new Error('Identifiant d’update invalide.');
    await Promise.all([
      firebaseRequest(env, `updates/${encodeURIComponent(targetId)}`, idToken, 'DELETE'),
      firebaseRequest(env, `update_comments/${encodeURIComponent(targetId)}`, idToken, 'DELETE'),
    ]);
    return;
  }
  throw new Error('Type de suppression inconnu.');
}

async function notifyModerationRequest(env, idToken, request) {
  const requester = String(request?.requester?.username || 'Un modérateur');
  const title = String(request?.target?.title || 'une card');
  const url = `${DISCORD_SITE}/neo_bulletin.html?moderation=${encodeURIComponent(request.id)}`;
  await sendPushBestEffort(env, idToken, {
    title: '🗑️ Demande de suppression',
    body: `${requester} demande à supprimer « ${title} ». Ouvre l’application pour confirmer ou refuser.`.slice(0, 500),
    url,
  }, { audience: 'owners' });
  const embed = discordEmbed({
    type: 'moderation',
    title: `Suppression demandée : ${title}`,
    description: `**${requester}** demande la suppression de « ${title} ».\n\n${request.reason ? `Motif : ${request.reason}` : 'Aucun motif fourni.'}`,
    url,
  });
  await Promise.all([...SITE_OWNER_DISCORD_IDS].map(async ownerId => {
    try {
      await sendDiscordDm(env, ownerId, embed);
    } catch (error) {
      console.error(`Moderation DM failed for ${ownerId}:`, error?.message || error);
    }
  }));
}

async function notifyModerationResult(env, request, decision, resolverName) {
  const recipientId = String(request?.requester?.id || '');
  if (!/^\d{5,30}$/.test(recipientId)) return;
  const approved = decision === 'approve';
  const embed = discordEmbed({
    type: 'moderationResult',
    title: approved ? '✅ Suppression approuvée' : '❌ Suppression refusée',
    description: `Ta demande de suppression de « ${String(request?.target?.title || 'une card')} » a été ${approved ? 'approuvée' : 'refusée'}${resolverName ? ` par ${resolverName}` : ''}.`,
    url: `${DISCORD_SITE}/neo_bulletin.html`,
  });
  try {
    await sendDiscordDm(env, recipientId, embed);
  } catch (error) {
    console.error('Moderation result DM failed:', error?.message || error);
  }
}

async function handleModerationAction(env, input, idToken, user, access) {
  const action = input?.action;

  if (action === 'getModeratorAccess') {
    let recentRequests = [];
    if (!access.isOwner) {
      const requests = await firebaseRequest(env, MODERATION_REQUESTS_PATH, idToken, 'GET') || {};
      recentRequests = Object.entries(requests)
        .map(([id, request]) => ({ ...request, id: request?.id || id }))
        .filter(request => request?.requester?.id === String(user.id))
        .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
        .slice(0, 8);
    }
    return {
      ok: true,
      isOwner: access.isOwner,
      isModerator: access.isModerator,
      permissions: access.permissions,
      labels: MODERATOR_PERMISSION_LABELS,
      profile: publicModeratorRecord(access.record),
      recentRequests,
    };
  }

  if (!access.isOwner && !access.isModerator) {
    throw new Error('Ton compte n’a pas accès à la modération.');
  }

  if (action === 'listModerators') {
    if (!access.isOwner) throw new Error('Réservé au propriétaire du site.');
    return { ok: true, moderators: await listModerators(env, idToken) };
  }

  if (action === 'saveModerator') {
    if (!access.isOwner) throw new Error('Réservé au propriétaire du site.');
    const id = String(input.moderatorId || '');
    if (!/^\d{5,30}$/.test(id)) throw new Error('Identifiant Discord invalide.');
    if (id === String(user.id)) throw new Error('Tu es déjà propriétaire du site.');
    const previous = await getModeratorRecord(env, idToken, id);
    const permissions = normalizeModeratorPermissions(input.permissions);
    if (!Object.values(permissions).some(Boolean)) throw new Error('Sélectionne au moins une permission.');
    const record = {
      id,
      username: String(input.username || previous?.username || 'Modérateur').slice(0, 80),
      avatar: String(input.avatar || previous?.avatar || '').slice(0, 500),
      permissions,
      addedBy: previous?.addedBy || String(user.id),
      addedAt: previous?.addedAt || Date.now(),
      updatedAt: Date.now(),
    };
    await firebaseRequest(env, `${MODERATORS_PATH}/${encodeFirebaseKey(id)}`, idToken, 'PUT', record);
    return { ok: true, moderator: publicModeratorRecord(record) };
  }

  if (action === 'removeModerator') {
    if (!access.isOwner) throw new Error('Réservé au propriétaire du site.');
    const id = String(input.moderatorId || '');
    if (!/^\d{5,30}$/.test(id)) throw new Error('Identifiant Discord invalide.');
    await firebaseRequest(env, `${MODERATORS_PATH}/${encodeFirebaseKey(id)}`, idToken, 'DELETE');
    return { ok: true };
  }

  if (action === 'requestCardDeletion') {
    if (!access.isOwner && access.permissions.deleteCards !== true) {
      throw new Error('Tu n’as pas la permission de demander une suppression.');
    }
    const kind = String(input.kind || '');
    const targetId = String(input.targetId || '');
    const title = String(input.title || 'Card sans titre').slice(0, 200);
    const reason = String(input.reason || '').slice(0, 500);
    if (!['custom', 'static', 'update'].includes(kind)) throw new Error('Type de cible invalide.');
    if (kind === 'custom' && !/^cc_[a-zA-Z0-9_-]{1,80}$/.test(targetId)) throw new Error('Carte invalide.');
    if (kind === 'static' && (targetId.length > 120 || !/^[a-zA-Z0-9_-]+$/.test(targetId))) throw new Error('Carte invalide.');
    if (kind === 'update' && !/^upd_[a-zA-Z0-9_-]{1,80}$/.test(targetId)) throw new Error('Update invalide.');

    const requests = await firebaseRequest(env, MODERATION_REQUESTS_PATH, idToken, 'GET') || {};
    const ownPending = Object.entries(requests)
      .map(([id, request]) => ({ ...request, id: request?.id || id }))
      .filter(request => request?.status === 'pending' &&
        request?.requester?.id === String(user.id) &&
        request?.target?.kind === kind &&
        request?.target?.id === targetId);
    if (ownPending.length) {
      return { ok: true, duplicate: true, request: ownPending[0] };
    }
    const totalPending = Object.values(requests).filter(request => request?.status === 'pending').length;
    if (totalPending >= 40) throw new Error('Trop de demandes en attente. Réessaie plus tard.');

    const now = Date.now();
    const request = {
      id: `req_${now.toString(36)}_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`,
      status: 'pending',
      target: { kind, id: targetId, title },
      reason,
      requester: {
        id: String(user.id),
        username: String(user.global_name || user.username || 'Modérateur').slice(0, 80),
        discordUsername: String(user.username || '').slice(0, 80),
        avatar: discordAvatarUrl(user),
      },
      createdAt: now,
      updatedAt: now,
    };
    await firebaseRequest(env, `${MODERATION_REQUESTS_PATH}/${encodeFirebaseKey(request.id)}`, idToken, 'PUT', request);
    await notifyModerationRequest(env, idToken, request);
    return { ok: true, request };
  }

  if (action === 'listModerationRequests') {
    if (!access.isOwner) throw new Error('Réservé au propriétaire du site.');
    const requests = await firebaseRequest(env, MODERATION_REQUESTS_PATH, idToken, 'GET') || {};
    const list = Object.entries(requests)
      .map(([id, request]) => ({ ...request, id: request?.id || id }))
      .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    return {
      ok: true,
      pending: list.filter(request => request?.status === 'pending'),
      resolved: list.filter(request => request?.status !== 'pending').slice(0, 30),
    };
  }

  if (action === 'resolveModerationRequest') {
    if (!access.isOwner) throw new Error('Réservé au propriétaire du site.');
    const requestId = String(input.requestId || '');
    const decision = input.decision === 'approve' ? 'approve' : input.decision === 'reject' ? 'reject' : '';
    if (!/^req_[a-zA-Z0-9_-]{20,80}$/.test(requestId) || !decision) throw new Error('Demande invalide.');
    const path = `${MODERATION_REQUESTS_PATH}/${encodeFirebaseKey(requestId)}`;
    const request = await firebaseRequest(env, path, idToken, 'GET');
    if (!request) throw new Error('Demande introuvable.');
    if (request.status !== 'pending') throw new Error('Cette demande a déjà été traitée.');
    if (decision === 'approve') {
      await performModerationDeletion(env, idToken, request);
    }
    const resolved = {
      ...request,
      status: decision === 'approve' ? 'approved' : 'rejected',
      resolvedAt: Date.now(),
      resolvedBy: {
        id: String(user.id),
        username: String(user.global_name || user.username || 'Propriétaire').slice(0, 80),
      },
    };
    await firebaseRequest(env, path, idToken, 'PUT', resolved);
    await notifyModerationResult(env, request, decision, resolved.resolvedBy.username);
    return { ok: true, request: resolved };
  }

  throw new Error('Action de modération inconnue.');
}

const CARD_COMMENT_REACTIONS = new Set(['❤️', '😂', '😮', '🔥', '👍', '💀']);
const CARD_COMMENT_IGNORED_FIELDS = new Set(['author', 'timestamp']);

function cleanCommentText(value, maxLength) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function sanitizeCardCommentReply(value) {
  const reply = value && typeof value === 'object' ? value : {};
  const id = String(reply.id || '');
  if (!/^[a-zA-Z0-9_-]{6,80}$/.test(id)) throw new Error('Réponse invalide.');
  // Les anciennes réponses peuvent ne pas contenir d'identifiant Discord.
  // On les conserve telles quelles ; la validation stricte de l'auteur est
  // appliquée uniquement aux nouvelles réponses dans setCardComments.
  const userId = /^\d{5,30}$/.test(String(reply.userId || '')) ? String(reply.userId) : '';
  const text = cleanCommentText(reply.text, 1000);
  const images = Array.isArray(reply.images)
    ? reply.images.filter(image => typeof image === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(image)).slice(0, 4)
    : [];
  if (!text && !images.length) throw new Error('Réponse vide.');
  const time = cleanCommentText(reply.time, 40) || new Date().toISOString();
  return {
    id,
    userId,
    username: cleanCommentText(reply.username, 80),
    discordUsername: cleanCommentText(reply.discordUsername, 80),
    avatar: cleanCommentText(reply.avatar, 500),
    text,
    images,
    time,
    timestamp: Number(reply.timestamp) || Date.parse(time) || Date.now(),
    likes: Math.max(0, Math.min(1_000_000, Math.floor(Number(reply.likes) || 0))),
    author: cleanCommentText(reply.author || reply.username, 80),
  };
}

function sanitizeCardComment(value) {
  const comment = value && typeof value === 'object' ? value : {};
  const id = String(comment.id || '');
  if (!/^[a-zA-Z0-9_-]{6,80}$/.test(id)) throw new Error('Commentaire invalide.');
  const userId = /^\d{5,30}$/.test(String(comment.userId || '')) ? String(comment.userId) : '';
  const images = Array.isArray(comment.images)
    ? comment.images.filter(image => typeof image === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(image)).slice(0, 4)
    : [];
  const text = cleanCommentText(comment.text, 1000);
  if (!text && !images.length) throw new Error('Commentaire vide.');
  const replies = Array.isArray(comment.replies) ? comment.replies.slice(0, 100).map(sanitizeCardCommentReply) : [];
  const reactions = {};
  if (comment.reactions && typeof comment.reactions === 'object') {
    for (const emoji of CARD_COMMENT_REACTIONS) {
      const count = Math.max(0, Math.min(1_000_000, Math.floor(Number(comment.reactions[emoji]) || 0)));
      if (count) reactions[emoji] = count;
    }
  }
  const time = cleanCommentText(comment.time, 40) || new Date().toISOString();
  return {
    id,
    userId,
    username: cleanCommentText(comment.username, 80),
    discordUsername: cleanCommentText(comment.discordUsername, 80),
    avatar: cleanCommentText(comment.avatar, 500),
    text,
    images,
    time,
    timestamp: Number(comment.timestamp) || Date.parse(time) || Date.now(),
    likes: Math.max(0, Math.min(1_000_000, Math.floor(Number(comment.likes) || 0))),
    pinned: comment.pinned === true,
    reactions,
    replies,
    author: cleanCommentText(comment.author || comment.username, 80),
  };
}

function normalizedCardCommentEntries(raw) {
  const entries = [];
  if (Array.isArray(raw)) {
    raw.forEach((comment, index) => {
      if (!comment || typeof comment !== 'object') return;
      try { entries.push({ key: String(index), comment: sanitizeCardComment(comment) }); } catch (_) {}
    });
    return entries;
  }
  if (raw && typeof raw === 'object') {
    for (const [key, comment] of Object.entries(raw)) {
      if (!comment || typeof comment !== 'object') continue;
      try { entries.push({ key, comment: sanitizeCardComment(comment) }); } catch (_) {}
    }
  }
  return entries;
}

function cardCommentStorageKey() {
  const inverseTime = String(9999999999999 - Date.now()).padStart(13, '0');
  const randomSuffix = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
  return `${inverseTime}${randomSuffix}`;
}

function cardCommentComparable(comment) {
  const out = {};
  for (const [key, value] of Object.entries(comment)) {
    if (CARD_COMMENT_IGNORED_FIELDS.has(key)) continue;
    out[key] = key === 'replies'
      ? value.map(reply => {
          const copy = {};
          for (const [replyKey, replyValue] of Object.entries(reply)) {
            if (CARD_COMMENT_IGNORED_FIELDS.has(replyKey)) continue;
            copy[replyKey] = replyValue;
          }
          return copy;
        })
      : value;
  }
  return out;
}

function assertReactionDelta(before = {}, after = {}) {
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
  for (const key of keys) {
    const delta = Math.floor(Number(after?.[key]) || 0) - Math.floor(Number(before?.[key]) || 0);
    if (delta < -1 || delta > 1) throw new Error('Réaction invalide.');
  }
}

function assertCardCommentMutationAllowed(before, after, { canEdit, isModerator, viewerId }) {
  if (String(before.userId) !== String(after.userId)) {
    throw new Error('L’auteur d’un commentaire ne peut pas être modifié.');
  }

  if (!canEdit) {
    const beforeComparable = cardCommentComparable(before);
    const afterComparable = cardCommentComparable(after);

    const beforeLikes = Number(beforeComparable.likes) || 0;
    const afterLikes = Number(afterComparable.likes) || 0;
    if (Math.abs(afterLikes - beforeLikes) > 1) throw new Error('Like invalide.');
    delete beforeComparable.likes;
    delete afterComparable.likes;

    assertReactionDelta(beforeComparable.reactions, afterComparable.reactions);
    delete beforeComparable.reactions;
    delete afterComparable.reactions;

    const beforeReplies = new Map((beforeComparable.replies || []).map(reply => [reply.id, reply]));
    const afterReplies = new Map((afterComparable.replies || []).map(reply => [reply.id, reply]));
    delete beforeComparable.replies;
    delete afterComparable.replies;

    // Tout autre champ (texte, images, épinglage, pseudo…) est protégé.
    if (!isModerator && JSON.stringify(beforeComparable) !== JSON.stringify(afterComparable)) {
      throw new Error('Tu ne peux pas modifier le commentaire d’un autre membre.');
    }

    for (const [id, reply] of afterReplies) {
      const previous = beforeReplies.get(id);
      if (!previous) {
        if (String(reply.userId) !== String(viewerId) && !isModerator) {
          throw new Error('Tu ne peux pas répondre au nom d’un autre membre.');
        }
        continue;
      }
      if (String(previous.userId) !== String(reply.userId)) {
        throw new Error('L’auteur d’une réponse ne peut pas être modifié.');
      }
      const previousComparable = { ...previous };
      const nextComparable = { ...reply };
      const previousLikes = Number(previousComparable.likes) || 0;
      const nextLikes = Number(nextComparable.likes) || 0;
      if (Math.abs(nextLikes - previousLikes) > 1) throw new Error('Like de réponse invalide.');
      delete previousComparable.likes;
      delete nextComparable.likes;
      if (JSON.stringify(previousComparable) !== JSON.stringify(nextComparable) &&
          String(previous.userId) !== String(viewerId) && !isModerator) {
        throw new Error('Tu ne peux pas modifier la réponse d’un autre membre.');
      }
    }

    for (const [id, reply] of beforeReplies) {
      if (afterReplies.has(id)) continue;
      if (String(reply.userId) !== String(viewerId) && !isModerator) {
        throw new Error('Tu ne peux pas supprimer la réponse d’un autre membre.');
      }
    }
  }
}

const MAX_REQUEST_BYTES = 3_500_000;
const MAX_SINGLE_FILE_BYTES = 2_000_000; // limite réelle Workers = 100 Mo ; marge confortable
const GITHUB_ALLOWED_PREFIXES = [
  /^\/?\d{3}\//,
  /^\/?index\.html$/,
  /^\/?archives\.html$/,
  /^\/?sources\.json$/,
  /^\/?shared\/page-scripts\/home\/bulletin-catalog\.js$/,
  /^\/?shared\/page-scripts\/archives\/archive-list\.js$/,
];
const GITHUB_MAX_FILES = 30;
let cachedFirebaseAuth = { token: '', expiresAt: 0, pending: null };
let cachedFcmAuth = { token: '', expiresAt: 0, pending: null };

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

async function firebaseRequest(env, path, token, method, body) {
  const base = env.FIREBASE_DATABASE_URL.replace(/\/$/, '');
  const response = await fetch(`${base}/${path}.json?auth=${encodeURIComponent(token)}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const errorMsg = result?.error || `Firebase error ${response.status}`;
    const fullLog = `[Firebase Error] Path: ${path} | Method: ${method} | Error: ${errorMsg}`;
    console.error(fullLog);
    const err = new Error(errorMsg);
    err.path = path;
    err.status = response.status;
    throw err;
  }
  return result;
}

const DISCORD_API = 'https://discord.com/api/v10';
// Le site est servi depuis GitHub Pages (bloxnewsfr.github.io/BloxNews-FR).
// On normalise les liens pour que les notifications et annonces Discord
// pointent sur le bon hébergement sans rediriger vers bloxnews.fr.
const SITE_ORIGIN = 'https://bloxnewsfr.github.io/BloxNews-FR';
const SITE_HOST = 'bloxnewsfr.github.io';
const SITE_BASE_PATH = '/BloxNews-FR';
const KNOWN_SITE_HOSTS = new Set([
  'bloxnews.fr',
  'www.bloxnews.fr',
  'bloxnewsfr.github.io',
  'bloxnews-fr-neolixxdiamond-8739.vercel.app',
]);

function normalizeSiteUrl(value, fallbackPath = 'index.html') {
  const fallback = `${SITE_ORIGIN}/${String(fallbackPath || 'index.html').replace(/^\/+/, '')}`;
  if (typeof value !== 'string' || !value.trim()) return fallback;
  try {
    const url = new URL(value, `${SITE_ORIGIN}/`);
    if (url.protocol !== 'https:' || !KNOWN_SITE_HOSTS.has(url.hostname.toLowerCase())) return fallback;
    const host = url.hostname.toLowerCase();
    if (host === 'bloxnews.fr' || host === 'www.bloxnews.fr') {
      url.hostname = SITE_HOST;
      const path = url.pathname.replace(/^\/+/, '');
      if (path !== SITE_BASE_PATH.slice(1) && !path.startsWith(SITE_BASE_PATH.slice(1) + '/')) {
        url.pathname = `${SITE_BASE_PATH}/${path}`;
      } else {
        url.pathname = `/${path}`;
      }
    } else if (host === 'bloxnewsfr.github.io') {
      if (url.pathname !== SITE_BASE_PATH && !url.pathname.startsWith(SITE_BASE_PATH + '/')) {
        url.pathname = SITE_BASE_PATH + (url.pathname.startsWith('/') ? url.pathname : '/' + url.pathname);
      }
    }
    return url.href;
  } catch {
    return fallback;
  }
}

const DISCORD_SITE = SITE_ORIGIN;
const DISCORD_QUEUE_PATH = 'site_stats/discord_auth/announcement_dm_queue';
const DISCORD_SUBSCRIPTIONS_PATH = 'site_stats/discord_auth/announcement_dm_subscriptions';

async function discordApi(env, path, body) {
  if (!env.DISCORD_BOT_TOKEN) throw new Error('Le jeton du bot Discord manque dans les secrets Cloudflare.');
  const response = await fetch(`${DISCORD_API}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.message || `Discord a refusé l’envoi (${response.status}).`);
    error.status = response.status;
    error.code = Number(result.code) || 0;
    error.retryAfter = Number(result.retry_after) || 0;
    throw error;
  }
  return result;
}

function discordEmbed(event) {
  const isBulletin = event.type === 'bulletin';
  const isCard = event.type === 'card';
  const isReply = event.type === 'reply';
  const isWelcome = event.type === 'welcome';
  const isModeration = event.type === 'moderation';
  const isModerationResult = event.type === 'moderationResult';
  const url = normalizeSiteUrl(event.url);
  const cleanText = (value, limit) => String(value || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, limit);
  let title = cleanText(event.title, 220);
  let description = cleanText(event.description, 1000);
  let color = isBulletin ? 0x3978e8 : isCard ? 0xe94b5a : isModeration ? 0xff9f1c : isModerationResult ? 0x35c46a : 0x5865f2;

  if (isModeration) {
    title = cleanText(event.title, 220) || '🗑️ Demande de suppression';
    description = cleanText(event.description, 1200) || 'Un modérateur demande la suppression d’une card.';
  } else if (isModerationResult) {
    title = cleanText(event.title, 220) || 'Demande de suppression traitée';
    description = cleanText(event.description, 1000) || 'Ta demande de suppression a été traitée.';
    if (title.startsWith('❌')) color = 0xe94b5a;
  } else if (isWelcome) {
    title = '🔔 Annonces BloxNews activées';
    const username = cleanText(event.username, 80);
    description = `Salut${username ? ` ${username}` : ''} !\n\nJe t’enverrai ici les nouvelles cards et les nouveaux bulletins. Tu peux arrêter les MP à tout moment dans les paramètres de ton profil.`;
  } else if (isReply) {
    title = 'Tu as reçu une réponse';
    const authorName = cleanText(event.authorName || 'Un membre', 80);
    const excerpt = cleanText(event.excerpt, 500);
    description = `**${authorName}** a répondu à ton commentaire${excerpt ? ` :\n> ${excerpt}` : '.'}`;
  } else if (isBulletin) {
    const number = /^\d{3}$/.test(String(event.number || '')) ? ` #${event.number}` : '';
    title = `📰 Le Blox Bulletin${number} est en ligne !`;
    description = '**Une nouvelle édition à découvrir !**\n\nLes dernières actus et nouveautés de Blox Fruits t’attendent dans ce numéro.\n\n↗ Clique sur le titre pour le lire.';
  } else if (isCard) {
    const cardTitle = cleanText(event.title, 190) || 'Une nouvelle card';
    const excerpt = cleanText(event.description, 700);
    title = `✨ ${cardTitle}`.slice(0, 240);
    description = `**Nouvelle card publiée sur BloxNews FR**\n\n${excerpt || 'Une nouvelle info Blox Fruits vient de paraître.'}\n\n↗ Clique sur le titre pour découvrir les détails.`;
  } else {
    if (!title) title = isBulletin ? 'Nouveau bulletin' : 'Nouvelle card';
    if (!description) description = 'Une nouveauté vient d’être publiée.';
  }

  const embed = {
    color,
    title,
    description: description.slice(0, 4000),
    url: isWelcome ? `${DISCORD_SITE}/index.html` : url,
    author: { name: 'BloxNews FR', url: DISCORD_SITE },
    thumbnail: { url: `${DISCORD_SITE}/shared/logo.png` },
    footer: { text: 'L’actualité Blox Fruits, en français' },
    timestamp: new Date().toISOString(),
  };
  if (isReply) embed.fields = [{ name: '💬 Discussion', value: cleanText(event.title || 'BloxNews FR', 120) }];
  return embed;
}

async function sendDiscordDm(env, recipientId, embed) {
  if (!/^\d{5,30}$/.test(String(recipientId))) throw new Error('Identifiant Discord invalide.');
  const channel = await discordApi(env, '/users/@me/channels', { recipient_id: String(recipientId) });
  if (!/^\d{5,30}$/.test(String(channel.id || ''))) throw new Error('Discord n’a pas créé le MP.');
  await discordApi(env, `/channels/${channel.id}/messages`, {
    embeds: [embed], allowed_mentions: { parse: [] },
  });
}

async function queueDiscordAnnouncement(env, event, idToken) {
  if (typeof event.eventId !== 'string' || !event.eventId || event.eventId.length > 180) {
    throw new Error('Identifiant d’annonce Discord invalide.');
  }
  const key = encodeFirebaseKey(event.eventId);
  const jobPath = `${DISCORD_QUEUE_PATH}/${key}`;
  const existing = await firebaseRequest(env, jobPath, idToken, 'GET');
  if (existing) return { sent: true, duplicate: true, queued: existing.status !== 'done' };

  const subscriptions = await firebaseRequest(env, DISCORD_SUBSCRIPTIONS_PATH, idToken, 'GET') || {};
  // Les propriétaires reçoivent toujours l'annonce en MP, même s'ils ne se
  // sont jamais abonnés depuis les paramètres du profil.
  const recipientIds = [...new Set([
    ...Object.entries(subscriptions)
      .filter(([id, record]) => /^\d{5,30}$/.test(id) && record?.enabled === true)
      .map(([id]) => id),
    ...SITE_OWNER_DISCORD_IDS,
  ])].slice(0, 500);
  const job = {
    event: {
      type: event.type,
      eventId: event.eventId,
      number: event.number || '',
      title: String(event.title || '').slice(0, 240),
      description: String(event.description || '').slice(0, 1000),
      url: typeof event.url === 'string' ? event.url.slice(0, 500) : '',
    },
    recipientIds,
    cursor: 0,
    channelSent: false,
    status: 'pending',
    createdAt: Date.now(),
  };
  await firebaseRequest(env, jobPath, idToken, 'PUT', job);
  return { sent: true, queued: true, recipientCount: recipientIds.length };
}

async function notifyDiscordBot(env, event) {
  if (!env.DISCORD_BOT_TOKEN) return { sent: false, skipped: true };
  if (event.type === 'welcome' || event.type === 'reply') {
    await sendDiscordDm(env, event.recipientId, discordEmbed(event));
    return { sent: true };
  }
  if (!['card', 'bulletin'].includes(event.type)) throw new Error('Type de notification Discord inconnu.');
  // Les MP ne doivent pas dépendre de la configuration du salon : on met
  // toujours l'annonce en file d'attente, le salon est envoyé par le cron.
  const idToken = await firebaseToken(env);
  return queueDiscordAnnouncement(env, event, idToken);
}

async function processDiscordAnnouncementQueue(env) {
  const idToken = await firebaseToken(env);
  const jobs = await firebaseRequest(env, DISCORD_QUEUE_PATH, idToken, 'GET') || {};
  const entries = Object.entries(jobs);
  const jobEntry = entries
    .filter(([, job]) => job?.status === 'pending')
    .sort((a, b) => Number(a[1].createdAt || 0) - Number(b[1].createdAt || 0))[0];

  if (!jobEntry) {
    const expired = entries.find(([, job]) => job?.status === 'done' && Date.now() - Number(job.completedAt || job.createdAt || 0) > 30 * 86400_000);
    if (expired) await firebaseRequest(env, `${DISCORD_QUEUE_PATH}/${encodeFirebaseKey(expired[0])}`, idToken, 'DELETE');
    return;
  }

  const [key, job] = jobEntry;
  const jobPath = `${DISCORD_QUEUE_PATH}/${encodeFirebaseKey(key)}`;
  let cursor = Math.max(0, Number(job.cursor) || 0);
  let channelSent = job.channelSent === true;
  if (!channelSent) {
    const channelId = job.event?.type === 'bulletin' ? env.DISCORD_BULLETIN_CHANNEL_ID : env.DISCORD_CARD_CHANNEL_ID;
    if (!/^\d{5,30}$/.test(String(channelId || ''))) {
      // Salon non configuré : on n'annule pas les MP pour autant.
      console.warn('Discord channel ID missing, skipping channel announcement. DMs will still be sent.');
      channelSent = true;
    } else {
      try {
        await discordApi(env, `/channels/${channelId}/messages`, {
          embeds: [discordEmbed(job.event || {})], allowed_mentions: { parse: [] },
        });
        channelSent = true;
      } catch (error) {
        // 401 (token invalide), 429 et 5xx : on réessaie plus tard. Une erreur
        // de permission sur le salon (403/404) ne doit pas empêcher les MP.
        if (error.status === 401 || error.status === 429 || !error.status || error.status >= 500) throw error;
        console.error('Discord channel announcement failed:', error.message);
        channelSent = true;
      }
    }
  }

  const subscriptions = await firebaseRequest(env, DISCORD_SUBSCRIPTIONS_PATH, idToken, 'GET') || {};
  const recipientIds = Array.isArray(job.recipientIds) ? job.recipientIds : [];
  const batchEnd = Math.min(recipientIds.length, cursor + 12);
  const embed = discordEmbed(job.event || {});
  let lastError = job.lastError || null;
  while (cursor < batchEnd) {
    const recipientId = String(recipientIds[cursor]);
    if (subscriptions[recipientId]?.enabled === true || SITE_OWNER_DISCORD_IDS.has(recipientId)) {
      try {
        await sendDiscordDm(env, recipientId, embed);
      } catch (error) {
        if (error.status === 429 || !error.status || error.status >= 500) {
          await firebaseRequest(env, jobPath, idToken, 'PATCH', { cursor, channelSent, lastAttemptAt: Date.now(), lastError });
          throw error;
        }
        // Le code 50007 signifie que l'utilisateur refuse les MP du bot
        // (ou ne partage aucun serveur avec lui). On le remonte pour le
        // diagnostic plutôt que de le perdre dans les logs.
        lastError = {
          at: Date.now(),
          recipientId,
          code: Number(error.code) || Number(error.status) || 0,
          message: String(error.message || '').slice(0, 200),
          hint: Number(error.code) === 50007
            ? 'Ce compte refuse les MP du bot ou ne partage aucun serveur avec lui.'
            : '',
        };
        console.error(`Announcement DM failed for ${recipientId} (${error.code || error.status || '?'}):`, error.message);
      }
    }
    cursor += 1;
  }

  const complete = cursor >= recipientIds.length;
  await firebaseRequest(env, jobPath, idToken, 'PATCH', {
    cursor,
    channelSent,
    status: complete ? 'done' : 'pending',
    ...(complete ? { completedAt: Date.now() } : {}),
    lastAttemptAt: Date.now(),
    lastError,
  });
}

async function notifyDiscordBestEffort(env, event) {
  try { return await notifyDiscordBot(env, event); }
  catch (error) {
    console.error('Discord notification failure:', error?.message || error);
    return { sent: false, error: error?.message || 'Échec de la notification Discord.' };
  }
}

async function firebaseToken(env) {
  if (cachedFirebaseAuth.token && cachedFirebaseAuth.expiresAt > Date.now() + 60_000) return cachedFirebaseAuth.token;
  if (cachedFirebaseAuth.pending) return cachedFirebaseAuth.pending;
  cachedFirebaseAuth.pending = (async () => {
    const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(env.FIREBASE_API_KEY)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: env.FIREBASE_EDITOR_EMAIL, password: env.FIREBASE_EDITOR_PASSWORD, returnSecureToken: true }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.idToken || result.localId !== env.FIREBASE_EDITOR_UID) {
      throw new Error('Le compte technique Firebase du relais est mal configuré.');
    }
    cachedFirebaseAuth = {
      token: result.idToken,
      expiresAt: Date.now() + Math.max(60, Number(result.expiresIn) || 3600) * 1000,
      pending: null,
    };
    return result.idToken;
  })();
  try { return await cachedFirebaseAuth.pending; }
  finally { cachedFirebaseAuth.pending = null; }
}

function base64UrlBytes(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlJson(value) {
  return base64UrlBytes(new TextEncoder().encode(JSON.stringify(value)));
}

function decodeBase64Url(value) {
  const normalized = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
  return Uint8Array.from(atob(padded), char => char.charCodeAt(0));
}

async function derivePushTokenKey(env, salt, usages) {
  if (!env.FIREBASE_EDITOR_PASSWORD) throw new Error('Le secret Firebase du Worker est manquant.');
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.FIREBASE_EDITOR_PASSWORD), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', salt, info: new TextEncoder().encode('bloxnews-fcm-token-v1'), hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    usages,
  );
}

async function encryptPushToken(env, token) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derivePushTokenKey(env, salt, ['encrypt']);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(token));
  return { v: 1, salt: base64UrlBytes(salt), iv: base64UrlBytes(iv), ciphertext: base64UrlBytes(new Uint8Array(ciphertext)) };
}

async function decryptPushToken(env, record) {
  if (typeof record === 'string') return record; // compatibilité avec d’anciens jetons non chiffrés
  if (!record || record.v !== 1 || !record.salt || !record.iv || !record.ciphertext) return null;
  const salt = decodeBase64Url(record.salt);
  const iv = decodeBase64Url(record.iv);
  const ciphertext = decodeBase64Url(record.ciphertext);
  const key = await derivePushTokenKey(env, salt, ['decrypt']);
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  return new TextDecoder().decode(plaintext);
}

async function fcmAccessToken(env) {
  if (cachedFcmAuth.token && cachedFcmAuth.expiresAt > Date.now() + 60_000) return cachedFcmAuth.token;
  if (cachedFcmAuth.pending) return cachedFcmAuth.pending;
  cachedFcmAuth.pending = (async () => {
    if (!env.FCM_SERVICE_ACCOUNT_JSON) throw new Error('FCM_SERVICE_ACCOUNT_JSON manquant dans les secrets Cloudflare.');
    let account;
    try { account = JSON.parse(env.FCM_SERVICE_ACCOUNT_JSON); }
    catch { throw new Error('FCM_SERVICE_ACCOUNT_JSON doit contenir le JSON du compte de service Firebase.'); }
    if (!account.client_email || !account.private_key || !account.project_id) {
      throw new Error('Le compte de service FCM doit contenir client_email, private_key et project_id.');
    }
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      iss: account.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: account.token_uri || 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    };
    const unsigned = `${base64UrlJson({ alg: 'RS256', typ: 'JWT' })}.${base64UrlJson(claims)}`;
    const pem = account.private_key.replace(/\\n/g, '\n').replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, '');
    const der = Uint8Array.from(atob(pem), char => char.charCodeAt(0));
    const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    const signature = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned)));
    const assertion = `${unsigned}.${base64UrlBytes(signature)}`;
    const tokenResponse = await fetch(claims.aud, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    });
    const tokenData = await tokenResponse.json().catch(() => ({}));
    if (!tokenResponse.ok || !tokenData.access_token) throw new Error(tokenData.error_description || tokenData.error || 'Google a refusé le jeton OAuth FCM.');
    cachedFcmAuth = { token: tokenData.access_token, expiresAt: Date.now() + Math.max(60, Number(tokenData.expires_in) || 3600) * 1000, pending: null };
    return cachedFcmAuth.token;
  })();
  try { return await cachedFcmAuth.pending; }
  finally { cachedFcmAuth.pending = null; }
}

async function sendPushToSubscribers(env, idToken, { title, body, url }, onlyToken = null, options = {}) {
  if (typeof title !== 'string' || !title.trim() || title.length > 200) throw new Error('Titre de notification invalide.');
  const tokens = await firebaseRequest(env, 'site_stats/push_tokens', idToken, 'GET');
  let entries = Object.entries(tokens || {}).filter(([, token]) =>
    (typeof token === 'string' && token.length > 10) || (token && token.v === 1 && token.ciphertext)
  );
  if (options.audience === 'owners') {
    entries = entries.filter(([, token]) => token && typeof token === 'object' && token.owner === true);
  }
  if (onlyToken) {
    const key = await sha256Hex(onlyToken);
    if (!tokens || !tokens[key]) {
      throw new Error('Cet appareil n’est pas encore enregistré. Active d’abord les alertes sur cet appareil.');
    }
    entries = [[key, tokens[key]]];
  }
  if (!entries.length) return { sent: 0 };
  const account = JSON.parse(env.FCM_SERVICE_ACCOUNT_JSON || '{}');
  const accessToken = await fcmAccessToken(env);
  const endpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(account.project_id)}/messages:send`;
  const targetUrl = normalizeSiteUrl(url);
  // Les icônes doivent être en URL absolue (les notifications data-only
  // n'ont pas d'URL de base côté navigateur).
  const iconUrl = `${SITE_ORIGIN}/icons/icon-192x192.png`;
  const badgeUrl = `${SITE_ORIGIN}/icons/icon-96x96.png`;
  const results = await Promise.allSettled(entries.map(async ([key, token]) => {
    const registrationToken = await decryptPushToken(env, token);
    if (!registrationToken) throw new Error('Jeton push chiffré invalide.');
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: {
          token: registrationToken,
          data: {
            title: title.trim(),
            body: String(body || 'Une nouveauté est disponible.').slice(0, 500),
            url: targetUrl,
            icon: iconUrl,
            badge: badgeUrl,
          },
          webpush: { headers: { Urgency: 'high' } },
        },
      }),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      if (error.error?.details?.some(detail => detail.errorCode === 'UNREGISTERED')) {
        await firebaseRequest(env, `site_stats/push_tokens/${encodeFirebaseKey(key)}`, idToken, 'DELETE');
      }
      throw new Error(error.error?.message || `FCM a refusé l’envoi (${response.status}).`);
    }
    return true;
  }));
  const sent = results.filter(result => result.status === 'fulfilled').length;
  const failures = results.filter(result => result.status === 'rejected');
  if (failures.length) console.error('FCM push delivery failures:', failures.map(result => result.reason?.message));
  return { sent, failed: failures.length };
}

async function sendPushBestEffort(env, idToken, notification, options = {}) {
  try { return await sendPushToSubscribers(env, idToken, notification, null, options); }
  catch (error) {
    console.error('Automatic push notification failure:', error?.message || error);
    return { sent: 0, error: error?.message || 'Échec de l’envoi push.' };
  }
}

async function firebaseIncrement(env, path, token) {
  return firebaseTransform(env, path, token, value => (Number(value) || 0) + 1);
}

async function firebaseTransform(env, path, token, transform) {
  const base = env.FIREBASE_DATABASE_URL.replace(/\/$/, '');
  const url = `${base}/${path}.json?auth=${encodeURIComponent(token)}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await fetch(url, { headers: { 'X-Firebase-ETag': 'true' } });
    const value = await current.json().catch(() => null);
    if (!current.ok) throw new Error(value?.error || `Firebase a refusé la lecture (${current.status}).`);
    const etag = current.headers.get('ETag');
    const next = transform(value);
    const saved = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'if-match': etag || 'null_etag' },
      body: JSON.stringify(next),
    });
    if (saved.status === 412) continue;
    const result = await saved.json().catch(() => null);
    if (!saved.ok) throw new Error(result?.error || `Firebase a refusé l’écriture (${saved.status}).`);
    return next;
  }
  throw new Error('La statistique a changé trop souvent; réessaie.');
}

function encodeFirebaseKey(value) {
  return encodeURIComponent(value).replace(/\./g, '%2E');
}

function parisDay(timestamp = Date.now()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(timestamp));
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

async function discordUserFromToken(token) {
  const response = await fetch('https://discord.com/api/v10/users/@me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return null;
  const user = await response.json().catch(() => null);
  if (!user || typeof user.id !== 'string' || !/^\d{5,30}$/.test(user.id) || typeof user.username !== 'string') return null;
  return user;
}

function discordAvatarUrl(user) {
  if (user.avatar) return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.webp?size=80`;
  return `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(user.id) >> 22n) % 6n)}.png`;
}

async function discordDailyAccountHash(env, day, discordId) {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(env.FIREBASE_EDITOR_PASSWORD),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${day}:${discordId}`));
  return [...new Uint8Array(signature)].map(n => n.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, '0')).join('');
}

async function cleanLinkedDiscordVisits(env, token, discordId, visits) {
  const cutoff = Date.now() - 30 * 86400000;
  const recent = Object.entries(visits || {})
    .filter(([, visit]) => visit && Number(visit.t) >= cutoff)
    .sort((a, b) => Number(b[1].t) - Number(a[1].t))
    .slice(0, 100);
  const path = `site_stats/discord_auth/linked_visits/${encodeFirebaseKey(discordId)}`;
  if (recent.length) await firebaseRequest(env, path, token, 'PUT', Object.fromEntries(recent));
  else await firebaseRequest(env, path, token, 'DELETE');
  return recent.map(([, visit]) => visit);
}

async function handleAdminAction(env, input, idToken) {
  const { action } = input;
  if (action === 'getDiscordStats') {
    const profileId = input.profileId == null ? '' : String(input.profileId);
    if (profileId && !/^\d{5,30}$/.test(profileId)) throw new Error('Identifiant Discord invalide.');

    const now = Date.now();
    const today = parisDay(now);
    const profilesPath = 'site_stats/discord_auth/profiles';
    const profiles = await firebaseRequest(env, profilesPath, idToken, 'GET') || {};
    const retained = [];
    await Promise.all(Object.entries(profiles).map(async ([id, profile]) => {
      if (!profile || Number(profile.expiresAt) <= now) {
        await Promise.all([
          firebaseRequest(env, `${profilesPath}/${encodeFirebaseKey(id)}`, idToken, 'DELETE'),
          firebaseRequest(env, `site_stats/discord_auth/linked_visits/${encodeFirebaseKey(id)}`, idToken, 'DELETE'),
        ]);
        return;
      }
      retained.push({
        id,
        username: String(profile.username || 'Utilisateur Discord').slice(0, 80),
        avatar: String(profile.avatar || '').slice(0, 500),
        firstConnection: Number(profile.firstConnection) || 0,
        lastConnection: Number(profile.lastConnection) || 0,
        connections: Number(profile.connections) || 0,
        expiresAt: Number(profile.expiresAt) || 0,
        visitConsent: profile.visitConsent === true,
      });
    }));
    retained.sort((a, b) => b.lastConnection - a.lastConnection);

    let selected = null;
    let visits = [];
    if (profileId) {
      selected = retained.find(profile => profile.id === profileId) || null;
      if (selected && selected.visitConsent) {
        const rawVisits = await firebaseRequest(env, `site_stats/discord_auth/linked_visits/${encodeFirebaseKey(profileId)}`, idToken, 'GET');
        visits = await cleanLinkedDiscordVisits(env, idToken, profileId, rawVisits);
      } else if (selected) {
        await firebaseRequest(env, `site_stats/discord_auth/linked_visits/${encodeFirebaseKey(profileId)}`, idToken, 'DELETE');
      }
    }

    const dailyPath = `site_stats/discord_auth/daily/${today}`;
    const [totalConnections, todayConnections, todayAccounts] = await Promise.all([
      firebaseRequest(env, 'site_stats/discord_auth/metrics/totalConnections', idToken, 'GET'),
      firebaseRequest(env, `${dailyPath}/connections`, idToken, 'GET'),
      firebaseRequest(env, `${dailyPath}/accounts`, idToken, 'GET'),
    ]);
    const [dailyData, loginEvents] = await Promise.all([
      firebaseRequest(env, 'site_stats/discord_auth/daily', idToken, 'GET'),
      firebaseRequest(env, 'site_stats/discord_auth/login_events', idToken, 'GET'),
    ]);
    await Promise.all([
      ...Object.keys(dailyData || {}).filter(date => date < today).map(date =>
        firebaseRequest(env, `site_stats/discord_auth/daily/${encodeFirebaseKey(date)}`, idToken, 'DELETE')
      ),
      ...Object.entries(loginEvents || {}).filter(([, event]) => Number(event?.t) < now - 8 * 86400000).map(([hash]) =>
        firebaseRequest(env, `site_stats/discord_auth/login_events/${encodeFirebaseKey(hash)}`, idToken, 'DELETE')
      ),
    ]);
    return {
      metrics: {
        todayConnections: Number(todayConnections) || 0,
        todayAccounts: Object.keys(todayAccounts || {}).length,
        totalConnections: Number(totalConnections) || 0,
        retainedProfiles: retained.length,
      },
      profiles: retained.slice(0, 100),
      selected,
      visits,
      today,
    };
  }
  if (action === 'saveContentEdits') {
    const edits = input.edits;
    if (!edits || typeof edits !== 'object' || Array.isArray(edits) || Object.keys(edits).length > 500) {
      throw new Error('Liste de modifications invalide.');
    }
    for (const [key, value] of Object.entries(edits)) {
      if (key.length > 1000) throw new Error('Modification invalide.');
      // null = suppression de la clé (reset partiel)
      if (value === null) continue;
      if (typeof value !== 'string') throw new Error('Modification invalide.');
      // Les images (data:image compressées côté client) ont une limite plus haute
      const isImage = key.startsWith('img%3A%3A') || key.startsWith('img::') || value.startsWith('data:image/');
      const maxLen = isImage ? 350000 : 30000;
      if (value.length > maxLen) throw new Error('Modification invalide.');
    }
    // PATCH fusionne au lieu de remplacer tout le nœud → envoi delta uniquement
    await firebaseRequest(env, 'content_edits', idToken, 'PATCH', edits);
    return;
  }
  if (action === 'resetContentEdits') {
    await firebaseRequest(env, 'content_edits', idToken, 'DELETE');
    return;
  }
  if (action === 'createCard') {
    const card = input.card;
    if (!card || typeof card.id !== 'string' || !/^cc_[a-zA-Z0-9_-]{1,80}$/.test(card.id) ||
        typeof card.title !== 'string' || card.title.length > 300 ||
        typeof card.sectionId !== 'string' || card.sectionId.length > 100 ||
        JSON.stringify(card).length > 90_000) throw new Error('Carte invalide.');
    await firebaseRequest(env, `custom_cards/${encodeFirebaseKey(card.id)}`, idToken, 'PUT', card);
    const cardUrl = normalizeSiteUrl(`/neo_bulletin.html?category=${encodeURIComponent(card.sectionId)}&card=${encodeURIComponent(card.id)}`);
    let notification;
    // Une panne d'un canal (push ou Discord) ne doit jamais faire échouer la
    // création de la card : les deux envois sont indépendants.
    try {
      notification = await sendPushBestEffort(env, idToken, {
        title: '✨ Nouvelle card sur BloxNews FR',
        body: `${String(card.title).trim()}${card.excerpt || card.status ? ` · ${String(card.excerpt || card.status).trim()}` : ' · Une nouvelle info Blox Fruits vient de paraître.'}`.slice(0, 500),
        url: cardUrl,
      });
    } catch (error) {
      console.error('Push on card creation failed:', error?.message || error);
      notification = { sent: false, error: error?.message || 'Échec du push.' };
    }
    let discordNotification;
    try {
      discordNotification = await notifyDiscordBot(env, {
        type: 'card', eventId: `card:${card.id}`, title: card.title, description: card.excerpt || card.status || 'Une nouvelle card vient d’être publiée.',
        url: cardUrl,
      });
    } catch (error) {
      console.error('Discord on card creation failed:', error?.message || error);
      discordNotification = { sent: false, error: error?.message || 'Échec de la notification Discord.' };
    }
    return { notification, discordNotification };
  }
  if (action === 'updateCard') {
    const card = input.card;
    if (!card || typeof card.id !== 'string' || !/^cc_[a-zA-Z0-9_-]{1,80}$/.test(card.id) ||
        typeof card.title !== 'string' || !card.title.trim() || card.title.length > 300 ||
        typeof card.sectionId !== 'string' || card.sectionId.length > 100 ||
        (card.src !== undefined && (typeof card.src !== 'string' || card.src.length > 90_000)) ||
        JSON.stringify(card).length > 90_000) throw new Error('Carte invalide.');
    const path = `custom_cards/${encodeFirebaseKey(card.id)}`;
    const existing = await firebaseRequest(env, path, idToken, 'GET');
    if (!existing || existing.id !== card.id) throw new Error('Carte introuvable.');
    const updated = {
      ...existing,
      ...card,
      id: existing.id,
      createdAt: existing.createdAt || card.createdAt || Date.now(),
      updatedAt: Date.now(),
    };
    await firebaseRequest(env, path, idToken, 'PUT', updated);
    return { updated: true };
  }
  if (action === 'deleteCard') {
    const cardId = input.cardId;
    if (typeof cardId !== 'string' || !/^cc_[a-zA-Z0-9_-]{1,80}$/.test(cardId)) throw new Error('Identifiant de carte invalide.');
    const cards = await firebaseRequest(env, 'custom_cards', idToken, 'GET');
    const entries = Object.entries(cards || {}).filter(([, card]) => card?.id === cardId);
    if (!entries.length) throw new Error('Carte introuvable.');
    await Promise.all(entries.map(([key]) => firebaseRequest(env, `custom_cards/${encodeFirebaseKey(key)}`, idToken, 'DELETE')));
    return;
  }
  if (action === 'deleteStaticCard') {
    const staticId = input.staticId;
    if (typeof staticId !== 'string' || staticId.length > 120 || !/^[a-zA-Z0-9_-]+$/.test(staticId)) throw new Error('Identifiant de carte invalide.');
    const current = await firebaseRequest(env, 'deleted_static_ids', idToken, 'GET');
    const ids = Array.isArray(current) ? current : [];
    if (!ids.includes(staticId)) ids.push(staticId);
    await firebaseRequest(env, 'deleted_static_ids', idToken, 'PUT', ids);
    // La date de suppression est un simple marqueur pour l'interface. Si sa
    // branche n'est pas encore autorisée dans les règles Firebase, la card
    // doit quand même être masquée : on ne bloque donc pas la suppression.
    try {
      await firebaseRequest(env, `deleted_static_meta/${encodeFirebaseKey(staticId)}`, idToken, 'PUT', { at: Date.now() });
    } catch (error) {
      console.warn('deleted_static_meta write skipped:', error?.message || error);
    }
    return;
  }
  if (action === 'restoreStaticCard') {
    const requested = Array.isArray(input.staticIds) ? input.staticIds : [input.staticId];
    const staticIds = [...new Set(requested)]
      .filter(staticId => typeof staticId === 'string' && staticId.length <= 120 && /^[a-zA-Z0-9_-]+$/.test(staticId));
    if (!staticIds.length) throw new Error('Identifiant de carte invalide.');
    const current = await firebaseRequest(env, 'deleted_static_ids', idToken, 'GET');
    const ids = Array.isArray(current) ? current : [];
    const remaining = ids.filter(id => !staticIds.includes(id));
    if (remaining.length !== ids.length) {
      await firebaseRequest(env, 'deleted_static_ids', idToken, 'PUT', remaining);
    }
    // Nettoyage best-effort : une branche deleted_static_meta absente ou
    // refusée par les règles ne doit plus empêcher la restauration.
    await Promise.allSettled(staticIds.map(id => firebaseRequest(
      env, `deleted_static_meta/${encodeFirebaseKey(id)}`, idToken, 'DELETE'
    )));
    return { ok: true, restored: staticIds.filter(id => ids.includes(id)) };
  }
  if (action === 'sendPush') {
    const { title, body, url } = input;
    if (body !== undefined && (typeof body !== 'string' || body.length > 500)) throw new Error('Texte de notification invalide.');
    return sendPushToSubscribers(env, idToken, { title, body, url });
  }
  if (action === 'pushStatus') {
    const tokens = await firebaseRequest(env, 'site_stats/push_tokens', idToken, 'GET');
    let fcmReady = false;
    let fcmError = null;
    try {
      await fcmAccessToken(env);
      fcmReady = true;
    } catch (error) {
      fcmError = error?.message || 'Configuration FCM invalide.';
    }
    return {
      ok: true,
      tokens: Object.keys(tokens || {}).length,
      fcmReady,
      fcmError,
    };
  }
  if (action === 'pushTest') {
    const token = input.token;
    if (typeof token !== 'string' || token.length < 100 || token.length > 4096) {
      throw new Error('Jeton de notification invalide pour cet appareil.');
    }
    const result = await sendPushToSubscribers(env, idToken, {
      title: '🔔 Test Blox Leaks Network',
      body: 'Les notifications push fonctionnent sur cet appareil.',
      url: `${SITE_ORIGIN}/index.html`,
    }, token);
    return { ok: true, ...result };
  }
  if (action === 'discordStatus') {
    const queue = await firebaseRequest(env, DISCORD_QUEUE_PATH, idToken, 'GET') || {};
    const subscriptions = await firebaseRequest(env, DISCORD_SUBSCRIPTIONS_PATH, idToken, 'GET') || {};
    const jobs = Object.entries(queue).map(([id, job]) => ({
      id,
      status: String(job?.status || ''),
      type: String(job?.event?.type || ''),
      title: String(job?.event?.title || '').slice(0, 120),
      createdAt: Number(job?.createdAt) || 0,
      cursor: Number(job?.cursor) || 0,
      recipients: Array.isArray(job?.recipientIds) ? job.recipientIds.length : 0,
      channelSent: job?.channelSent === true,
      lastError: job?.lastError || null,
    })).sort((a, b) => b.createdAt - a.createdAt).slice(0, 10);
    return {
      ok: true,
      botTokenConfigured: !!env.DISCORD_BOT_TOKEN,
      cardChannelConfigured: /^\d{5,30}$/.test(String(env.DISCORD_CARD_CHANNEL_ID || '')),
      bulletinChannelConfigured: /^\d{5,30}$/.test(String(env.DISCORD_BULLETIN_CHANNEL_ID || '')),
      ownerIds: [...SITE_OWNER_DISCORD_IDS],
      subscriberCount: Object.values(subscriptions || {}).filter(record => record?.enabled === true).length,
      pendingJobs: jobs.filter(job => job.status === 'pending').length,
      jobs,
    };
  }
  if (action === 'discordTest') {
    if (!env.DISCORD_BOT_TOKEN) {
      return { ok: false, error: 'DISCORD_BOT_TOKEN manquant dans les secrets Cloudflare.' };
    }
    const viewer = await discordUserFromToken(input.discordAccessToken);
    if (!viewer) return { ok: false, error: 'Connexion Discord expirée. Reconnecte-toi.' };
    try {
      await sendDiscordDm(env, viewer.id, discordEmbed({
        type: 'welcome',
        recipientId: viewer.id,
        username: String(viewer.global_name || viewer.username || ''),
      }));
      return { ok: true, message: 'MP de test envoyé. Vérifie tes messages privés Discord.' };
    } catch (error) {
      const code = Number(error.code) || Number(error.status) || 0;
      return {
        ok: false,
        code,
        error: String(error.message || 'Échec de l’envoi du MP.'),
        hint: code === 50007
          ? 'Discord bloque les MP : active « Autoriser les messages privés provenant des membres du serveur » pour le serveur où le bot est présent.'
          : code === 401
            ? 'Le token du bot Discord est invalide ou a été réinitialisé.'
            : code === 403
              ? 'Le bot n’a pas les intentions (intents) ou permissions nécessaires.'
              : '',
      };
    }
  }
  throw new Error('Action admin inconnue.');
}

function githubHeaders(env) {
  const token = String(env.GITHUB_TOKEN || '')
    .trim()
    .replace(/^Bearer\s+/i, '')
    .replace(/^["']|["']$/g, '');
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'bloxnews-relay',
  };
}

async function githubApi(env, path, options = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: { ...githubHeaders(env), ...(options.headers || {}) },
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const status = response.status;
    if (status === 404) {
      throw new Error(
        `GitHub 404 sur ${path}. Vérifie : GITHUB_REPO="${env.GITHUB_REPO || '(vide)'}", ` +
        `branche="${env.GITHUB_BRANCH || 'main'}", et que le token a bien accès à ce dépôt ` +
        `(token fine-grained : Repository access = ce repo + Contents: Read and write).`
      );
    }
    if (status === 401) {
      throw new Error('GitHub 401 : GITHUB_TOKEN invalide ou expiré. Régénère-le.');
    }
    if (status === 403) {
      throw new Error(`GitHub 403 : le token n'a pas la permission d'écrire (Contents: Read and write).`);
    }
    throw new Error(result?.message || `GitHub a refusé l'opération (${status}).`);
  }
  return result;
}

function validateBulletinFiles(input) {
  const num = input.num;
  if (typeof num !== 'string' || !/^\d{3}$/.test(num) || num === '000') {
    throw new Error('Numéro de bulletin invalide.');
  }
  if (input.theme != null && !['halloween', 'valentine', 'noel'].includes(input.theme)) {
    throw new Error('Thème invalide.');
  }
  const files = input.files;
  if (!Array.isArray(files) || files.length === 0 || files.length > GITHUB_MAX_FILES) {
    throw new Error('Liste de fichiers invalide.');
  }
  const seen = new Set();
  for (const file of files) {
    if (!file || typeof file.path !== 'string' || typeof file.content !== 'string') {
      throw new Error('Fichier invalide.');
    }
    const path = file.path.replace(/^\/+/, '');
    if (path.length > 200 || path.includes('..') || path.includes('//')) {
      throw new Error('Chemin de fichier invalide.');
    }
    if (!GITHUB_ALLOWED_PREFIXES.some((re) => re.test(path))) {
      throw new Error(`Chemin non autorisé : ${path}`);
    }
    if (file.encoding && !['utf-8', 'base64-dataurl'].includes(file.encoding)) {
      throw new Error('Encodage de fichier invalide.');
    }
    const maxContent = file.encoding === 'base64-dataurl' ? 1_800_000 : 400_000;
    if (file.content.length > maxContent) {
      throw new Error(`Fichier trop volumineux : ${path}`);
    }
    if (seen.has(path)) throw new Error(`Doublon de fichier : ${path}`);
    seen.add(path);
  }
  return { num, theme: input.theme || null, files };
}

const BULLETIN_IMPORT_HOSTS = new Set(['gamerrobot.com', 'www.gamerrobot.com']);

function validateGamerRobotUrl(value) {
  let parsed;
  try {
    parsed = new URL(String(value || ''));
  } catch {
    throw new Error('Lien invalide.');
  }
  if (parsed.protocol !== 'https:') throw new Error('Le lien doit commencer par https://');
  if (!BULLETIN_IMPORT_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error('Seuls les bulletins de gamerrobot.com sont acceptés.');
  }
  if (!parsed.pathname.startsWith('/blogs/news/')) {
    throw new Error('Le lien doit pointer vers un article de gamerrobot.com/blogs/news/.');
  }
  return parsed;
}

async function fetchBulletinPage(url) {
  const parsed = validateGamerRobotUrl(url);
  const response = await fetch(parsed.href, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    redirect: 'follow',
  });
  if (!response.ok) throw new Error(`gamerrobot.com a répondu ${response.status}.`);
  const finalUrl = validateGamerRobotUrl(response.url || parsed.href);
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > 3_000_000) throw new Error('La page du bulletin est trop volumineuse.');
  return {
    ok: true,
    url: finalUrl.href,
    html: new TextDecoder('utf-8').decode(buffer),
  };
}

function parseJsonLoose(text) {
  const cleaned = String(text || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try { return JSON.parse(cleaned); } catch { /* continue */ }
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { /* continue */ }
  }
  return null;
}

async function geminiListModels(key) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}&pageSize=1000`
  );
  const raw = await response.text();
  let data = null;
  try { data = JSON.parse(raw); } catch { /* ignore */ }
  if (!response.ok) {
    const detail = data?.error?.message || raw.slice(0, 200);
    throw new Error(`ListModels (${response.status}) : ${detail}`);
  }
  return (Array.isArray(data?.models) ? data.models : [])
    .filter(model => (model?.supportedGenerationMethods || []).includes('generateContent'))
    .map(model => String(model?.name || '').replace(/^models\//, ''))
    .filter(Boolean);
}

function geminiModelScore(model) {
  let score = 0;
  if (/flash/i.test(model)) score -= 100;
  if (/lite/i.test(model)) score -= 15;
  if (/2\.5/i.test(model)) score -= 50;
  if (/2\.0/i.test(model)) score -= 40;
  if (/latest/i.test(model)) score -= 10;
  if (/pro/i.test(model)) score += 30;
  if (/vision|embedding|imagen|tts|audio|live|native|learnlm/i.test(model)) score += 500;
  return score;
}

async function geminiJson(env, prompt) {
  const key = String(env.GEMINI_API_KEY || '').trim();
  if (!key) {
    throw new Error('GEMINI_API_KEY manquante dans le Worker Cloudflare (Settings → Variables and Secrets), puis redéploie.');
  }

  const preferredModels = [
    String(env.GEMINI_MODEL || '').trim(),
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-2.0-flash',
    'gemini-2.0-flash-001',
    'gemini-flash-latest',
    'gemini-2.0-flash-lite',
    'gemini-2.5-pro',
  ].filter((model, index, list) => model && list.indexOf(model) === index);

  const tried = new Set();
  const failures = [];

  async function tryModel(model) {
    if (!model || tried.has(model)) return null;
    tried.add(model);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      let response;
      try {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 8192 },
          }),
        });
      } catch (error) {
        failures.push(`${model} injoignable : ${error.message}`);
        return null;
      }
      const raw = await response.text();
      if (response.ok) {
        let data;
        try { data = JSON.parse(raw); } catch { data = null; }
        const text = (data?.candidates?.[0]?.content?.parts || [])
          .map(part => part?.text || '')
          .join('');
        const parsed = parseJsonLoose(text);
        if (parsed) return parsed;
        failures.push(`${model} : réponse illisible`);
        return null;
      }
      let detail = raw.slice(0, 220);
      try {
        const body = JSON.parse(raw);
        detail = body?.error?.message || detail;
      } catch { /* ignore */ }
      failures.push(`${model} (${response.status}) : ${detail}`);
      if ((response.status === 429 || response.status === 503) && attempt === 0) {
        await new Promise(resolve => setTimeout(resolve, 1500));
        continue;
      }
      return null;
    }
    return null;
  }

  for (const model of preferredModels) {
    const parsed = await tryModel(model);
    if (parsed) return parsed;
  }

  // Si aucun modèle préféré ne fonctionne, on demande à l'API la liste
  // réelle des modèles accessibles avec cette clé et on réessaie.
  let available = [];
  try {
    available = await geminiListModels(key);
  } catch (error) {
    failures.push(error.message);
  }
  available.sort((a, b) => geminiModelScore(a) - geminiModelScore(b));
  for (const model of available.slice(0, 8)) {
    if (tried.has(model)) continue;
    const parsed = await tryModel(model);
    if (parsed) return parsed;
  }

  const hint = available.length
    ? ` Modèles disponibles avec cette clé : ${available.slice(0, 12).join(', ')}.`
    : '';
  throw new Error('Traduction impossible. ' + failures.slice(0, 6).join(' | ') + hint);
}

async function translateBulletin(env, input) {
  const sections = Array.isArray(input.sections) ? input.sections : [];
  if (!sections.length || sections.length > 20) throw new Error('Sections du bulletin invalides.');
  const cleanSections = sections.map(section => ({
    title: String(section?.title || '').slice(0, 300),
    author: String(section?.author || '').slice(0, 200),
    body: String(section?.body || '').slice(0, 12000),
  }));
  const payload = {
    subtitle: String(input.subtitle || '').slice(0, 500),
    footer: String(input.footer || '').slice(0, 2000),
    sections: cleanSections,
  };
  if (JSON.stringify(payload).length > 80000) throw new Error('Contenu du bulletin trop long pour la traduction.');

  const prompt = `Tu es le rédacteur principal de BloxNewsFr, média communautaire français dédié à Blox Fruits (Roblox).
Traduis fidèlement en français ce bulletin officiel de gamerrobot.com, section par section, sans rien inventer et sans ajouter d'information.
Ton : dynamique, tutoiement, vocabulaire communautaire Blox Fruits.

Ne traduis jamais ces termes : Rework, Sneak peek, Sea 1/2/3, Buff, Nerf, Bounty, Honor, Build, Combo, Fruit, Farm, PvP, Gacha, Update, Event.

Règles de forme :
- Conserve EXACTEMENT la mise en forme markdown-lite fournie : **gras**, *italique*, __souligné__, ~~barré~~, ==surligné==, listes "- ", sauts de paragraphe.
- Le champ "body" doit rester du markdown-lite, sans balise HTML.
- Traduis "By ..." en "Par ...".
- Pour chaque section, écris un "summary" : une seule phrase française courte (160 caractères max) qui résume l'info clé.
- Le tableau "sections" doit avoir exactement ${cleanSections.length} éléments, dans le même ordre.

Réponds UNIQUEMENT avec un objet JSON valide, sans backticks ni commentaire, de cette forme :
{"subtitle":"...","footer":"...","sections":[{"title":"...","author":"...","body":"...","summary":"..."}]}

Contenu source :
${JSON.stringify(payload)}`;

  const data = await geminiJson(env, prompt);
  if (!data || !Array.isArray(data.sections) || data.sections.length !== cleanSections.length) {
    throw new Error('La traduction Gemini ne contient pas toutes les sections attendues.');
  }
  return {
    subtitle: String(data.subtitle || ''),
    footer: String(data.footer || ''),
    sections: data.sections.map((section, index) => ({
      title: String(section?.title || cleanSections[index].title || ''),
      author: String(section?.author || cleanSections[index].author || ''),
      body: String(section?.body || ''),
      summary: String(section?.summary || ''),
    })),
  };
}

async function createBulletinOnGitHub(env, payload) {
  const { files, theme } = payload;
  const branch = (env.GITHUB_BRANCH || 'main').trim();

  const repo = (env.GITHUB_REPO || '').trim();
  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('GITHUB_REPO manquant ou invalide.');
  if (!env.GITHUB_TOKEN) throw new Error('GITHUB_TOKEN manquant.');

  const ref = await githubApi(env, `/repos/${repo}/git/ref/heads/${encodeURIComponent(branch)}`);
  const baseCommitSha = ref.object.sha;
  const baseCommit = await githubApi(env, `/repos/${repo}/git/commits/${baseCommitSha}`);
  const baseTreeSha = baseCommit.tree.sha;

  const treeEntries = [];
  for (const file of files) {
    const path = file.path.replace(/^\/+/, '');
    const isDataUrl = file.encoding === 'base64-dataurl';
    const content = isDataUrl
      ? file.content.replace(/^data:[^,]*,/, '')
      : file.content;
    const blob = await githubApi(env, `/repos/${repo}/git/blobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content,
        encoding: isDataUrl ? 'base64' : 'utf-8',
      }),
    });
    treeEntries.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
  }

  const tree = await githubApi(env, `/repos/${repo}/git/trees`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries }),
  });

  const message = theme
    ? `bulletin: publie #${payload.num} (theme ${theme})`
    : `bulletin: publie #${payload.num}`;
  const commit = await githubApi(env, `/repos/${repo}/git/commits`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, tree: tree.sha, parents: [baseCommitSha] }),
  });

  await githubApi(env, `/repos/${repo}/git/refs/heads/${encodeURIComponent(branch)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sha: commit.sha, force: false }),
  });

  return { commit: commit.sha, tree: tree.sha };
}

async function deleteBulletinOnGitHub(env, num) {
  const branch = (env.GITHUB_BRANCH || 'main').trim();
  const repo = (env.GITHUB_REPO || '').trim();
  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('GITHUB_REPO manquant ou invalide.');
  if (!env.GITHUB_TOKEN) throw new Error('GITHUB_TOKEN manquant.');

  const ref = await githubApi(env, `/repos/${repo}/git/ref/heads/${encodeURIComponent(branch)}`);
  const baseCommitSha = ref.object.sha;
  const baseCommit = await githubApi(env, `/repos/${repo}/git/commits/${baseCommitSha}`);
  const baseTreeSha = baseCommit.tree.sha;

  // Liste le contenu du dossier NNN/
  const listing = await githubApi(env, `/repos/${repo}/contents/${num}?ref=${encodeURIComponent(branch)}`);
  if (!Array.isArray(listing)) throw new Error('Dossier du bulletin introuvable.');

  // Crée un arbre avec sha: null pour supprimer chaque fichier
  const treeEntries = listing.map(item => ({ path: item.path, mode: '100644', type: 'blob', sha: null }));
  const tree = await githubApi(env, `/repos/${repo}/git/trees`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries }),
  });

  const commit = await githubApi(env, `/repos/${repo}/git/commits`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: `bulletin: supprime #${num}`, tree: tree.sha, parents: [baseCommitSha] }),
  });

  await githubApi(env, `/repos/${repo}/git/refs/heads/${encodeURIComponent(branch)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sha: commit.sha, force: false }),
  });

  return { commit: commit.sha };
}

export default {
  async scheduled(_controller, env) {
    try {
      await processDiscordAnnouncementQueue(env);
    } catch (error) {
      console.error('Discord announcement queue failed:', error?.message || error);
    }
  },
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
    if (request.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);

    let input;
    try {
      // Content-Length peut être absent (chunked) : on valide aussi après parse
      if (Number(request.headers.get('Content-Length') || 0) > MAX_REQUEST_BYTES) return json({ error: 'Requête trop volumineuse.' }, 413);
      input = await request.json();
    } catch {
      return json({ error: 'Requête JSON invalide.' }, 400);
    }

    // validation taille post-parse (Content-Length absent ou mensonger)
    try {
      const raw = JSON.stringify(input);
      if (raw.length > MAX_REQUEST_BYTES) return json({ error: 'Requête trop volumineuse.' }, 413);
    } catch { /* ignore */ }

    if (input?.action === 'translateComment' || input?.action === 'translateDynamicContent') {
      const isDynamicContent = input.action === 'translateDynamicContent';
      const origin = request.headers.get('Origin') || '';
      if (!isAllowedSiteOrigin(origin)) return json({ error: 'Origine du site non autorisée.' }, 403);
      if (typeof input.discordAccessToken !== 'string' || input.discordAccessToken.length < 10 || input.discordAccessToken.length > 4096) {
        return json({ error: 'Connecte-toi avec Discord pour traduire ce commentaire.' }, 401);
      }
      const text = typeof input.text === 'string' ? input.text.trim() : '';
      if (!text || text.length > (isDynamicContent ? 5000 : 2000) || !['fr', 'pt-BR'].includes(input.targetLanguage)) {
        return json({ error: isDynamicContent ? 'Contenu ou langue de traduction invalide.' : 'Commentaire ou langue de traduction invalide.' }, 400);
      }
      if (!env.DEEPL_API_KEY) return json({ error: 'La traduction DeepL n’est pas encore configurée.' }, 503);
      if (!env.DEEPL_RATE_LIMITER || typeof env.DEEPL_RATE_LIMITER.limit !== 'function') {
        return json({ error: 'La protection anti-abus DeepL n’est pas configurée.' }, 503);
      }
      try {
        const user = await discordUserFromToken(input.discordAccessToken);
        if (!user) return json({ error: 'La connexion Discord a expiré. Reconnecte-toi.' }, 401);
        const rate = await env.DEEPL_RATE_LIMITER.limit({
          key: `${isDynamicContent ? 'card' : 'comment'}-translation:${user.id}`,
          delta: Math.max(1, Math.ceil(text.length / 500)),
        });
        if (!rate.success) return json({ error: 'Tu as atteint la limite de traductions temporaire. Réessaie dans une minute.' }, 429);

        const endpoint = env.DEEPL_API_KEY.endsWith(':fx')
          ? 'https://api-free.deepl.com/v2/translate'
          : 'https://api.deepl.com/v2/translate';
        const translated = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Authorization': `DeepL-Auth-Key ${env.DEEPL_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ text: [text], target_lang: input.targetLanguage === 'pt-BR' ? 'PT-BR' : 'FR' }),
        });
        const result = await translated.json().catch(() => null);
        const translatedText = result?.translations?.[0]?.text;
        if (!translated.ok || typeof translatedText !== 'string' || !translatedText) {
          console.error('DeepL comment translation failed:', translated.status);
          return json({ error: translated.status === 456
            ? 'Le quota DeepL est épuisé pour le moment.'
            : `DeepL ne peut pas traduire ${isDynamicContent ? 'ce contenu' : 'ce commentaire'} pour le moment.` }, translated.status === 456 ? 429 : 502);
        }
        return json({ ok: true, translatedText });
      } catch (error) {
        console.error('DeepL comment translation relay failure:', error?.message || error);
        return json({ error: 'Impossible de joindre DeepL pour le moment.' }, 502);
      }
    }

    if (input?.action === 'notifyAutoBulletin') {
      if (!env.DISCORD_BOT_SECRET || request.headers.get('Authorization') !== `Bearer ${env.DISCORD_BOT_SECRET}`) {
        return json({ error: 'Accès refusé.' }, 401);
      }
      if (typeof input.number !== 'string' || !/^\d{3}$/.test(input.number) || input.number === '000') {
        return json({ error: 'Numéro de bulletin invalide.' }, 400);
      }
      try {
        const result = await notifyDiscordBot(env, {
          type: 'bulletin', eventId: `bulletin:${input.number}`, number: input.number,
          title: `Bulletin #${input.number}`, description: 'Le dernier numéro du Blox Bulletin vient de paraître.',
          url: `${DISCORD_SITE}/${input.number}/bulletin-${input.number}.html`,
        });
        return json({ ok: true, discordNotification: result });
      } catch (error) {
        console.error('Automatic bulletin Discord notification failed:', error);
        return json({ error: error?.message || 'Impossible de publier l’annonce Discord.' }, 502);
      }
    }

    if (input?.action === 'listAnnouncementSubscribers') {
      if (!env.DISCORD_BOT_SECRET || request.headers.get('Authorization') !== `Bearer ${env.DISCORD_BOT_SECRET}`) {
        return json({ error: 'Accès refusé.' }, 401);
      }
      try {
        const idToken = await firebaseToken(env);
        const records = await firebaseRequest(env, 'site_stats/discord_auth/announcement_dm_subscriptions', idToken, 'GET') || {};
        const recipients = Object.entries(records)
          .filter(([id, record]) => /^\d{5,30}$/.test(id) && record?.enabled === true)
          .map(([id]) => id);
        return json({ recipients });
      } catch (error) {
        console.error('Announcement subscriber lookup failed:', error);
        return json({ error: error?.message || 'Impossible de charger les inscriptions.' }, 502);
      }
    }

    if (input?.action === 'getAnnouncementDmConsent' || input?.action === 'setAnnouncementDmConsent') {
      const origin = request.headers.get('Origin') || '';
      if (!isAllowedSiteOrigin(origin)) return json({ error: 'Origine du site non autorisée.' }, 403);
      if (typeof input.discordAccessToken !== 'string' || input.discordAccessToken.length < 10 || input.discordAccessToken.length > 4096 ||
          (input.action === 'setAnnouncementDmConsent' && typeof input.consent !== 'boolean')) {
        return json({ error: 'Choix de notification invalide.' }, 400);
      }
      try {
        const user = await discordUserFromToken(input.discordAccessToken);
        if (!user) return json({ error: 'Reconnecte-toi avec Discord.' }, 401);
        const idToken = await firebaseToken(env);
        const subscriptionPath = `site_stats/discord_auth/announcement_dm_subscriptions/${encodeFirebaseKey(user.id)}`;
        if (input.action === 'getAnnouncementDmConsent') {
          const current = await firebaseRequest(env, subscriptionPath, idToken, 'GET');
          return json({ consent: current?.enabled === true });
        }
        if (!input.consent) {
          await firebaseRequest(env, subscriptionPath, idToken, 'DELETE');
          return json({ consent: false });
        }
        const current = await firebaseRequest(env, subscriptionPath, idToken, 'GET');
        if (current?.enabled === true) return json({ consent: true, alreadyEnabled: true });
        if (!env.DISCORD_BOT_TOKEN) {
          return json({ error: 'Les MP d’annonces ne sont pas encore configurés. Réessaie plus tard.' }, 503);
        }
        await notifyDiscordBot(env, {
          type: 'welcome', eventId: `announcement-welcome:${user.id}:${Date.now()}`,
          recipientId: String(user.id), username: String(user.global_name || user.username).slice(0, 80),
        });
        await firebaseRequest(env, subscriptionPath, idToken, 'PUT', {
          enabled: true, consentAt: Date.now(), username: String(user.global_name || user.username).slice(0, 80),
        });
        return json({ consent: true });
      } catch (error) {
        console.error('Announcement DM consent failure:', error);
        return json({ error: error?.message || 'Impossible de confirmer l’inscription par MP.' }, 502);
      }
    }

    if (input?.action === 'notifyReply') {
      if (typeof input.discordAccessToken !== 'string' || input.discordAccessToken.length < 10 || input.discordAccessToken.length > 4096 || typeof input.kind !== 'string' ||
          !['bulletin', 'update'].includes(input.kind) || typeof input.commentId !== 'string' ||
          typeof input.replyId !== 'string' || input.commentId.length > 120 || input.replyId.length > 120 ||
          (input.kind === 'bulletin' && !/^\d{3}$/.test(input.bulletinId || '')) ||
          (input.kind === 'update' && !/^upd_[a-zA-Z0-9_-]{1,80}$/.test(input.updateId || ''))) {
        return json({ error: 'Données de réponse invalides.' }, 400);
      }
      try {
        const author = await discordUserFromToken(input.discordAccessToken);
        if (!author) return json({ error: 'Reconnecte-toi avec Discord.' }, 401);
        const idToken = await firebaseToken(env);
        const path = input.kind === 'bulletin'
          ? `card_comments/bulletin-${input.bulletinId}`
          : `update_comments/${encodeURIComponent(input.updateId)}`;
        const comments = await firebaseRequest(env, path, idToken, 'GET');
        const commentList = Array.isArray(comments) ? comments : Object.values(comments || {});
        const comment = commentList.find(item => String(item?.id || '') === input.commentId);
        const reply = (comment?.replies || []).find(item => String(item?.id || '') === input.replyId);
        if (!comment || !reply || String(reply.userId || '') !== String(author.id)) {
          return json({ error: 'Réponse introuvable ou identité Discord non correspondante.' }, 403);
        }
        const recipientId = String(comment.userId || '');
        if (!/^\d{5,30}$/.test(recipientId) || recipientId === String(author.id)) return json({ ok: true, skipped: true });
        const title = input.kind === 'bulletin' ? `Bulletin #${input.bulletinId}` : String(input.updateId);
        const replyUrl = input.kind === 'bulletin'
          ? normalizeSiteUrl(`/${input.bulletinId}/bulletin-${input.bulletinId}.html`)
          : normalizeSiteUrl(`/neo_bulletin.html#${encodeURIComponent(input.updateId)}`);
        const discordNotification = await notifyDiscordBestEffort(env, {
          type: 'reply', eventId: `reply:${input.kind}:${input.updateId || input.bulletinId}:${input.commentId}:${input.replyId}`,
          recipientId, authorName: String(author.global_name || author.username).slice(0, 80),
          excerpt: String(reply.text || '').slice(0, 500), title,
          url: replyUrl,
        });
        return json({ ok: true, discordNotification });
      } catch (error) {
        console.error('Reply notification validation failure:', error);
        return json({ error: error?.message || 'Impossible de vérifier cette réponse.' }, 502);
      }
    }

    // Remplace/actualise la liste des commentaires d'une card (custom,
    // statique, groupe, message…). Le Worker vérifie l'identité Discord et
    // n'autorise que les changements légitimes :
    //   - un membre peut créer ses propres commentaires/réponses ;
    //   - il peut aimer/réagir (delta de 1 maximum) ;
    //   - seul l'auteur (ou un modérateur des commentaires) peut modifier,
    //     supprimer ou épingler un commentaire.
    // Les règles Firebase interdisant les écritures anonymes, ce passage par
    // le relais est indispensable pour que les commentaires fonctionnent sur
    // toutes les cards, pas seulement sur les cards Actus.
    if (input?.action === 'setCardComments') {
      const origin = request.headers.get('Origin') || '';
      if (!isAllowedSiteOrigin(origin)) return json({ error: 'Origine du site non autorisée.' }, 403);
      if (typeof input.discordAccessToken !== 'string' || input.discordAccessToken.length < 10 || input.discordAccessToken.length > 4096 ||
          typeof input.cardId !== 'string' || !/^[a-zA-Z0-9_-]{1,120}$/.test(input.cardId) ||
          !Array.isArray(input.comments) || input.comments.length > 300) {
        return json({ error: 'Données du commentaire invalides.' }, 400);
      }
      try {
        const user = await discordUserFromToken(input.discordAccessToken);
        if (!user) return json({ error: 'Reconnecte-toi avec Discord.' }, 401);
        const idToken = await firebaseToken(env);
        const isModerator = await moderatorCan(env, idToken, user.id, 'moderateComments');
        const path = `card_comments/${encodeFirebaseKey(input.cardId)}`;
        const raw = await firebaseRequest(env, path, idToken, 'GET') || {};
        const existingEntries = normalizedCardCommentEntries(raw);
        const existingById = new Map(existingEntries.map(entry => [entry.comment.id, entry]));
        const incoming = [];
        const seenIds = new Set();
        for (const value of input.comments) {
          const comment = sanitizeCardComment(value);
          if (seenIds.has(comment.id)) throw new Error('Commentaire dupliqué.');
          seenIds.add(comment.id);
          incoming.push(comment);
        }
        const incomingById = new Map(incoming.map(comment => [comment.id, comment]));
        const patch = {};

        for (const [id, comment] of incomingById) {
          const previousEntry = existingById.get(id);
          if (!previousEntry) {
            if (!/^\d{5,30}$/.test(String(comment.userId))) {
              throw new Error('Reconnecte-toi avec Discord pour publier un commentaire.');
            }
            if (String(comment.userId) !== String(user.id) && !isModerator) {
              throw new Error('Tu ne peux pas publier un commentaire au nom d’un autre membre.');
            }
            const key = cardCommentStorageKey();
            patch[key] = comment;
            continue;
          }
          const before = sanitizeCardComment(previousEntry.comment);
          const ownership = String(before.userId) === String(user.id);
          const canEdit = ownership || isModerator;
          assertCardCommentMutationAllowed(before, comment, { canEdit, isModerator });
          if (JSON.stringify(before) !== JSON.stringify(comment)) patch[previousEntry.key] = comment;
        }

        for (const [id, entry] of existingById) {
          if (incomingById.has(id)) continue;
          // Une liste cliente peut être légèrement en retard (un autre membre
          // vient d'écrire). On ne supprime que les commentaires de l'auteur
          // ou ceux qu'un modérateur retire explicitement ; les entrées des
          // autres membres absentes de la liste sont simplement ignorées.
          if (String(entry.comment.userId) !== String(user.id) && !isModerator) continue;
          patch[entry.key] = null;
        }

        if (Object.keys(patch).length) {
          // Les règles Firebase autorisent l'écriture au niveau de chaque
          // commentaire (`card_comments/<card>/<comment>`), pas forcément sur
          // le parent complet. On écrit donc enfant par enfant : c'est aussi
          // ce qui permet aux validate rules de s'appliquer correctement.
          await Promise.all(Object.entries(patch).map(([key, value]) => firebaseRequest(
            env,
            `${path}/${encodeFirebaseKey(key)}`,
            idToken,
            value === null ? 'DELETE' : 'PUT',
            value === null ? undefined : value,
          )));
        }
        return json({ ok: true, comments: incoming });
      } catch (error) {
        console.error('Card comment save failure:', error, { path: error?.path || null });
        const detail = String(error?.message || '').toLowerCase().includes('permission')
          ? ' Les règles Firebase refusent encore cette écriture : vérifie la branche card_comments.'
          : '';
        return json({ error: `${error?.message || 'Impossible d’enregistrer le commentaire.'}${detail}`, path: error?.path || null }, 400);
      }
    }

    // Commentaires des cards Actus : vérifie l'identité Discord puis écrit
    // uniquement dans card_comments/<id> avec le jeton Firebase du Worker.
    if (input?.action === 'createActusComment') {
      const origin = request.headers.get('Origin') || '';
      if (!isAllowedSiteOrigin(origin)) return json({ error: 'Origine du site non autorisée.' }, 403);
      if (typeof input.discordAccessToken !== 'string' || input.discordAccessToken.length < 10 || input.discordAccessToken.length > 4096 ||
          typeof input.cardId !== 'string' || !/^cc_[a-zA-Z0-9_-]{1,80}$/.test(input.cardId) ||
          typeof input.commentId !== 'string' || !/^[a-zA-Z0-9_-]{6,80}$/.test(input.commentId) ||
          typeof input.text !== 'string' || input.text.length > 240 ||
          (input.images !== undefined && (!Array.isArray(input.images) || input.images.length > 4))) {
        return json({ error: 'Données du commentaire invalides.' }, 400);
      }
      const text = input.text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').trim();
      if (!text && !(input.images || []).length) return json({ error: 'Écris un commentaire ou ajoute une image.' }, 400);
      try {
        const user = await discordUserFromToken(input.discordAccessToken);
        if (!user) return json({ error: 'Reconnecte-toi avec Discord.' }, 401);
        const images = (input.images || []).map(image => {
          if (!image || typeof image.id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(image.id) ||
              typeof image.url !== 'string' || image.url.length > 650000 || !image.url.startsWith('data:image/jpeg;base64,')) {
            throw new Error('Une image jointe est invalide.');
          }
          return { id: image.id, url: image.url };
        });
        const idToken = await firebaseToken(env);
        await Promise.all(images.map(image => firebaseRequest(
          env, `comment_images/${encodeFirebaseKey(image.id)}`, idToken, 'PUT', image.url
        )));
        const now = Date.now();
        const comment = {
          id: input.commentId,
          userId: String(user.id),
          username: String(user.global_name || user.username).slice(0, 80),
          discordUsername: String(user.username).slice(0, 80),
          avatar: discordAvatarUrl(user),
          text,
          time: new Date(now).toISOString(),
          author: String(user.global_name || user.username).slice(0, 80),
          timestamp: now,
          likes: 0,
          pinned: false,
          images: images.map(image => image.id),
          replies: [],
        };
        // Les règles Firebase autorisent l’écriture sur un commentaire enfant
        // avec auth != null et exigent author/timestamp pour les cards Actus.
        // Une écriture au parent entier serait refusée par ces règles.
        const inverseTime = String(9999999999999 - now).padStart(13, '0');
        const randomSuffix = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
        const commentKey = `${inverseTime}${randomSuffix}`;
        await firebaseRequest(env,
          `card_comments/${encodeFirebaseKey(input.cardId)}/${commentKey}`,
          idToken, 'PUT', comment
        );
        return json({ ok: true, comment });
      } catch (error) {
        console.error('Actus comment save failure:', error);
        return json({ error: error?.message || 'Impossible d’enregistrer le commentaire.' }, 502);
      }
    }

    // Inscription push accessible aux visiteurs du site, sans session Discord.
    // L’écriture reste limitée au sous-arbre prévu dans site_stats.
    if (input?.action === 'registerPushToken') {
      const origin = request.headers.get('Origin') || '';
      if (!isAllowedSiteOrigin(origin)) return json({ error: 'Origine du site non autorisée.' }, 403);
      const token = input.token;
      if (typeof token !== 'string' || token.length < 100 || token.length > 4096) {
        return json({ error: 'Jeton de notification invalide.' }, 400);
      }
      try {
        const idToken = await firebaseToken(env);
        const key = await sha256Hex(token);
        const encryptedToken = await encryptPushToken(env, token);
        // L'identité Discord permet d'envoyer certaines alertes (demandes de
        // suppression) uniquement au propriétaire et pas à tous les abonnés.
        // On ne stocke qu'un indicateur, jamais l'identifiant en clair.
        const tokenPath = `site_stats/push_tokens/${key}`;
        const previous = await firebaseRequest(env, tokenPath, idToken, 'GET');
        let owner = previous?.owner === true;
        if (typeof input.discordAccessToken === 'string' && input.discordAccessToken.length >= 10) {
          const user = await discordUserFromToken(input.discordAccessToken);
          // Un jeton Discord expiré ne doit pas retirer le statut propriétaire
          // déjà enregistré pour cet appareil.
          if (user) owner = isSiteOwner(user.id);
        }
        await firebaseRequest(env, tokenPath, idToken, 'PUT', {
          ...encryptedToken,
          owner,
          updatedAt: Date.now(),
        });
        return json({ ok: true });
      } catch (error) {
        console.error('Push token registration failure:', error);
        return json({ error: error?.message || 'Impossible d’enregistrer cet appareil.' }, 502);
      }
    }

    if (input?.action === 'statsDiscordLogin') {
      if (typeof input.discordAccessToken !== 'string' || input.discordAccessToken.length < 10 || input.discordAccessToken.length > 4096) {
        return json({ error: 'Données de connexion Discord invalides.' }, 400);
      }
      const loginEventTime = Number(String(input.eventId || '').split('_', 1)[0]);
      if (!/^\d{10,16}_[a-zA-Z0-9_-]{6,40}$/.test(String(input.eventId || '')) ||
          !Number.isFinite(loginEventTime) || Date.now() - loginEventTime > 10 * 60000 || loginEventTime - Date.now() > 60000) {
        return json({ error: 'Événement de connexion expiré ou invalide.' }, 400);
      }
      try {
        const user = await discordUserFromToken(input.discordAccessToken);
        if (!user) return json({ error: 'La connexion Discord a expiré. Reconnecte-toi.' }, 401);
        const token = await firebaseToken(env);
        const now = Date.now();
        const day = parisDay(now);
        const tokenHash = await sha256Hex(input.discordAccessToken);
        const eventPath = `site_stats/discord_auth/login_events/${tokenHash}`;
        if (await firebaseRequest(env, eventPath, token, 'GET')) {
          const current = await firebaseRequest(env, `site_stats/discord_auth/profiles/${encodeFirebaseKey(user.id)}`, token, 'GET');
          return json({ ok: true, duplicate: true, visitConsent: current?.visitConsent === true });
        }

        const profilePath = `site_stats/discord_auth/profiles/${encodeFirebaseKey(user.id)}`;
        const existingProfile = await firebaseRequest(env, profilePath, token, 'GET');
        if (existingProfile && Number(existingProfile.expiresAt) <= now) {
          await firebaseRequest(env, `site_stats/discord_auth/linked_visits/${encodeFirebaseKey(user.id)}`, token, 'DELETE');
        }
        const savedProfile = await firebaseTransform(env, profilePath, token, current => ({
          id: user.id,
          username: String(user.global_name || user.username).slice(0, 80),
          avatar: discordAvatarUrl(user),
          firstConnection: current && Number(current.expiresAt) > now ? Number(current.firstConnection) || now : now,
          lastConnection: now,
          connections: current && Number(current.expiresAt) > now ? (Number(current.connections) || 0) + 1 : 1,
          expiresAt: now + 180 * 86400000,
          visitConsent: !!(current && Number(current.expiresAt) > now && current.visitConsent === true),
        }));
        await firebaseIncrement(env, 'site_stats/discord_auth/metrics/totalConnections', token);
        await firebaseIncrement(env, `site_stats/discord_auth/daily/${day}/connections`, token);
        const accountHash = await discordDailyAccountHash(env, day, user.id);
        await firebaseRequest(env, `site_stats/discord_auth/daily/${day}/accounts/${accountHash}`, token, 'PUT', true);
        await firebaseRequest(env, eventPath, token, 'PUT', { t: now });

        const daily = await firebaseRequest(env, 'site_stats/discord_auth/daily', token, 'GET') || {};
        const expiryDay = parisDay(now - 2 * 86400000);
        await Promise.all(Object.keys(daily).filter(date => date < expiryDay).map(date =>
          firebaseRequest(env, `site_stats/discord_auth/daily/${encodeFirebaseKey(date)}`, token, 'DELETE')
        ));
        const oldEvents = await firebaseRequest(env, 'site_stats/discord_auth/login_events', token, 'GET') || {};
        const eventCutoff = now - 8 * 86400000;
        await Promise.all(Object.entries(oldEvents).filter(([, event]) => Number(event?.t) < eventCutoff).map(([hash]) =>
          firebaseRequest(env, `site_stats/discord_auth/login_events/${encodeFirebaseKey(hash)}`, token, 'DELETE')
        ));
        return json({ ok: true, visitConsent: savedProfile.visitConsent });
      } catch (error) {
        console.error('Discord login stats failure:', error);
        return json({ error: error?.message || 'La connexion n’a pas pu être enregistrée.' }, 502);
      }
    }

    if (input?.action === 'statsSetVisitConsent') {
      if (typeof input.discordAccessToken !== 'string' || input.discordAccessToken.length < 10 || input.discordAccessToken.length > 4096 ||
          typeof input.consent !== 'boolean') return json({ error: 'Choix de consentement invalide.' }, 400);
      try {
        const user = await discordUserFromToken(input.discordAccessToken);
        if (!user) return json({ error: 'Reconnecte-toi avec Discord pour modifier ce choix.' }, 401);
        const token = await firebaseToken(env);
        const now = Date.now();
        const profilePath = `site_stats/discord_auth/profiles/${encodeFirebaseKey(user.id)}`;
        await firebaseTransform(env, profilePath, token, current => ({
          id: user.id,
          username: String(user.global_name || user.username).slice(0, 80),
          avatar: discordAvatarUrl(user),
          firstConnection: Number(current?.firstConnection) || now,
          lastConnection: Number(current?.lastConnection) || now,
          connections: Number(current?.connections) || 0,
          expiresAt: Number(current?.expiresAt) || now + 180 * 86400000,
          visitConsent: input.consent,
        }));
        if (!input.consent) {
          await firebaseRequest(env, `site_stats/discord_auth/linked_visits/${encodeFirebaseKey(user.id)}`, token, 'DELETE');
        }
        return json({ ok: true, consent: input.consent });
      } catch (error) {
        console.error('Discord visit consent failure:', error);
        return json({ error: error?.message || 'Impossible d’enregistrer ce choix.' }, 502);
      }
    }

    if (input?.action === 'statsGetLanguage' || input?.action === 'statsSetLanguage') {
      const origin = request.headers.get('Origin') || '';
      if (!isAllowedSiteOrigin(origin)) return json({ error: 'Origine du site non autorisée.' }, 403);
      if (typeof input.discordAccessToken !== 'string' || input.discordAccessToken.length < 10 || input.discordAccessToken.length > 4096) {
        return json({ error: 'Reconnecte-toi avec Discord pour synchroniser la langue.' }, 401);
      }
      if (input.action === 'statsSetLanguage' && !['fr', 'pt-BR'].includes(input.language)) {
        return json({ error: 'Langue invalide.' }, 400);
      }
      try {
        const user = await discordUserFromToken(input.discordAccessToken);
        if (!user) return json({ error: 'La connexion Discord a expiré. Reconnecte-toi.' }, 401);
        const idToken = await firebaseToken(env);
        const languagePath = `site_preferences/${encodeFirebaseKey(user.id)}/language`;
        if (input.action === 'statsSetLanguage') {
          await firebaseRequest(env, languagePath, idToken, 'PUT', input.language);
          return json({ ok: true, language: input.language });
        }
        const saved = await firebaseRequest(env, languagePath, idToken, 'GET');
        return json({ ok: true, language: saved === 'fr' || saved === 'pt-BR' ? saved : null });
      } catch (error) {
        console.error('Discord language preference failure:', error);
        return json({ error: error?.message || 'Impossible de synchroniser la langue.' }, 502);
      }
    }

    if (input?.action === 'statsDeleteDiscordProfile') {
      if (typeof input.discordAccessToken !== 'string' || input.discordAccessToken.length < 10 || input.discordAccessToken.length > 4096) {
        return json({ error: 'Reconnecte-toi avec Discord pour supprimer les données du profil.' }, 401);
      }
      try {
        const user = await discordUserFromToken(input.discordAccessToken);
        if (!user) return json({ error: 'La connexion Discord a expiré. Reconnecte-toi.' }, 401);
        const token = await firebaseToken(env);
        const id = encodeFirebaseKey(user.id);
        await Promise.all([
          firebaseRequest(env, `site_stats/discord_auth/profiles/${id}`, token, 'DELETE'),
          firebaseRequest(env, `site_stats/discord_auth/linked_visits/${id}`, token, 'DELETE'),
          firebaseRequest(env, `site_stats/discord_auth/announcement_dm_subscriptions/${id}`, token, 'DELETE'),
          firebaseRequest(env, `site_preferences/${id}`, token, 'DELETE'),
        ]);
        return json({ ok: true });
      } catch (error) {
        console.error('Discord profile data deletion failure:', error);
        return json({ error: error?.message || 'Impossible de supprimer les données du profil.' }, 502);
      }
    }

    if (input?.action === 'statsVisit' || input?.action === 'statsBulletinView' || input?.action === 'statsCardView') {
      if (input.action === 'statsVisit' && (
          typeof input.visitorId !== 'string' || !/^[a-zA-Z0-9_-]{8,64}$/.test(input.visitorId) ||
          (input.countPageview !== undefined && typeof input.countPageview !== 'boolean') ||
          (input.associateVisits !== undefined && typeof input.associateVisits !== 'boolean') ||
          (input.discordAccessToken !== undefined && (typeof input.discordAccessToken !== 'string' || input.discordAccessToken.length > 4096)) ||
          (input.page !== undefined && (typeof input.page !== 'string' || input.page.length > 300 || !input.page.startsWith('/') || input.page.startsWith('//') || input.page.includes('..'))))) {
        return json({ error: 'Données de visite invalides.' }, 400);
      }
      if (input.action === 'statsBulletinView' &&
          (typeof input.bulletinId !== 'string' || !/^(?:\d{3}|pvp1)$/.test(input.bulletinId) || input.bulletinId === '000')) {
        return json({ error: 'Identifiant de bulletin invalide.' }, 400);
      }
      if (input.action === 'statsCardView' &&
          (typeof input.cardId !== 'string' || !/^[a-zA-Z0-9_-]{1,120}$/.test(input.cardId) ||
           typeof input.title !== 'string' || input.title.length > 160)) {
        return json({ error: 'Données de vue de card invalides.' }, 400);
      }
      try {
        const idToken = await firebaseToken(env);
        if (input.action === 'statsVisit') {
          const visitorId = input.visitorId;
          const now = Date.now();
          const day = parisDay(now);
          let visitConsent = false;
          const visitorKey = `s:${visitorId}`;
          const logPath = `site_stats/visitors_log/${day}/${encodeFirebaseKey(visitorKey)}`;
          await firebaseRequest(env, logPath, idToken, 'PUT', { u: 'invité', a: '', t: now });
          if (input.countPageview !== false) await firebaseIncrement(env, 'site_stats/pageviews', idToken);

          if (input.associateVisits === true && typeof input.discordAccessToken === 'string' && input.discordAccessToken.length >= 10) {
            let user = null;
            try { user = await discordUserFromToken(input.discordAccessToken); } catch (_) {}
            if (user) {
              const profile = await firebaseRequest(env, `site_stats/discord_auth/profiles/${encodeFirebaseKey(user.id)}`, idToken, 'GET');
              if (profile?.visitConsent === true) {
                visitConsent = true;
                const visitsPath = `site_stats/discord_auth/linked_visits/${encodeFirebaseKey(user.id)}`;
                const visits = await firebaseRequest(env, visitsPath, idToken, 'GET') || {};
                const visitKey = `${now.toString(36)}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
                visits[visitKey] = { t: now, p: input.page || '/' };
                await cleanLinkedDiscordVisits(env, idToken, user.id, visits);
                const currentConsent = await firebaseRequest(env, `site_stats/discord_auth/profiles/${encodeFirebaseKey(user.id)}/visitConsent`, idToken, 'GET');
                if (currentConsent !== true) {
                  visitConsent = false;
                  await firebaseRequest(env, `site_stats/discord_auth/linked_visits/${encodeFirebaseKey(user.id)}`, idToken, 'DELETE');
                }
              }
            }
          }
          return json({ ok: true, visitConsent });
        }

        if (input.action === 'statsBulletinView') {
          const bulletinId = input.bulletinId;
          await firebaseIncrement(env, `site_stats/bulletin_views/${encodeFirebaseKey(bulletinId)}`, idToken);
          return json({ ok: true });
        }

        const cardId = input.cardId;
        const title = input.title;
        await firebaseTransform(env, `site_stats/card_views/${encodeFirebaseKey(cardId)}`, idToken, value => ({
          n: ((value && Number(value.n)) || 0) + 1,
          t: title || cardId,
        }));
        return json({ ok: true });
      } catch (error) {
        console.error('Stats event relay failure:', error);
        return json({ error: error?.message || 'Le relais ne peut pas enregistrer cette statistique.' }, 502);
      }
    }

    // La présence est ouverte aux visiteurs, mais le relais ne permet que
    // l’écriture d’un nœud dans presence (aucun autre chemin Firebase).
    if (input?.action === 'statsPresence') {
      const sessionId = input.sessionId;
      if (typeof sessionId !== 'string' || !/^[a-zA-Z0-9_-]{8,40}$/.test(sessionId)) {
        return json({ error: 'Identifiant de présence invalide.' }, 400);
      }
      const presence = input.presence;
      if (!presence || typeof presence !== 'object' || Array.isArray(presence) ||
          typeof presence.u !== 'string' || presence.u.length > 80 ||
          typeof presence.a !== 'string' || presence.a.length > 500 ||
          typeof presence.p !== 'string' || presence.p.length > 300 || !presence.p.startsWith('/') ||
          !Number.isFinite(presence.t) || Math.abs(Date.now() - presence.t) > 120000) {
        return json({ error: 'Données de présence invalides.' }, 400);
      }
      if (presence.a && !/^https:\/\/cdn\.discordapp\.com\/avatars\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+\.(webp|png|jpg|gif)(\?.*)?$/.test(presence.a)) {
        return json({ error: 'Avatar de présence invalide.' }, 400);
      }

      try {
        const idToken = await firebaseToken(env);
        const path = `site_stats/presence/${encodeFirebaseKey(sessionId)}`;
        await firebaseRequest(env, path, idToken, 'PUT', presence);
        return json({ ok: true });
      } catch (error) {
        console.error('Stats presence relay failure:', error);
        return json({ error: error?.message || 'Le relais ne peut pas enregistrer la présence.' }, 502);
      }
    }

    // Likes publics : le compteur global post_likes/<id> est protégé en
    // écriture. Le Worker applique le delta (+1/-1) avec le compte technique,
    // ce qui évite le permission_denied côté navigateur.
    if (input?.action === 'likePost') {
      const origin = request.headers.get('Origin') || '';
      const allowedOrigins = new Set([
        'https://bloxnewsfr.github.io',
        'https://bloxnews-fr-neolixxdiamond-8739.vercel.app',
        'https://bloxnews.fr',
      ]);
      const isLocalDev = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(origin);
      if (!allowedOrigins.has(origin) && !isLocalDev) {
        return json({ error: 'Origine du site non autorisée.' }, 403);
      }
      const postId = input.postId;
      const delta = input.delta;
      if (typeof postId !== 'string' || !/^[a-zA-Z0-9_-]{1,120}$/.test(postId) ||
          (delta !== 1 && delta !== -1)) {
        return json({ error: 'Like invalide.' }, 400);
      }
      try {
        const idToken = await firebaseToken(env);
        const count = await firebaseTransform(
          env,
          `post_likes/${encodeFirebaseKey(postId)}`,
          idToken,
          value => Math.max(0, (Number(value) || 0) + delta),
        );
        return json({ ok: true, count });
      } catch (error) {
        console.error('Post like relay failure:', error);
        return json({ error: error?.message || 'Impossible d’enregistrer ce like.' }, 502);
      }
    }

    const discordToken = input?.discordAccessToken;
    if (typeof discordToken !== 'string' || discordToken.length < 10 || discordToken.length > 4096) {
      return json({ error: 'Reconnecte-toi avec Discord.' }, 401);
    }

    try {
      const discordResponse = await fetch('https://discord.com/api/v10/users/@me', {
        headers: { Authorization: `Bearer ${discordToken}` },
      });
      if (!discordResponse.ok) return json({ error: 'La connexion Discord a expiré. Reconnecte-toi.' }, 401);
      const user = await discordResponse.json();
      const idToken = await firebaseToken(env);
      const access = await getModeratorAccess(env, idToken, user);

      const updateActions = new Set(['create', 'editField', 'delete']);
      const adminActions = new Set(['saveContentEdits', 'resetContentEdits', 'createCard', 'updateCard', 'deleteCard', 'deleteStaticCard', 'restoreStaticCard', 'sendPush', 'pushStatus', 'pushTest', 'getDiscordStats', 'discordStatus', 'discordTest']);
      const gitActions = new Set(['createBulletin', 'deleteBulletin', 'gitBase', 'gitBlob', 'gitCommit', 'gitCheck', 'gitDeleteCommit']);
      const importActions = new Set(['fetchBulletinPage', 'translateBulletin']);
      const moderationActions = new Set(['getModeratorAccess', 'listModerators', 'saveModerator', 'removeModerator', 'requestCardDeletion', 'listModerationRequests', 'resolveModerationRequest']);
      const actionPermissions = {
        create: 'manageUpdates',
        editField: 'manageUpdates',
        delete: 'manageUpdates',
        saveContentEdits: 'editCards',
        createCard: 'createCards',
        updateCard: 'editCards',
        getDiscordStats: 'viewStats',
      };
      const ownerOnlyActions = new Set([
        'resetContentEdits', 'deleteCard', 'deleteStaticCard', 'restoreStaticCard', 'sendPush', 'pushStatus', 'pushTest',
        'discordStatus', 'discordTest',
        ...gitActions, ...importActions,
      ]);

      if (moderationActions.has(input.action)) {
        try {
          return json(await handleModerationAction(env, input, idToken, user, access));
        } catch (error) {
          console.error('Moderation action failure:', error);
          return json({ error: error?.message || 'Action de modération impossible.' }, 400);
        }
      }

      if (!updateActions.has(input.action) && !adminActions.has(input.action) && !gitActions.has(input.action) && !importActions.has(input.action)) {
        return json({ error: 'Action inconnue.' }, 400);
      }
      if (ownerOnlyActions.has(input.action) && !access.isOwner) {
        return json({ error: 'Cette action est réservée au propriétaire du site.' }, 403);
      }
      const requiredPermission = actionPermissions[input.action];
      if (requiredPermission && !access.isOwner && access.permissions[requiredPermission] !== true) {
        return json({ error: 'Tu n’as pas la permission nécessaire pour cette action.' }, 403);
      }
      if ((gitActions.has(input.action) || importActions.has(input.action)) && !access.isOwner) {
        return json({ error: 'Cette action est réservée au propriétaire du site.' }, 403);
      }
      if (!access.isOwner && !access.isModerator) {
        return json({ error: 'Ce compte Discord ne peut pas gérer les updates.' }, 403);
      }

      const updateId = input.action === 'create' ? input.update?.id : input.updateId;
      if (updateActions.has(input.action) && (typeof updateId !== 'string' || !/^upd_[a-zA-Z0-9_-]{1,80}$/.test(updateId))) {
        return json({ error: 'Identifiant d’update invalide.' }, 400);
      }

      if (importActions.has(input.action)) {
        if (input.action === 'fetchBulletinPage') {
          return json(await fetchBulletinPage(input.url));
        }
        return json({ ok: true, data: await translateBulletin(env, input) });
      }

      if (gitActions.has(input.action)) {
        if (input.action === 'createBulletin') {
          const payload = validateBulletinFiles(input);
          const result = await createBulletinOnGitHub(env, payload);
          const idToken = await firebaseToken(env);
          const bulletinUrl = normalizeSiteUrl(`/${payload.num}/bulletin-${payload.num}.html`);
          const notification = await sendPushBestEffort(env, idToken, {
            title: `📰 Bulletin #${payload.num} disponible`,
            body: 'Le nouveau numéro du Blox Bulletin est en ligne. Découvre les dernières actus et nouveautés de Blox Fruits !',
            url: bulletinUrl,
          });
          const discordNotification = await notifyDiscordBestEffort(env, {
            type: 'bulletin', eventId: `bulletin:${payload.num}`, number: payload.num,
            title: `Bulletin #${payload.num}`, description: 'Le dernier numéro du Blox Bulletin vient de paraître.',
            url: bulletinUrl,
          });
          return json({ ok: true, commit: result.commit, num: payload.num, notification, discordNotification });
        }
        if (input.action === 'deleteBulletin') {
          if (!env.DELETE_PASSWORD || input.password !== env.DELETE_PASSWORD) {
            return json({ error: 'Mot de passe incorrect.' }, 403);
          }
          const num = input.num;
          if (typeof num !== 'string' || !/^\d{3}$/.test(num) || num === '000') {
            return json({ error: 'Numéro de bulletin invalide.' }, 400);
          }
          const result = await deleteBulletinOnGitHub(env, num);
          return json({ ok: true, commit: result.commit, num });
        }
        if (input.action === 'gitCheck') {
          const repo = (env.GITHUB_REPO || '').trim();
          const branch = (env.GITHUB_BRANCH || 'main').trim();
          const token = String(env.GITHUB_TOKEN || '').trim();
          const result = {
            ok: true,
            hasToken: token.length > 0,
            tokenLength: token.length,
            tokenPrefix: token ? token.slice(0, 4) : '',
            repo: repo || '(vide)',
            branch,
            repoValid: /^[\w.-]+\/[\w.-]+$/.test(repo),
            deletePasswordSet: !!env.DELETE_PASSWORD,
            passwordOk: typeof input.password === 'string'
              ? !!env.DELETE_PASSWORD && input.password === env.DELETE_PASSWORD
              : null,
            authTest: null,
          };
          if (token && result.repoValid) {
            try {
              const res = await fetch(`https://api.github.com/repos/${repo}`, { headers: githubHeaders(env) });
              result.authTest = { status: res.status, ok: res.ok };
              if (!res.ok) {
                const body = await res.json().catch(() => null);
                result.authTest.message = body?.message || null;
              }
            } catch (e) {
              result.authTest = { error: e.message };
            }
          }
          return json(result);
        }
        if (input.action === 'gitBase') {
          // Étape 1 : récupère le SHA de base de la branche
          const branch = (env.GITHUB_BRANCH || 'main').trim();
          const repo = (env.GITHUB_REPO || '').trim();
          if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('GITHUB_REPO manquant ou invalide : "' + repo + '".');
          if (!env.GITHUB_TOKEN) throw new Error('GITHUB_TOKEN manquant.');
          const ref = await githubApi(env, `/repos/${repo}/git/ref/heads/${encodeURIComponent(branch)}`);
          const baseCommit = await githubApi(env, `/repos/${repo}/git/commits/${ref.object.sha}`);
          return json({ ok: true, baseCommitSha: ref.object.sha, baseTreeSha: baseCommit.tree.sha });
        }
        if (input.action === 'gitBlob') {
          // Étape 2 : crée un blob (un fichier à la fois, reste sous 100 Ko)
          const file = input.file;
          if (!file || typeof file.path !== 'string' || typeof file.content !== 'string') {
            throw new Error('Fichier invalide.');
          }
          const path = file.path.replace(/^\/+/, '');
          if (path.length > 200 || path.includes('..') || !GITHUB_ALLOWED_PREFIXES.some(re => re.test(path))) {
            throw new Error('Chemin non autorisé : ' + path);
          }
          if (file.content.length > MAX_SINGLE_FILE_BYTES) {
            throw new Error('Fichier trop volumineux : ' + path);
          }
          const isDataUrl = file.encoding === 'base64-dataurl';
          const content = isDataUrl ? file.content.replace(/^data:[^,]*,/, '') : file.content;
          const repo = (env.GITHUB_REPO || '').trim();
          const blob = await githubApi(env, `/repos/${repo}/git/blobs`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content, encoding: isDataUrl ? 'base64' : 'utf-8' }),
          });
          return json({ ok: true, sha: blob.sha, path });
        }
        if (input.action === 'gitDeleteCommit') {
          if (!env.DELETE_PASSWORD || input.password !== env.DELETE_PASSWORD) {
            return json({ error: 'Mot de passe incorrect.' }, 403);
          }
          const num = String(input.num || '');
          if (!/^\d{3}$/.test(num) || num === '000') {
            return json({ error: 'Numéro de bulletin invalide.' }, 400);
          }
          const { baseCommitSha, baseTreeSha, entries } = input;
          if (!baseCommitSha || !baseTreeSha) {
            return json({ error: 'Données de commit incomplètes.' }, 400);
          }
          const repo = (env.GITHUB_REPO || '').trim();
          const branch = (env.GITHUB_BRANCH || 'main').trim();
          const fullTree = await githubApi(env, `/repos/${repo}/git/trees/${baseTreeSha}?recursive=1`);
          const prefix = num + '/';
          const deletions = (fullTree.tree || [])
            .filter(t => t.type === 'blob' && t.path.startsWith(prefix))
            .map(t => ({ path: t.path, mode: '100644', type: 'blob', sha: null }));
          if (!deletions.length) {
            return json({ error: 'Bulletin #' + num + ' introuvable dans le dépôt.' }, 404);
          }
          const additions = (Array.isArray(entries) ? entries : []).map(e => ({
            path: String(e.path).replace(/^\/+/, ''),
            mode: '100644',
            type: 'blob',
            sha: e.sha,
          }));
          const tree = await githubApi(env, `/repos/${repo}/git/trees`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ base_tree: baseTreeSha, tree: [...deletions, ...additions] }),
          });
          const commit = await githubApi(env, `/repos/${repo}/git/commits`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: `bulletin: supprime #${num}`, tree: tree.sha, parents: [baseCommitSha] }),
          });
          await githubApi(env, `/repos/${repo}/git/refs/heads/${encodeURIComponent(branch)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sha: commit.sha, force: false }),
          });
          return json({ ok: true, commit: commit.sha, deleted: deletions.length });
        }
        if (input.action === 'gitCommit') {
          // Étape 3 : crée tree + commit à partir des SHAs collectés
          const { baseCommitSha, baseTreeSha, entries, message, theme, num } = input;
          if (!baseCommitSha || !baseTreeSha || !Array.isArray(entries) || !entries.length) {
            throw new Error('Données de commit incomplètes.');
          }
          const repo = (env.GITHUB_REPO || '').trim();
          const branch = (env.GITHUB_BRANCH || 'main').trim();
          const treeEntries = entries.map(e => ({
            path: String(e.path).replace(/^\/+/, ''),
            mode: '100644',
            type: 'blob',
            sha: e.sha,
          }));
          const tree = await githubApi(env, `/repos/${repo}/git/trees`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries }),
          });
          const msg = message || (theme ? `bulletin: publie #${num} (theme ${theme})` : `bulletin: publie #${num}`);
          const commit = await githubApi(env, `/repos/${repo}/git/commits`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: msg, tree: tree.sha, parents: [baseCommitSha] }),
          });
          await githubApi(env, `/repos/${repo}/git/refs/heads/${encodeURIComponent(branch)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sha: commit.sha, force: false }),
          });
          const idToken = await firebaseToken(env);
          const bulletinNum = typeof num === 'string' && /^\d{3}$/.test(num) ? num : '';
          const bulletinUrl = bulletinNum ? normalizeSiteUrl(`/${bulletinNum}/bulletin-${bulletinNum}.html`) : '';
          const notification = bulletinNum ? await sendPushBestEffort(env, idToken, {
            title: `📰 Bulletin #${bulletinNum} disponible`,
            body: 'Le nouveau numéro du Blox Bulletin est en ligne. Découvre les dernières actus et nouveautés de Blox Fruits !',
            url: bulletinUrl,
          }) : { sent: 0 };
          const discordNotification = bulletinNum ? await notifyDiscordBestEffort(env, {
            type: 'bulletin', eventId: `bulletin:${bulletinNum}:${String(commit.sha).slice(0, 12)}`, number: bulletinNum,
            title: `Bulletin #${bulletinNum}`, description: 'Le dernier numéro du Blox Bulletin vient de paraître.',
            url: bulletinUrl,
          }) : { sent: false, skipped: true };
          return json({ ok: true, commit: commit.sha, tree: tree.sha, notification, discordNotification });
        }
        return json({ error: 'Action Git inconnue.' }, 400);
      }

      if (adminActions.has(input.action)) {
        const result = await handleAdminAction(env, input, idToken);
        if (input.action === 'getDiscordStats' || input.action === 'pushStatus' || input.action === 'pushTest' ||
            input.action === 'discordStatus' || input.action === 'discordTest') return json(result);
      } else if (input.action === 'create') {
        const update = input.update;
        if (!update || update.id !== updateId || typeof update.title !== 'string' || update.title.length > 300 || typeof update.fullDesc !== 'string' || update.fullDesc.length > 30000) {
          return json({ error: 'Contenu de l’update invalide.' }, 400);
        }
        await firebaseRequest(env, `updates/${encodeURIComponent(updateId)}`, idToken, 'PUT', update);
        const updateUrl = normalizeSiteUrl(`/neo_bulletin.html#${encodeURIComponent(updateId)}`);
        await sendPushBestEffort(env, idToken, {
          title: '✨ Nouvelle card sur BloxNews FR',
          body: `${String(update.title).trim()}${update.version || update.date ? ` · ${String(update.version || update.date).trim()}` : ' · Une nouvelle info Blox Fruits vient de paraître.'}`.slice(0, 500),
          url: updateUrl,
        });
        await notifyDiscordBestEffort(env, {
          type: 'card', eventId: `update:${updateId}`, title: update.title,
          description: String(update.version || update.date || 'Une nouvelle actualité vient d’être publiée.'),
          url: updateUrl,
        });
      } else if (input.action === 'editField') {
        const fields = new Set(['title', 'version', 'date', 'fullDesc']);
        if (!fields.has(input.field) || typeof input.value !== 'string' || input.value.length > 30000) {
          return json({ error: 'Champ ou contenu invalide.' }, 400);
        }
        await firebaseRequest(env, `updates/${encodeURIComponent(updateId)}/${input.field}`, idToken, 'PUT', input.value);
      } else if (input.action === 'delete') {
        await Promise.all([
          firebaseRequest(env, `updates/${encodeURIComponent(updateId)}`, idToken, 'DELETE'),
          firebaseRequest(env, `update_comments/${encodeURIComponent(updateId)}`, idToken, 'DELETE'),
        ]);
      } else {
        return json({ error: 'Action inconnue.' }, 400);
      }

      return json({ ok: true });
    } catch (error) {
      console.error('Update relay failure:', error);
      return json({ error: error?.message || 'Le relais ne peut pas joindre Firebase.' }, 502);
    }
  },
};

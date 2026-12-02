import { timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { Client, EmbedBuilder, GatewayIntentBits } from 'discord.js';

const required = ['DISCORD_BOT_TOKEN', 'DISCORD_CARD_CHANNEL_ID', 'DISCORD_BULLETIN_CHANNEL_ID', 'DISCORD_BOT_SECRET'];
for (const name of required) {
  if (!process.env[name]) throw new Error(`Missing required environment variable: ${name}`);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const port = Number(process.env.PORT || 8788);
const seenEvents = new Map();
const site = 'https://bloxnewsfr.github.io/BloxNews-FR';
const relayUrl = 'https://blox-update-relay.c9yz5m8pw6.workers.dev';

function safeText(value, maxLength) {
  return String(value || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, maxLength);
}

function authorized(request) {
  const supplied = Buffer.from(String(request.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  const expected = Buffer.from(process.env.DISCORD_BOT_SECRET);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let data = '';
    request.setEncoding('utf8');
    request.on('data', chunk => {
      data += chunk;
      if (data.length > 20000) reject(new Error('Request too large'));
    });
    request.on('end', () => {
      try { resolve(JSON.parse(data)); } catch { reject(new Error('Invalid JSON')); }
    });
    request.on('error', reject);
  });
}

function channelEmbed(event, isBulletin) {
  const title = safeText(event.title, 240) || (isBulletin ? 'Nouveau bulletin' : 'Nouvelle card');
  const url = typeof event.url === 'string' && event.url.startsWith(`${site}/`) ? event.url : `${site}/index.html`;
  const embed = new EmbedBuilder()
    .setColor(isBulletin ? 0x3978e8 : 0xe94b5a)
    .setTitle(title)
    .setURL(url)
    .setDescription(safeText(event.description, 1000) || 'Une nouveauté vient d’être publiée.')
    .setFooter({ text: 'BloxNews FR' })
    .setTimestamp();
  if (isBulletin && /^\d{3}$/.test(event.number || '')) embed.setTitle(`Bulletin #${event.number}`);
  return embed;
}

async function deliver(event) {
  if (!event || !['card', 'bulletin', 'reply', 'welcome'].includes(event.type)) throw new Error('Unsupported notification type');
  const eventId = safeText(event.eventId, 180);
  if (eventId && seenEvents.has(eventId)) return { sent: true, duplicate: true };

  if (event.type === 'welcome') {
    const recipientId = String(event.recipientId || '');
    if (!/^\d{5,30}$/.test(recipientId)) throw new Error('Invalid recipient');
    const user = await client.users.fetch(recipientId);
    const embed = new EmbedBuilder()
      .setColor(0xe94b5a)
      .setTitle('Annonces BloxNews activées')
      .setDescription(`Salut${safeText(event.username, 80) ? ` ${safeText(event.username, 80)}` : ''} ! Je suis le bot de BloxNews FR. Tu recevras ici les annonces des nouvelles cards et des bulletins. Tu peux arrêter ces MP à tout moment dans les paramètres de ton profil sur le site.`)
      .setURL(`${site}/index.html`)
      .setFooter({ text: 'BloxNews FR' })
      .setTimestamp();
    try {
      await user.send({ embeds: [embed], allowedMentions: { parse: [] } });
    } catch {
      throw new Error('Je ne peux pas t’envoyer de MP. Vérifie les paramètres de confidentialité de Discord puis réessaie.');
    }
  } else if (event.type === 'reply') {
    const recipientId = String(event.recipientId || '');
    if (!/^\d{5,30}$/.test(recipientId)) throw new Error('Invalid recipient');
    const user = await client.users.fetch(recipientId);
    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle('Tu as reçu une réponse')
      .setDescription(`**${safeText(event.authorName, 80) || 'Un membre'}** a répondu à ton commentaire${event.excerpt ? ` :\n> ${safeText(event.excerpt, 500)}` : '.'}`)
      .addFields({ name: 'Discussion', value: safeText(event.title, 120) || 'BloxNews FR' })
      .setURL(typeof event.url === 'string' && event.url.startsWith(`${site}/`) ? event.url : `${site}/index.html`)
      .setFooter({ text: 'BloxNews FR' })
      .setTimestamp();
    await user.send({ embeds: [embed], allowedMentions: { parse: [] } });
  } else {
    const channelId = event.type === 'bulletin' ? process.env.DISCORD_BULLETIN_CHANNEL_ID : process.env.DISCORD_CARD_CHANNEL_ID;
    const channel = await client.channels.fetch(channelId);
    if (!channel?.isTextBased()) throw new Error('Configured channel is unavailable or not text-based');
    await channel.send({ embeds: [channelEmbed(event, event.type === 'bulletin')], allowedMentions: { parse: [] } });
    const response = await fetch(relayUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.DISCORD_BOT_SECRET}` },
      body: JSON.stringify({ action: 'listAnnouncementSubscribers' }),
    });
    if (!response.ok) throw new Error('Could not load announcement subscribers');
    const { recipients = [] } = await response.json();
    let sent = 0;
    let failed = 0;
    for (const recipientId of recipients.slice(0, 500)) {
      try {
        const user = await client.users.fetch(String(recipientId));
        await user.send({ embeds: [channelEmbed(event, event.type === 'bulletin')], allowedMentions: { parse: [] } });
        sent += 1;
      } catch (error) {
        failed += 1;
        console.error(`Announcement DM failed for ${recipientId}:`, error.message);
      }
    }
    if (failed) console.error(`Announcement DMs: ${sent} sent, ${failed} failed`);
  }

  if (eventId) {
    seenEvents.set(eventId, Date.now());
    if (seenEvents.size > 2000) {
      const oldest = seenEvents.keys().next().value;
      if (oldest) seenEvents.delete(oldest);
    }
  }
  return { sent: true };
}

const server = createServer(async (request, response) => {
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (request.method === 'GET' && request.url === '/health') {
    response.writeHead(client.isReady() ? 200 : 503);
    response.end(JSON.stringify({ ok: client.isReady() }));
    return;
  }
  if (request.method !== 'POST' || request.url !== '/notify') {
    response.writeHead(404);
    response.end(JSON.stringify({ error: 'Not found' }));
    return;
  }
  if (!authorized(request)) {
    response.writeHead(401);
    response.end(JSON.stringify({ error: 'Unauthorized' }));
    return;
  }
  try {
    const result = await deliver(await readJson(request));
    response.writeHead(200);
    response.end(JSON.stringify(result));
  } catch (error) {
    console.error('Notification failed:', error.message);
    response.writeHead(400);
    response.end(JSON.stringify({ error: error.message }));
  }
});

client.once('ready', () => console.log(`Discord bot ready as ${client.user.tag}`));
client.on('error', error => console.error('Discord client error:', error));
server.listen(port, '0.0.0.0', () => console.log(`Notification API listening on ${port}`));
client.login(process.env.DISCORD_BOT_TOKEN);

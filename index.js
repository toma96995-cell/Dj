// SkyCoach Bot — full command set
// discord.js v14
require('dotenv').config();   // ← loads .env

const fs = require('fs');
const {
    Client, GatewayIntentBits, Partials, EmbedBuilder,
    ActionRowBuilder, ButtonBuilder, ButtonStyle,
    StringSelectMenuBuilder, ChannelSelectMenuBuilder, PermissionFlagsBits,
    ChannelType, AuditLogEvent, ModalBuilder, TextInputBuilder, TextInputStyle
} = require('discord.js');


const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildModeration,
        GatewayIntentBits.GuildBans
    ],
    partials: [Partials.Channel, Partials.Message]
});

// ─── files ───
const DB = './data.json';
const PO = './primaryOwners.json';
const BK = './backup.json';
const TDIR = './transcripts';

if (!fs.existsSync(TDIR)) fs.mkdirSync(TDIR);

let db = {
    botOwners: [],
    vouches: {},
    warns: {},
    temp: {},
    tix: {},            // channelId -> { creator, claimer, type }
    tixCount: 0,
    autommOn: true,
    itemOn: true,
    pruneOn: false,
    wl: { manualrole: [], botadd: [] },
    cfg: {
        name: 'SkyCoach Bot',
        banner: 'https://i.imgur.com/Ci6MVQj.gif',
        icon: 'https://i.imgur.com/OLrb5hi.gif',
        color: '#2b2d31', // Dark theme color matching the screenshot
        smallBanner: false,
        logo: '✅',
        mmRole: '', autommRole: '', flopRole: '', purchaseRole: '', supportRole: '', ticketNotifyRole: '',
        ticketCat: '', transcriptCh: '', mmTosCh: '', vouchCh: '', autommCh: '',
        autommMins: 10, itemMins: 20,
        vouchDashboard: { traderRole:'', middlemanRole:'', minDelay:5, maxDelay:40, maxRating:5, images:[], emojis:[], photoChannel:'' },
        staffCh: '', logsCh: '',
        wallets: { btc:'', eth:'', ltc:'', sol:'', usdt:'', usdc:'' },
        cEmojis: { btc:'₿', eth:'Ξ', ltc:'Ł', sol:'◎', usdt:'₮', usdc:'$' },
        items: ['Chroma Luger','Chroma Fang','Batwing','Nik\'s Scythe','Icewing','Chroma Gingerblade'],
        tos: 'By using SkyCoach Bot services you agree to all terms below.',
        ttos: 'Trading Terms of Service — all trades must go through a verified middleman.',
        stos: 'Support & Scam Reporting TOS.'
    }
};

function save() { fs.writeFileSync(DB, JSON.stringify(db, null, 4)); }
try { const d = JSON.parse(fs.readFileSync(DB,'utf8')); db = { ...db, ...d, cfg:{...db.cfg,...(d.cfg||{})}, wl:{...db.wl,...(d.wl||{})} }; } catch(e) {}

let po = { primaryOwners: [] };
try { po = JSON.parse(fs.readFileSync(PO,'utf8')); } catch(e) {}
function savePO() { fs.writeFileSync(PO, JSON.stringify(po, null, 4)); }

// ─── perms ───
const isPO = id => po.primaryOwners.includes(id);
const isBO = id => isPO(id) || db.botOwners.includes(id);
const isAdm = m => isPO(m.id) || m.id === m.guild.ownerId || m.permissions.has(PermissionFlagsBits.Administrator);
const C = k => db.cfg[k] || '';
const coins = ['btc','eth','ltc','sol','usdt','usdc'];
const vouchCfg=()=>{const c=db.cfg.vouchDashboard||(db.cfg.vouchDashboard={});c.traderRole=c.traderRole||'';c.middlemanRole=c.middlemanRole||'';c.minDelay=c.minDelay||5;c.maxDelay=c.maxDelay||40;c.maxRating=c.maxRating||5;c.images=Array.isArray(c.images)?c.images:[];c.emojis=Array.isArray(c.emojis)?c.emojis:[];c.photoChannel=c.photoChannel||'';return c;};
const canManageVouches=m=>Boolean(m&&(isAdm(m)||isBO(m.id)));
async function sampleVouchEmbed(g){
 const c=vouchCfg();
 const fetched=await g.members.fetch().catch(()=>g.members.cache);
 const ms=[...fetched.values()];
 const traders=ms.filter(x=>!x.user.bot&&c.traderRole&&x.roles.cache.has(c.traderRole));
 const middlemen=ms.filter(x=>!x.user.bot&&c.middlemanRole&&x.roles.cache.has(c.middlemanRole));
 if(traders.length<2)throw Error('The selected trader role needs at least two human members. Check the role ID and the bot’s Server Members Intent.');
 if(!middlemen.length)throw Error('No human members found in the selected middleman role. Check the role ID.');
 const pick=a=>a[Math.floor(Math.random()*a.length)];
 const first=pick(traders),second=pick(traders.filter(x=>x.id!==first.id)),middleman=pick(middlemen);
 const maxRating=Math.max(1,Math.min(5,Number(c.maxRating)||5));
 const rating=(10+Math.floor(Math.random()*(maxRating*10-10+1)))/10;
 const ratingStars=Math.max(1,Math.min(5,Math.round(rating)));
 const custom=c.emojis.length?c.emojis[Math.floor(Math.random()*c.emojis.length)]:'⭐';
 const e=new EmbedBuilder().setColor(C('color')||'#2b2d31').setTitle('Marketplace Vouch • DEMO')
  .setDescription(`**AUTOMATED PREVIEW — NO TRADE OR CUSTOMER REVIEW TOOK PLACE**\n\n**Trader #1**\nUnknown\n\n**Trader #2**\nUnknown\n\n**Middleman**\nUnknown\n\n━━━━━━━━━━━━━━━━━━━━\n**Sample rating layout**\n${custom.repeat(ratingStars)}  **${rating.toFixed(1)}/5**\n\n*Random role-member preview only. These members have not endorsed a trade or written a review.*`)
  .setFooter({text:'Automated demonstration • Not verified trade feedback'});
 if(c.images.length)e.setImage(c.images[Math.floor(Math.random()*c.images.length)]);
 return e;
}

function sampleVouchPayload(g,embed){const roleId=vouchCfg().middlemanRole;return {content:roleId?`<@&${roleId}> — automated demo preview notification; this is not a trade endorsement.`:'Automated demo preview notification.',embeds:[embed],allowedMentions:{parse:[],roles:roleId?[roleId]:[]}};}
function vouchDashboardPayload(){
 const c=vouchCfg();
 const panel=new EmbedBuilder().setColor(C('color')||'#2b2d31').setTitle('✨ VOUCH CONTROL CENTER')
  .setDescription('Manage your automated demo-post settings from one panel.\n\n**'+(db.itemOn?'🟢 AUTOMATION RUNNING':'⏸️ AUTOMATION PAUSED')+'**')
  .addFields(
   {name:'📢 POSTING CHANNEL',value:C('vouchCh')?'<#'+C('vouchCh')+'>':'Not configured',inline:true},
   {name:'⏱️ POST INTERVAL',value:c.minDelay+'–'+c.maxDelay+' minutes',inline:true},
   {name:'⭐ MAX SAMPLE RATING',value:c.maxRating+'/5',inline:true},
   {name:'👥 TRADER ROLE',value:c.traderRole?'<@&'+c.traderRole+'>':'Not configured',inline:true},
   {name:'🤝 MIDDLEMAN ROLE',value:c.middlemanRole?'<@&'+c.middlemanRole+'>':'Not configured',inline:true},
   {name:'🖼️ MEDIA & EMOJIS',value:'Images: **'+c.images.length+'/50**\nCustom emojis: **'+c.emojis.length+'/6**\nPhoto source: '+(c.photoChannel?'<#'+c.photoChannel+'>':'Not set'),inline:true}
  ).setFooter({text:'Automated demo content only • No real reviews are generated'});
 return {embeds:[panel],components:[
  new ActionRowBuilder().addComponents(
   new ButtonBuilder().setCustomId('vd_settings').setLabel('⚙️ Settings').setStyle(ButtonStyle.Primary),
   new ButtonBuilder().setCustomId('vd_channel').setLabel('📢 Channel').setStyle(ButtonStyle.Secondary),
   new ButtonBuilder().setCustomId('vd_images').setLabel('🖼️ Images').setStyle(ButtonStyle.Secondary),
   new ButtonBuilder().setCustomId('vd_photo_channel').setLabel('📥 Photo Channel').setStyle(ButtonStyle.Secondary)),
  new ActionRowBuilder().addComponents(
   new ButtonBuilder().setCustomId('vd_emojis').setLabel('😀 Emojis').setStyle(ButtonStyle.Secondary),
   new ButtonBuilder().setCustomId('vd_test').setLabel('🧪 Preview').setStyle(ButtonStyle.Secondary),
   new ButtonBuilder().setCustomId('vd_refresh').setLabel('🔄 Refresh').setStyle(ButtonStyle.Secondary)),
  new ActionRowBuilder().addComponents(
   new ButtonBuilder().setCustomId('vd_start').setLabel('▶ Start').setStyle(ButtonStyle.Success),
   new ButtonBuilder().setCustomId('vd_pause').setLabel('⏸ Pause').setStyle(ButtonStyle.Danger))
 ]};
}


// ─── embed builder ───
function E(title, desc, footer = C('name')) {
    const description = String(desc ?? '');
    const e = new EmbedBuilder()
        .setTitle(title).setDescription(description.slice(0, 4096))
        .setColor(C('color')).setTimestamp()
        .setFooter({ text: footer });
    // Preserve text beyond Discord's 4,096-character description limit.
    e._descriptionOverflow = description.slice(4096);
    if (C('icon')) e.setThumbnail(C('icon'));
    if (C('banner') && !C('smallBanner')) e.setImage(C('banner'));
    return e;
}
function logs(guild, t, d) {
    const ch = guild.channels.cache.get(C('logsCh'));
    if (ch) ch.send({ embeds: [E('🛡️ ' + t, d)] }).catch(()=>{});
}

// ─── tickets ───
async function mkTicket(guild, user, type) {
    const cat = C('ticketCat') ? guild.channels.cache.get(C('ticketCat')) : null;
    const ch = await guild.channels.create({
        name: (type + '-' + user.username).toLowerCase().slice(0,90),
        type: ChannelType.GuildText,
        parent: cat ? cat.id : undefined,
        topic: 'tix|' + user.id
    });
    await ch.permissionOverwrites.edit(guild.roles.everyone, { ViewChannel: false });
    await ch.permissionOverwrites.edit(user, { ViewChannel: true, SendMessages: true });
    for (const rk of ['mmRole','autommRole','ticketNotifyRole']) {
        const r = guild.roles.cache.get(C(rk));
        if (r) await ch.permissionOverwrites.edit(r, { ViewChannel: true, SendMessages: true });
    }
    db.tix[ch.id] = { creator: user.id, claimer: null, type };
    db.tixCount++;
    save();
    const ticketControls = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ticket_claim').setLabel('Claim').setEmoji('🙋').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('ticket_add').setLabel('Add User').setEmoji('➕').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('ticket_close').setLabel('Close').setEmoji('🔒').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('ticket_transfer').setLabel('Transfer').setEmoji('🔄').setStyle(ButtonStyle.Primary)
    );
    const notifyRoleId = C('ticketNotifyRole');
    const notifyRole = notifyRoleId ? guild.roles.cache.get(notifyRoleId) : null;
    await ch.send({
        content: '<@' + user.id + '>' + (notifyRole ? ' <@&' + notifyRole.id + '>' : ''),
        allowedMentions: { users: [user.id], roles: notifyRole ? [notifyRole.id] : [] },
        embeds: [E('🎫 ' + type + ' Ticket', 'Welcome <@' + user.id + '>! A staff member will be with you shortly.' + (C('mmTosCh') ? '\n\nWhile you wait, read the TOS: <#' + C('mmTosCh') + '>' : ''))],
        components: [ticketControls]
    });
    return ch;
}
const isTicket = ch => ch.topic && ch.topic.startsWith('tix|');
const tixOwner = ch => ch.topic.split('|')[1];

// HTML transcript
function htmlTranscript(channel, msgs) {
    const rows = msgs.map(m =>
        '<div class="msg"><span class="author">' + m.author.tag + '</span>' +
        '<span class="time">' + m.createdAt.toISOString() + '</span>' +
        '<div class="content">' + (m.content || '').replace(/</g,'&lt;').replace(/>/g,'&gt;') + '</div></div>'
    ).join('\n');
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Transcript — ' + channel.name + '</title>' +
    '<style>body{font-family:Segoe UI,Arial;background:#1e1e2e;color:#fff;padding:20px}' +
    '.msg{background:#2a2a3a;border-radius:8px;padding:10px;margin:8px 0}' +
    '.author{font-weight:bold;color:#a855f7}.time{color:#777;font-size:11px;margin-left:8px}' +
    '.content{margin-top:4px}</style></head><body><h1>🎫 ' + channel.name + '</h1>' + rows + '</body></html>';
}

async function shutTicket(ch, who) {
    const info = db.tix[ch.id];
    let msgs = [];
    try { msgs = [...(await ch.messages.fetch({ limit: 100 })).values()].reverse(); } catch(e) {}
    // write html file
    const fname = TDIR + '/transcript-' + ch.id + '.html';
    fs.writeFileSync(fname, htmlTranscript(ch, msgs));
    const tc = ch.guild.channels.cache.get(C('transcriptCh'));
    if (tc) {
        await tc.send({
            embeds: [E('📜 Ticket Transcript',
                '**Closed by:** <@' + who.id + '>\n**Creator:** <@' + (info ? info.creator : tixOwner(ch)) + '>\n**Messages:** ' + msgs.length)],
            files: [fname]
        }).catch(()=>{});
    }
    delete db.tix[ch.id]; save();
    await ch.send({ embeds: [E('🔒 Closing', 'Ticket closes in 5 seconds. Transcript saved.')] });
    setTimeout(() => ch.delete().catch(()=>{}), 5000);
}

// ─── vouches ───
function vp(id) {
    if (!db.vouches[id]) db.vouches[id] = { n: 0, r: 0, rev: [] };
    return db.vouches[id];
}

// ─── auto vouch loops ───
const mmNames = ['Jake','Mia','Leo','Nova','Kai','Zara'];
function loops() {
    setInterval(() => {
        if (!db.autommOn) return;
        const ch = client.channels.cache.get(C('autommCh'));
        if (!ch) return;
        const c = coins[Math.floor(Math.random()*coins.length)];
        ch.send({ embeds: [E(C('logo') + ' Completed Trade',
            '**Middleman:** ' + mmNames[Math.floor(Math.random()*mmNames.length)] +
            '\n**Amount:** ' + db.cfg.cEmojis[c] + ' ' + (Math.random()*0.5+0.01).toFixed(4) + ' ' + c.toUpperCase() +
            '\n**Status:** ✅ Completed & Released')] }).catch(()=>{});
    }, Math.max(1, C('autommMins')) * 60000);

    const scheduleItemVouch=()=>{const c=vouchCfg(),min=Math.max(1,Number(c.minDelay)||5),max=Math.max(min,Number(c.maxDelay)||min);setTimeout(async()=>{if(db.itemOn){const ch=client.channels.cache.get(C('vouchCh'));if(ch&&ch.isTextBased()){try{await ch.send(sampleVouchPayload(ch.guild,await sampleVouchEmbed(ch.guild)));}catch(e){console.error('Sample vouch skipped:',e.message);}}}scheduleItemVouch();},Math.floor((min+Math.random()*(max-min+1))*60000));};scheduleItemVouch();

    // anti-prune live monitor — 3s continuous audit scanner
    setInterval(async () => {
        if (!db.pruneOn) return;
        for (const g of client.guilds.cache.values()) {
            const l = await g.fetchAuditLogs({ type: AuditLogEvent.MemberPrune, limit: 1 }).catch(()=>null);
            const e = l && l.entries.first();
            if (e && Date.now() - e.createdTimestamp < 3000 && !isPO(e.executor.id)) {
                logs(g, '🚨 PRUNE DETECTED', '<@' + e.executor.id + '> just pruned members! Check immediately.');
            }
        }
    }, 3000);
}

// ─── antinuke ───
client.on('roleDelete', async role => {
    const a = (await role.guild.fetchAuditLogs({ type: AuditLogEvent.RoleDelete, limit: 1 })).entries.first();
    if (!a || Date.now() - a.createdTimestamp > 10000) return;
    if (isPO(a.executor.id) || db.wl.manualrole.includes(a.executor.id)) return;
    const mem = await role.guild.members.fetch(a.executor.id).catch(()=>null);
    if (mem && mem.roles.highest.position < role.guild.members.me.roles.highest.position) mem.roles.set([]).catch(()=>{});
    role.guild.roles.create({ name: role.name, color: role.color, permissions: role.permissions }).catch(()=>{});
    logs(role.guild, 'Role Deleted', '<@' + a.executor.id + '> deleted **' + role.name + '** — recreated, roles stripped.');
});
client.on('channelDelete', async ch => {
    const a = (await ch.guild.fetchAuditLogs({ type: AuditLogEvent.ChannelDelete, limit: 1 })).entries.first();
    if (!a || Date.now() - a.createdTimestamp > 10000) return;
    if (isPO(a.executor.id)) return;
    ch.guild.channels.create({ name: ch.name, type: ch.type }).catch(()=>{});
    logs(ch.guild, 'Channel Deleted', '<@' + a.executor.id + '> deleted **#' + ch.name + '** — recreated.');
});
client.on('guildBanAdd', async ban => {
    const a = (await ban.guild.fetchAuditLogs({ type: AuditLogEvent.MemberBanAdd, limit: 1 })).entries.first();
    if (!a || Date.now() - a.createdTimestamp > 10000) return;
    if (isPO(a.executor.id) || a.executor.id === ban.guild.ownerId) return;
    ban.guild.members.unban(ban.user.id, 'antinuke').catch(()=>{});
    logs(ban.guild, 'Ban Reverted', '<@' + a.executor.id + '> banned <@' + ban.user.id + '> — reverted.');
});
client.on('guildMemberAdd', async m => {
    // New Hitter Joined alert
    const sc = m.guild.channels.cache.get(C('staffCh'));
    if (sc) sc.send({ embeds: [E('🔥 New Hitter Joined', 'Welcome <@' + m.id + '> to **' + C('name') + '**!\n**Account created:** <t:' + Math.floor(m.user.createdTimestamp/1000) + ':R>')] }).catch(()=>{});
    // antinuke bot check
    if (!m.user.bot) return;
    const a = (await m.guild.fetchAuditLogs({ type: AuditLogEvent.BotAdd, limit: 1 })).entries.first();
    if (a && !isPO(a.executor.id) && !db.wl.botadd.includes(a.executor.id)) {
        m.kick('unauthorized bot').catch(()=>{});
        logs(m.guild, 'Bot Blocked', m.user.tag + ' kicked (added by <@' + a.executor.id + '>).');
    }
});

// ─── buttons / menus ───
// Save image attachments posted in the configured photo-upload channel.
client.on('messageCreate', message => {
 if(!message.guild||message.author.bot)return;
 const c=vouchCfg();if(!c.photoChannel||message.channel.id!==c.photoChannel)return;
 const urls=message.attachments.filter(a=>(a.contentType||'').startsWith('image/')||/\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(a.url)).map(a=>a.url);
 if(!urls.length)return;
 for(const url of urls){if(!c.images.includes(url)&&c.images.length<50)c.images.push(url);}
 save();
 message.react('📥').catch(()=>{});
});

client.on('interactionCreate', async i => {
 if(i.isChatInputCommand()&&i.commandName==='vouchdashboard'){if(!i.guild||!canManageVouches(i.member))return i.reply({content:'Admins, server owners, and bot owners only.',ephemeral:true});return i.reply({...vouchDashboardPayload(),ephemeral:true});}
 if(i.isButton()&&i.customId.startsWith('vd_')){
  if(!i.guild||!canManageVouches(i.member))return i.reply({content:'No permission.',ephemeral:true});
  if(i.customId==='vd_refresh')return i.update(vouchDashboardPayload());
  if(i.customId==='vd_channel'){
   return i.reply({content:'Choose the channel where automated sample posts should be sent:',components:[new ActionRowBuilder().addComponents(new ChannelSelectMenuBuilder().setCustomId('vd_channel_select').setPlaceholder('Select a text channel').setChannelTypes(ChannelType.GuildText).setMinValues(1).setMaxValues(1))],ephemeral:true});
  }
  if(i.customId==='vd_photo_channel'){
   return i.reply({content:'Choose a channel where you will upload images. New image attachments in that channel will be added to the random image pool (up to 50).',components:[new ActionRowBuilder().addComponents(new ChannelSelectMenuBuilder().setCustomId('vd_photo_channel_select').setPlaceholder('Select your photo upload channel').setChannelTypes(ChannelType.GuildText).setMinValues(1).setMaxValues(1))],ephemeral:true});
  }
  if(i.customId==='vd_emojis'){
   const available=[...i.guild.emojis.cache.values()].slice(0,25);
   if(!available.length)return i.reply({content:'This server has no custom emojis available.',ephemeral:true});
   const options=available.map(e=>({label:e.name.slice(0,100),value:e.id,emoji:{id:e.id,name:e.name}}));
   const menu=new StringSelectMenuBuilder().setCustomId('vd_emoji_select').setPlaceholder('Choose up to 6 server emojis').setMinValues(0).setMaxValues(Math.min(6,options.length)).addOptions(options);
   return i.reply({content:'Select up to 6 custom emojis from this server. Your selection replaces the current list.',components:[new ActionRowBuilder().addComponents(menu)],ephemeral:true});
  }
  if(['vd_start','vd_pause'].includes(i.customId)){db.itemOn=i.customId==='vd_start';save();return i.update(vouchDashboardPayload());}
  if(i.customId==='vd_test'){
   const ch=C('vouchCh')&&client.channels.cache.get(C('vouchCh'));
   if(!ch||!ch.isTextBased())return i.reply({content:'Set a valid channel first.',ephemeral:true});
   await i.deferReply({ephemeral:true});
   try{const embed=await sampleVouchEmbed(i.guild);await ch.send(sampleVouchPayload(i.guild,embed));return i.editReply({content:'Sample posted; the configured middleman role was notified.'});}
   catch(e){console.error('[VOUCH PREVIEW]',e);return i.editReply({content:'Sample could not be posted: '+String(e.message||e).slice(0,1500)});}
  }
  const c=vouchCfg(),settings=i.customId==='vd_settings',m=new ModalBuilder().setCustomId(settings?'vd_settings_modal':'vd_images_modal').setTitle(settings?'Vouch settings':'Manage images');
  if(settings)m.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('ch').setLabel('Posting channel ID').setStyle(TextInputStyle.Short).setRequired(true).setValue(C('vouchCh')||'')),new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('tr').setLabel('Trader role ID').setStyle(TextInputStyle.Short).setRequired(true).setValue(c.traderRole||'')),new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('mm').setLabel('Middleman role ID').setStyle(TextInputStyle.Short).setRequired(true).setValue(c.middlemanRole||'')),new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('delay').setLabel('Min,max delay (minutes)').setStyle(TextInputStyle.Short).setRequired(true).setValue(c.minDelay+','+c.maxDelay)),new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('rate').setLabel('Max sample rating 1–5').setStyle(TextInputStyle.Short).setRequired(true).setValue(String(c.maxRating))));
  else m.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('urls').setLabel('HTTPS image URLs, one per line (max 50)').setStyle(TextInputStyle.Paragraph).setRequired(false).setValue(c.images.join('\n').slice(0,4000))));
  return i.showModal(m);
 }
 if(i.isChannelSelectMenu()&&i.customId==='vd_photo_channel_select'){
  if(!i.guild||!canManageVouches(i.member))return i.reply({content:'No permission.',ephemeral:true});
  const ch=i.channels.first();if(!ch||ch.type!==ChannelType.GuildText)return i.reply({content:'Choose a text channel.',ephemeral:true});
  const c=vouchCfg();c.photoChannel=ch.id;save();return i.update({content:'Photo upload channel set to <#'+ch.id+'>. New image attachments there will be saved automatically.',components:[]});
 }
 if(i.isChannelSelectMenu()&&i.customId==='vd_channel_select'){
  if(!i.guild||!canManageVouches(i.member))return i.reply({content:'No permission.',ephemeral:true});
  const ch=i.channels.first();if(!ch||ch.type!==ChannelType.GuildText)return i.reply({content:'Choose a text channel.',ephemeral:true});
  db.cfg.vouchCh=ch.id;save();return i.update({content:'Vouch sample channel set to <#'+ch.id+'>.',components:[]});
 }
 if(i.isStringSelectMenu()&&i.customId==='vd_emoji_select'){
  if(!i.guild||!canManageVouches(i.member))return i.reply({content:'No permission.',ephemeral:true});
  const c=vouchCfg();c.emojis=i.values.slice(0,6).map(id=>{const e=i.guild.emojis.cache.get(id);return e?e.toString():null;}).filter(Boolean);
  save();return i.update({content:'Saved '+c.emojis.length+'/6 server emojis.',components:[]});
 }
 if(i.isModalSubmit()&&['vd_settings_modal','vd_images_modal'].includes(i.customId)){
  if(!i.guild||!canManageVouches(i.member))return i.reply({content:'No permission.',ephemeral:true});const c=vouchCfg();
  if(i.customId==='vd_settings_modal'){const chId=i.fields.getTextInputValue('ch').trim().replace(/[<#>]/g,''),tr=i.fields.getTextInputValue('tr').trim().replace(/[<@&>]/g,''),mm=i.fields.getTextInputValue('mm').trim().replace(/[<@&>]/g,''),d=i.fields.getTextInputValue('delay').split(',').map(Number),rate=Number(i.fields.getTextInputValue('rate')),ch=i.guild.channels.cache.get(chId);
   if(!ch||!ch.isTextBased())return i.reply({content:'Invalid text channel.',ephemeral:true});if(!i.guild.roles.cache.has(tr)||!i.guild.roles.cache.has(mm))return i.reply({content:'Invalid role ID.',ephemeral:true});if(d.length!==2||!Number.isInteger(d[0])||!Number.isInteger(d[1])||d[0]<1||d[1]<d[0]||d[1]>10080)return i.reply({content:'Use valid delays like 5,40.',ephemeral:true});if(!Number.isInteger(rate)||rate<1||rate>5)return i.reply({content:'Rating must be 1–5.',ephemeral:true});db.cfg.vouchCh=chId;c.traderRole=tr;c.middlemanRole=mm;c.minDelay=d[0];c.maxDelay=d[1];c.maxRating=rate;save();return i.reply({content:'Settings saved.',ephemeral:true});
  }
  const raw=i.fields.getTextInputValue('urls').trim(),urls=raw?raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean):[];if(urls.length>50)return i.reply({content:'Maximum 50 images.',ephemeral:true});if(urls.some(x=>!/^https:\/\//i.test(x)||! /\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(x)))return i.reply({content:'Use HTTPS image URLs ending in png, jpg, jpeg, gif, or webp.',ephemeral:true});c.images=[...new Set(urls)];save();return i.reply({content:'Saved '+c.images.length+' image URLs. Empty list clears them.',ephemeral:true});
 }

    const formFields = {
        mm: [
            ['trade_partner', 'Who are you trading with?', TextInputStyle.Short, true, 'Discord username or user ID'],
            ['trade_items', 'What are you trading?', TextInputStyle.Paragraph, true, 'List both sides of the trade'],
            ['trade_platform', 'Which game / platform?', TextInputStyle.Short, true, 'e.g. Roblox / MM2'],
            ['trade_value', 'Estimated value (optional)', TextInputStyle.Short, false, 'Approximate value, if known'],
            ['trade_extra', 'Anything else staff should know?', TextInputStyle.Paragraph, false, 'Additional details']
        ],
        items: [
            ['item_names', 'Which MM2 items?', TextInputStyle.Paragraph, true, 'List the items you are interested in'],
            ['item_quantity', 'Quantity (optional)', TextInputStyle.Short, false, 'How many?'],
            ['item_platform', 'Your Roblox username', TextInputStyle.Short, true, 'Username only; never share your password'],
            ['item_reference', 'Reference (optional)', TextInputStyle.Short, false, 'Any relevant reference'],
            ['item_extra', 'Additional details', TextInputStyle.Paragraph, false, 'Anything else staff should know?']
        ],
        support: [
            ['support_topic', 'What do you need help with?', TextInputStyle.Short, true, 'Help / application / report / other'],
            ['support_details', 'Describe the issue', TextInputStyle.Paragraph, true, 'Give staff the details they need'],
            ['support_reference', 'Relevant ID (optional)', TextInputStyle.Short, false, 'Ticket / message / transaction reference'],
            ['support_user', 'Relevant username (optional)', TextInputStyle.Short, false, 'Username only'],
            ['support_extra', 'Anything else? (optional)', TextInputStyle.Paragraph, false, 'Additional context']
        ]
    };
    const labels = { mm: 'Middleman Request', items: 'MM2 Item Request', support: 'Support Request' };
    const openForm = (kind) => {
        const modal = new ModalBuilder().setCustomId(kind + '_request_form').setTitle(labels[kind]);
        modal.addComponents(...formFields[kind].map(([id, label, style, required, placeholder]) =>
            new ActionRowBuilder().addComponents(
                new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style)
                    .setRequired(required).setMaxLength(style === TextInputStyle.Paragraph ? 1000 : 100)
                    .setPlaceholder(placeholder)
            )
        ));
        return i.showModal(modal);
    };

    const ticketInfo = i.channel && db.tix[i.channel.id];
    const ticketStaff = (member, info) => {
        if (!member || !info) return false;
        if (member.permissions.has(PermissionFlagsBits.Administrator) || member.id === i.guild?.ownerId) return true;
        const roleKey = /middleman/i.test(info.type) ? 'mmRole'
            : /automm/i.test(info.type) ? 'autommRole'
            : /item/i.test(info.type) ? 'purchaseRole' : 'supportRole';
        const roleId = C(roleKey);
        return Boolean(roleId && member.roles.cache.has(roleId));
    };

    if (i.isButton() && ['ticket_claim','ticket_add','ticket_close','ticket_transfer'].includes(i.customId)) {
        if (!i.guild || !ticketInfo) return i.reply({ content: 'This ticket is not registered or has already closed.', ephemeral: true });
        if (!ticketStaff(i.member, ticketInfo)) return i.reply({ content: 'Only the assigned ticket staff or an administrator can use these controls.', ephemeral: true });
        if (i.customId === 'ticket_claim') {
            if (ticketInfo.claimer && ticketInfo.claimer !== i.user.id) return i.reply({ content: 'This ticket is already claimed by <@' + ticketInfo.claimer + '>.', ephemeral: true });
            ticketInfo.claimer = i.user.id; save();
            await i.channel.send({ embeds: [E('🙋 Ticket Claimed', 'This ticket is now being handled by <@' + i.user.id + '>.')] });
            return i.reply({ content: 'You claimed this ticket.', ephemeral: true });
        }
        if (i.customId === 'ticket_close') {
            await i.reply({ content: 'Closing ticket and saving transcript…', ephemeral: true });
            return shutTicket(i.channel, i.user);
        }
        const modalId = i.customId === 'ticket_add' ? 'ticket_add_modal' : 'ticket_transfer_modal';
        const modal = new ModalBuilder().setCustomId(modalId).setTitle(i.customId === 'ticket_add' ? 'Add a member' : 'Transfer ticket');
        modal.addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder().setCustomId('member_id').setLabel('Discord user ID or @mention').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(30)
        ));
        return i.showModal(modal);
    }

    if (i.isModalSubmit() && ['ticket_add_modal','ticket_transfer_modal'].includes(i.customId)) {
        const info = i.channel && db.tix[i.channel.id];
        if (!i.guild || !info) return i.reply({ content: 'This ticket is no longer active.', ephemeral: true });
        if (!ticketStaff(i.member, info)) return i.reply({ content: 'Only the assigned ticket staff or an administrator can use this control.', ephemeral: true });
        const raw = i.fields.getTextInputValue('member_id').trim();
        const mentionMatch = raw.match(/^<@!?([0-9]{15,22})>$/);
        const idMatch = raw.match(/^([0-9]{15,22})$/);
        const id = mentionMatch?.[1] || idMatch?.[1];
        let member = id ? await i.guild.members.fetch(id).catch(() => null) : null;
        if (!member && raw) {
            const needle = raw.replace(/^@/, '').toLocaleLowerCase();
            const matches = i.guild.members.cache.filter(m =>
                [m.user.username, m.user.tag, m.displayName].some(name => name && name.toLocaleLowerCase() === needle)
            );
            if (matches.size === 1) member = matches.first();
            else if (matches.size > 1) return i.reply({ content: 'That name matches multiple members. Please paste their Discord mention or user ID.', ephemeral: true });
        }
        if (!member) return i.reply({ content: 'Member not found. Paste their Discord mention, user ID, or exact unique username/display name.', ephemeral: true });
        await i.channel.permissionOverwrites.edit(member, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true });
        if (i.customId === 'ticket_transfer_modal') {
            info.claimer = member.id; save();
            await i.channel.send({ content: '🔄 Ticket transferred to <@' + member.id + '> by <@' + i.user.id + '>.' });
        } else {
            await i.channel.send({ content: '➕ <@' + member.id + '> was added to this ticket by <@' + i.user.id + '>.' });
        }
        return i.reply({ content: i.customId === 'ticket_add_modal' ? 'Member added to the ticket.' : 'Ticket transferred.', ephemeral: true });
    }

    if (i.isButton()) {
        const buttons = {
            mm_tix: 'mm',
            item_tix: 'items',
            sup_tix: 'support'
        };
        if (buttons[i.customId]) return openForm(buttons[i.customId]);
        if (i.customId === 'flop_yes') {
            const r = i.guild.roles.cache.get(C('flopRole'));
            if (!r) return i.reply({ content: 'flop role not set', ephemeral: true });
            i.member.roles.add(r).catch(()=>{});
            return i.reply({ embeds: [E('✅ Accepted', 'You agreed to the TOS & Scam Notification. Welcome to **' + C('name') + '**!')], ephemeral: true });
        }
        if (i.customId === 'mm_check') {
            return i.reply({ embeds: [E('🤝 Understanding Check',
                'A **Middleman** holds both sides of a trade and coordinates the exchange. Always verify staff identity and never share passwords, private keys, or recovery codes.')], ephemeral: true });
        }
    }

    if (i.isModalSubmit() && i.customId.endsWith('_request_form')) {
        const kind = i.customId.replace('_request_form', '');
        if (!formFields[kind]) return;
        await i.deferReply({ ephemeral: true });
        const typeNames = { mm: 'Middleman', items: 'MM2 Item Request', support: 'Support' };
        const ch = await mkTicket(i.guild, i.user, typeNames[kind]);
        const values = formFields[kind].map(([id, label]) => {
            const value = i.fields.getTextInputValue(id).trim();
            return '**' + label + '**\n' + (value || 'Not provided');
        });
        await ch.send({
            embeds: [E('📋 ' + typeNames[kind] + ' Details',
                '**Requested by:** <@' + i.user.id + '>\n\n' + values.join('\n\n'))]
        });
        return i.editReply({ content: '✅ Your request was submitted: <#' + ch.id + '>' });
    }

    if (i.isStringSelectMenu() && (i.customId === 'shopmenu' || i.customId === 'shopdirect')) {
        const selected = { mm: 'mm', items: 'items', sup: 'support' }[i.values[0]];
        if (selected) return openForm(selected);
        if (i.values[0] === 'amm') {
            return i.reply({ embeds: [E('🤖 AutoMM Crypto Escrow', 'Automated crypto escrow. Send your deposit, bot confirms, trade releases.')], ephemeral: true });
        }
        if (i.values[0] === 'vch') {
            return i.reply({ embeds: [E('⭐ Vouches', 'Check the server vouches channel for completed trade feedback.')], ephemeral: true });
        }
    }
});

// ─── commands ───
client.on('messageCreate', async msg => {
    if (msg.author.bot || !msg.guild || !msg.content.startsWith('.')) return;
    const parts = msg.content.slice(1).trim().split(/\s+/);
    const cmd = (parts.shift() || '').toLowerCase();
    const args = parts;
    const m = msg.member, g = msg.guild;
    const r = async t => {
        if (typeof t === 'string') return msg.reply({ embeds: [E('ℹ️ ' + C('name'), t)] });
        const first = await msg.reply({ embeds: [t] });
        let remaining = t?._descriptionOverflow || '';
        let page = 2;
        while (remaining.length) {
            // Send continuation pages as separate messages so both the per-embed
            // 4,096-character limit and the per-message 6,000-character limit are respected.
            let cut = Math.min(4096, remaining.length);
            if (cut < remaining.length) {
                const newline = remaining.lastIndexOf('\n', cut);
                if (newline > cut / 2) cut = newline;
            }
            const chunk = remaining.slice(0, cut);
            remaining = remaining.slice(cut).replace(/^\n/, '');
            await msg.channel.send({
                embeds: [E((t.data.title || 'Help') + ' (continued ' + page + ')', chunk, t.data.footer?.text || C('name'))]
            });
            page++;
        }
        return first;
    };
    const men = msg.mentions.members.first();
    const resolveTicketMember = async value => {
        const mention = value?.match(/^<@!?(\d{15,22})>$/);
        const rawId = value?.match(/^(\d{15,22})$/);
        const id = mention?.[1] || rawId?.[1];
        if (id) return g.members.fetch(id).catch(() => null);
        if (!value) return null;
        const needle = value.replace(/^@/, '').toLocaleLowerCase();
        const matches = g.members.cache.filter(member =>
            [member.user.username, member.user.tag, member.displayName].some(name => name && name.toLocaleLowerCase() === needle)
        );
        return matches.size === 1 ? matches.first() : null;
    };
    const time = s => { const u = {s:1,m:60,h:3600,d:86400}; return parseInt(s) * (u[s.slice(-1)] || 60) * 1000; };

    // ══════════ 👑 PRIMARY OWNERS ══════════
    if (cmd === 'addprimaryowner') {
        if (!isPO(m.id)) return r('⛔ Only **Primary Owners** can add Primary Owners.');
        const u = msg.mentions.users.first() || client.users.cache.get(args[0]);
        if (!u) return r('Usage: `.addprimaryowner @user`');
        if (po.primaryOwners.includes(u.id)) return r('already a primary owner');
        po.primaryOwners.push(u.id); savePO();
        return r(E('👑 Primary Owner Added', '<@' + u.id + '> is now a **Primary Owner**.'));
    }
    if (cmd === 'removeprimaryowner') {
        if (!isPO(m.id)) return r('⛔ Only **Primary Owners** can remove Primary Owners.');
        const u = msg.mentions.users.first() || client.users.cache.get(args[0]);
        if (!u || !po.primaryOwners.includes(u.id)) return r('not a primary owner');
        if (po.primaryOwners.length === 1) return r('⛔ can\'t remove the last primary owner');
        po.primaryOwners = po.primaryOwners.filter(x => x !== u.id); savePO();
        return r(E('👑 Primary Owner Removed', '<@' + u.id + '> was removed.'));
    }
    if (cmd === 'primaryowners')
        return r(E('👑 Primary Owners', po.primaryOwners.map(i => '<@' + i + '>').join('\n') || 'none'));

    // ══════════ 🎫 TICKET HANDLING ══════════
    if (cmd === 'claim') {
        if (!isTicket(msg.channel)) return r('not a ticket channel');
        await msg.channel.permissionOverwrites.edit(g.roles.everyone, { ViewChannel: false });
        await msg.channel.permissionOverwrites.edit(m, { ViewChannel: true, SendMessages: true, ManageMessages: true });
        const creator = await g.members.fetch(tixOwner(msg.channel)).catch(()=>null);
        if (creator) await msg.channel.permissionOverwrites.edit(creator, { ViewChannel: true, SendMessages: true });
        if (db.tix[msg.channel.id]) { db.tix[msg.channel.id].claimer = m.id; save(); }
        return r(E('✅ Ticket Claimed', 'Claimed by <@' + m.id + '>. Only you and the ticket creator can see this channel.'));
    }
    if (cmd === 'unclaim') {
        if (!isTicket(msg.channel)) return r('not a ticket channel');
        await msg.channel.permissionOverwrites.edit(g.roles.everyone, { ViewChannel: true });
        if (db.tix[msg.channel.id]) { db.tix[msg.channel.id].claimer = null; save(); }
        return r(E('🔓 Ticket Unclaimed', 'Visibility restored for all staff/middlemen.'));
    }
    if (cmd === 'transfer') {
        if (!isTicket(msg.channel)) return r('not a ticket channel');
        const target = men || await resolveTicketMember(args[0]);
        if (!target) return r('Usage: \`.transfer @user\` — mention the member, paste their ID, or use an exact unique username.');
        await msg.channel.permissionOverwrites.edit(target, { ViewChannel: true, SendMessages: true, ManageMessages: true });
        if (db.tix[msg.channel.id]) { db.tix[msg.channel.id].claimer = target.id; save(); }
        return r(E('🔄 Ticket Transferred', 'Ticket transferred to <@' + target.id + '>. Permissions & claimer updated.'));
    }
    if (cmd === 'close') {
        if (!isTicket(msg.channel)) return r('not a ticket channel');
        return shutTicket(msg.channel, m);
    }
    if (cmd === 'add') {
        if (!isTicket(msg.channel)) return r('not a ticket channel');
        const target = men || await resolveTicketMember(args[0]);
        if (!target) return r('Usage: \`.add @user\` — mention the member, paste their ID, or use an exact unique username.');
        await msg.channel.permissionOverwrites.edit(target, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true });
        return r(E('➕ User Added', '<@' + target.id + '> can now see this ticket.'));
    }
    if (cmd === 'remove') {
        if (!men) return r('Usage: `.remove @user`');
        await msg.channel.permissionOverwrites.edit(men, { ViewChannel: false });
        return r(E('➖ User Removed', '<@' + men.id + '> can no longer see this ticket.'));
    }

    // ══════════ 🛡️ ROLE & TEMP ══════════
    if (cmd === 'temp') {
        const t = men || m;
        if (t.id !== m.id && !isBO(m.id)) return r('⛔ bot owners only');
        const flop = g.roles.cache.get(C('flopRole'));
        if (!flop) return r('flop role not set, use `.floproleset`');
        if (db.temp[t.id]) {
            const ids = db.temp[t.id]; delete db.temp[t.id]; save();
            await t.roles.set(ids).catch(()=>{});
            return r(E('✅ Roles Restored', 'Roles restored for <@' + t.id + '>.'));
        }
        db.temp[t.id] = t.roles.cache.map(x => x.id); save();
        await t.roles.set([flop.id]).catch(()=>{});
        return r(E('🛡️ Temp Mode', '<@' + t.id + '>\'s roles were stripped to the flop role. Run `.temp` again to restore.'));
    }
    if (cmd === 'temprestore') {
        const t = men || m;
        if (db.temp[t.id]) {
            const ids = db.temp[t.id]; delete db.temp[t.id]; save();
            await t.roles.set(ids).catch(()=>{});
            return r(E('✅ Restored', 'Roles restored from saved session for <@' + t.id + '>.'));
        }
        // audit log fallback — find roles given to them recently
        const al = await g.fetchAuditLogs({ type: AuditLogEvent.RoleMemberUpdate, limit: 25 }).catch(()=>null);
        const entries = al ? [...al.entries.values()].filter(e => e.target && e.target.id === t.id) : [];
        if (entries.length) {
            const roleIds = [];
            for (const e of entries) for (const c of e.changes || []) if (c.key === '$add') for (const rr of c.new) roleIds.push(rr.id);
            const roles = roleIds.map(id => g.roles.cache.get(id)).filter(Boolean);
            if (roles.length) {
                await t.roles.add(roles).catch(()=>{});
                return r(E('✅ Restored (Audit Logs)', 'Recovered ' + roles.length + ' roles from audit logs for <@' + t.id + '>.'));
            }
        }
        return r('⚠️ no saved session or audit log entries found for <@' + t.id + '>.');
    }
    if (cmd === 'fill') {
        const t = men || m;
        if (t.id !== m.id && t.roles.highest.position >= m.roles.highest.position && !isPO(m.id))
            return r('⛔ you can only fill roles for members below you');
        const flop = g.roles.cache.get(C('flopRole'));
        if (!flop) return r('flop role not set');
        const give = g.roles.cache.filter(x => x.position < t.roles.highest.position && x.position >= flop.position && !x.managed && x.id !== g.id);
        await t.roles.add(give).catch(()=>{});
        return r(E('✅ Roles Filled', 'Gave ' + give.size + ' staff roles to <@' + t.id + '>.'));
    }

    // ══════════ 🤝 TRADE, VERIFICATION & PROFILES ══════════
    if (cmd === 'w') {
        const t = men || m;
        const v = vp(t.id);
        const perms = [];
        if (t.permissions.has(PermissionFlagsBits.Administrator)) perms.push('Administrator');
        if (t.permissions.has(PermissionFlagsBits.ManageGuild)) perms.push('Manage Server');
        if (t.permissions.has(PermissionFlagsBits.ManageRoles)) perms.push('Manage Roles');
        if (t.permissions.has(PermissionFlagsBits.ManageChannels)) perms.push('Manage Channels');
        if (t.permissions.has(PermissionFlagsBits.BanMembers)) perms.push('Ban Members');
        if (t.permissions.has(PermissionFlagsBits.KickMembers)) perms.push('Kick Members');
        if (t.permissions.has(PermissionFlagsBits.ModerateMembers)) perms.push('Moderate Members');
        if (t.id === g.ownerId) perms.push('Server Owner');
        if (isPO(t.id)) perms.push('👑 Primary Owner');
        if (isBO(t.id)) perms.push('Bot Owner');
        return r(E('👤 ' + t.user.username,
            '**Roles:** ' + (t.roles.cache.filter(x => x.id !== g.id).map(x => '<@&' + x.id + '>').join(', ') || 'none') + '\n' +
            '**Permissions:** ' + (perms.join(', ') || 'none') + '\n' +
            '**Vouches:** ' + v.n + ' | **Rating:** ' + '⭐'.repeat(Math.max(0, Math.min(5, Math.round(v.r)))) + ' (' + v.r.toFixed(1) + ')\n' +
            '**Joined:** <t:' + Math.floor(t.joinedTimestamp/1000) + ':R>'));
    }
    if (cmd === 'vouchstats') {
        const t = men || m;
        const v = vp(t.id);
        const rev = v.rev.slice(-5).map((x,i) => '**' + (i+1) + '.** "' + x + '"').join('\n') || 'no reviews yet';
        return r(E('⭐ Vouch Profile — ' + t.user.username,
            '**Total Vouches:** ' + v.n + '\n**Rating:** ' + v.r.toFixed(1) + '/5 ' + '⭐'.repeat(Math.max(0, Math.min(5, Math.round(v.r)))) + '\n\n**Recent Reviews:**\n' + rev));
    }
    if (cmd === 'vouch') { // everyone can use
        const amt = parseInt(args[0]);
        const rev = args.slice(1).join(' ');
        if (!amt) return r('Usage: `.vouch <amount> [review]`');
        const v = vp(m.id);
        v.n += amt;
        if (rev) v.rev.push(rev);
        save();
        return r(E('✅ Vouch Submitted', '**+' + amt + '** vouches recorded for <@' + m.id + '>.' + (rev ? '\n**Review:** "' + rev + '"' : '')));
    }
    if (cmd === 'mminfo') {
        return msg.reply({ embeds: [E('🤝 What is a Middleman?',
            'A **Middleman** is a trusted third party who holds both sides of a trade and releases them at the same time, preventing scams.')],
            components: [new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('mm_check').setLabel('Understanding Check').setStyle(ButtonStyle.Primary))] });
    }
    if (cmd === 'flop') {
        return msg.reply({ embeds: [E('📜 TOS & Scam Notification', C('tos') + '\n\nClick below to accept.')],
            components: [new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('flop_yes').setLabel('✅ I Agree').setStyle(ButtonStyle.Success))] });
    }
    if (cmd === 'detect') {
        const ch = args[0] ? client.channels.cache.get(args[0]) : msg.channel;
        if (ch) ch.send({ embeds: [E('💰 Deposit Detected', 'A deposit was detected in this AutoMM ticket. Waiting for confirmation...')] });
        return;
    }
    if (cmd === 'confirm') {
        const ch = args[0] ? client.channels.cache.get(args[0]) : msg.channel;
        if (ch) ch.send({ embeds: [E('✅ Payment Confirmed', 'Payment received — **safe to release**!')] });
        return;
    }

    // ══════════ 🔨 MODERATION ══════════
    if (cmd === 'warn') {
        if (!men || !args[1]) return r('Usage: `.warn @user <reason>`');
        if (!db.warns[men.id]) db.warns[men.id] = [];
        const id = Date.now().toString(36);
        db.warns[men.id].push({ id, reason: args.slice(1).join(' '), by: m.id }); save();
        logs(g, 'Warning Issued', '<@' + men.id + '> warned by <@' + m.id + '> — ' + args.slice(1).join(' '));
        return r(E('⚠️ Warning Issued', '<@' + men.id + '> — **' + args.slice(1).join(' ') + '**\nWarn ID: `' + id + '`'));
    }
    if (cmd === 'warnings') {
        const t = men || m;
        const w = db.warns[t.id] || [];
        return r(E('⚠️ Warnings — ' + t.user.username, w.map(x => '`' + x.id + '` — ' + x.reason + ' *(by <@' + x.by + '>)*').join('\n') || 'no active warnings'));
    }
    if (cmd === 'removewarn') {
        if (!args[0]) return r('Usage: `.removewarn <warn_id>`');
        const t = men || m;
        if (db.warns[t.id]) { db.warns[t.id] = db.warns[t.id].filter(x => x.id !== args[0]); save(); }
        return r(E('✅ Warning Deleted', 'Warning `' + args[0] + '` removed.'));
    }
    if (cmd === 'clearwarns') {
        if (!men) return r('Usage: `.clearwarns @user`');
        db.warns[men.id] = []; save();
        return r(E('✅ Warnings Cleared', 'All warnings cleared for <@' + men.id + '>.'));
    }
    if (cmd === 'mute') {
        if (!men || !args[1]) return r('Usage: `.mute @user <time> [reason]`');
        await men.timeout(time(args[1]), args.slice(2).join(' ') || 'no reason');
        return r(E('🔇 Muted', '<@' + men.id + '> muted for **' + args[1] + '** — ' + (args.slice(2).join(' ') || 'no reason')));
    }
    if (cmd === 'unmute') {
        if (!men) return r('Usage: `.unmute @user`');
        await men.timeout(null);
        return r(E('🔊 Unmuted', '<@' + men.id + '> unmuted.'));
    }
    if (cmd === 'kick') {
        if (!men) return r('Usage: `.kick @user [reason]`');
        await men.kick(args.join(' ') || 'no reason');
        logs(g, 'Member Kicked', '<@' + men.id + '> kicked by <@' + m.id + '>');
        return r(E('👢 Kicked', '<@' + men.id + '> was kicked.'));
    }
    if (cmd === 'ban') {
        if (!men) return r('Usage: `.ban @user [reason]`');
        await men.ban({ reason: args.join(' ') || 'no reason' });
        logs(g, 'Member Banned', '<@' + men.id + '> banned by <@' + m.id + '>');
        return r(E('🔨 Banned', '<@' + men.id + '> was banned.'));
    }
    if (cmd === 'unban') {
        if (!args[0]) return r('Usage: `.unban <user_id>`');
        await g.bans.remove(args[0], 'unban cmd').catch(()=>{});
        return r(E('✅ Unbanned', '<@' + args[0] + '> unbanned.'));
    }
    if (cmd === 'roleadd' || cmd === 'roleremove') {
        const role = msg.mentions.roles.first() || g.roles.cache.get(args[1]);
        if (!men || !role) return r('Usage: `.' + cmd + ' @user <role>`');
        if (role.position >= m.roles.highest.position && !isPO(m.id)) return r('⛔ that role is above you (hierarchy check)');
        await (cmd === 'roleadd' ? men.roles.add(role) : men.roles.remove(role));
        return r(E(cmd === 'roleadd' ? '✅ Role Added' : '➖ Role Removed', '<@&' + role.id + '> ' + (cmd === 'roleadd' ? 'added to' : 'removed from') + ' <@' + men.id + '>.'));
    }

    // ══════════ ℹ️ INFO, GUIDES & TOS ══════════
    if (cmd === 'ping') return r('🏓 Pong! Latency **' + client.ws.ping + 'ms**');
    if (cmd === 'stats') {
        const tv = Object.values(db.vouches).reduce((a,v) => a + v.n, 0);
        const openTix = Object.keys(db.tix).length;
        return r(E('📊 ' + C('name') + ' Stats',
            '**Members:** ' + g.memberCount + '\n**Total Vouches:** ' + tv +
            '\n**Tickets Opened (all time):** ' + db.tixCount + '\n**Tickets Open Now:** ' + openTix +
            '\n**Uptime since:** <t:' + Math.floor(client.readyAt/1000) + ':R>'));
    }
    if (cmd === 'wallets')
        return r(E('💰 Escrow Wallets', Object.entries(db.cfg.wallets).map(([c,a]) => db.cfg.cEmojis[c] + ' **' + c.toUpperCase() + ':** `' + (a || 'not set') + '`').join('\n')));
    if (cmd === 'tos') return r(E('📜 Terms of Service', C('tos')));
    if (cmd === 'tradingtos') return msg.reply({ embeds: [E('📜 Trading Terms of Service', C('ttos'))],
        components: [new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('mm_tix').setLabel('🎫 Request a Middleman').setStyle(ButtonStyle.Primary))] });
    if (cmd === 'avoidscams') return r(E('🛡️ Scam Awareness & Prevention',
        '**1.** Always use a verified Middleman\n**2.** Never go first without escrow\n**3.** Check vouches with `.vouchstats`\n**4.** Watch out for impersonators — verify IDs\n**5.** Too good to be true = scam'));
    if (cmd === 'supporttos') return r(E('🎫 Support & Scam Reporting TOS — 9 Sections',
        '**1. Opening a Ticket** — One ticket per issue, be patient.\n' +
        '**2. Response Times** — Staff respond when available; pinging delays it.\n' +
        '**3. Scam Reports** — Provide full proof: screenshots, IDs, trade details.\n' +
        '**4. False Reports** — Knowingly false reports = warning or ban.\n' +
        '**5. MM Applications** — Apply via support ticket, meet vouch requirements.\n' +
        '**6. Refunds** — Handled case-by-case with proof of the issue.\n' +
        '**7. Staff Conduct** — Report staff misconduct to a Primary Owner.\n' +
        '**8. Chargebacks** — Chargeback after receiving items = permanent ban.\n' +
        '**9. Agreement** — Using support means you accept these terms.'));
    if (cmd === 'rules') return r(E('📋 Server Rules',
        '**1.** Be respectful\n**2.** No scamming — instant ban\n**3.** Use middlemen for trades\n**4.** No spam or advertising\n**5.** Follow Discord TOS'));

    // ══════════ 👑 BOT OWNERSHIP & CROSS-MEMBER ══════════
    if (cmd === 'addbotowner') {
        // Server Owner, Highest role, or User ID only
        const highestRole = m.roles.highest;
        const allowed = isPO(m.id) || m.id === g.ownerId ||
            highestRole.position === g.roles.highest.position && highestRole.id !== g.id;
        if (!allowed) return r('⛔ Server Owner, highest role holder, or Primary Owner only.');
        const u = msg.mentions.users.first() || client.users.cache.get(args[0]);
        if (!u) return r('Usage: `.addbotowner @user`');
        if (!db.botOwners.includes(u.id)) { db.botOwners.push(u.id); save(); }
        return r(E('👑 Bot Owner Added', '<@' + u.id + '> now has Bot Owner authority.'));
    }
    if (cmd === 'removebotowner') {
        const u = msg.mentions.users.first() || client.users.cache.get(args[0]);
        db.botOwners = db.botOwners.filter(x => x !== (u && u.id)); save();
        return r(E('👑 Bot Owner Removed', 'Bot Owner status removed.'));
    }
    if (cmd === 'botowners') return r(E('👑 Authorized Bot Owners', db.botOwners.map(i => '<@' + i + '>').join('\n') || 'none'));

0
    if (cmd === 'forcegiveroles') {
        if (!isBO(m.id)) return r('⛔ bot owners only');
        if (!men) return r('Usage: `.forcegiveroles @user @role...`');
        await men.roles.add(msg.mentions.roles).catch(()=>{});
        return r(E('✅ Roles Force-Assigned', msg.mentions.roles.map(x => '<@&' + x.id + '>').join(', ') + ' → <@' + men.id + '>'));
    }

    // ══════════ 💎 AUTOMM CRYPTO VOUCHES ══════════
    if (cmd === 'autommvouchtest') {
        if (!isBO(m.id) && !isAdm(m)) return r('⛔ bot owners & admins only');
        const ch = client.channels.cache.get(C('autommCh'));
        if (!ch) return r('automm vouch channel not set (`.autommvouchchannel`)');
        const c = coins[Math.floor(Math.random()*coins.length)];
        ch.send({ embeds: [E(C('logo') + ' Completed Trade (TEST)',
            '**Amount:** ' + db.cfg.cEmojis[c] + ' ' + (Math.random()*0.5).toFixed(4) + ' ' + c.toUpperCase() + '\n**Status:** ✅ Completed')] });
        return;
    }
    if (cmd === 'autommvouchstop' || cmd === 'autommvouchstart') {
        if (!isBO(m.id) && !isAdm(m)) return r('⛔ bot owners & admins only');
        db.autommOn = cmd === 'autommvouchstart'; save();
        return r(E(cmd === 'autommvouchstop' ? '⏸️ AutoMM Loop Stopped' : '▶️ AutoMM Loop Resumed', 'AutoMM crypto vouch loop ' + (cmd === 'autommvouchstop' ? 'stopped' : 'resumed') + '.'));
    }
    if (cmd === 'autommvouchchannel') {
        if (!isAdm(m)) return r('⛔ admin/owner only');
        if (!args[0]) return r('Usage: `.autommvouchchannel <channel_id>`');
        db.cfg.autommCh = args[0]; save();
        return r(E('✅ Channel Set', 'AutoMM crypto vouch channel → <#' + args[0] + '>.'));
    }
    if (cmd === 'autommvouchsendintervaltime') {
        if (!isAdm(m)) return r('⛔ admin/owner only');
        const n = parseInt(args[0]);
        if (!n) return r('Usage: `.autommvouchsendintervaltime <minutes>`');
        db.cfg.autommMins = n; save();
        return r(E('✅ Interval Set', 'AutoMM interval → **' + n + ' minutes**. Restart to apply.'));
    }

    // ══════════ 🌟 ITEM AUTO-VOUCH ══════════
    if (cmd === 'vouchtest') {
        if (!isBO(m.id) && !isAdm(m)) return r('⛔ bot owners & admins only');
        const ch=client.channels.cache.get(C('vouchCh'));if(!ch||!ch.isTextBased())return r('item vouch channel not set');
        try{await ch.send(sampleVouchPayload(g,await sampleVouchEmbed(g)));return r('Automated sample posted; the configured middleman role was notified.');}catch(e){return r('Sample not sent: '+e.message);}
    }
    if (cmd === 'vouchstop' || cmd === 'vouchstart') {
        if (!isBO(m.id) && !isAdm(m)) return r('⛔ bot owners & admins only');
        db.itemOn = cmd === 'vouchstart'; save();
        return r(E(cmd === 'vouchstop' ? '⏸️ Item Loop Paused' : '▶️ Item Loop Resumed', 'Item auto-vouch loop ' + (cmd === 'vouchstop' ? 'paused' : 'resumed') + '.'));
    }
    if (cmd === 'vouchchannelset') {
        if (!isAdm(m)) return r('⛔ admin/owner only');
        if (!args[0]) return r('Usage: `.vouchchannelset <channel_id>`');
        db.cfg.vouchCh = args[0]; save();
        return r(E('✅ Channel Set', 'Item vouch channel → <#' + args[0] + '>.'));
    }
    if (cmd === 'settvouchinterval') {
        if (!isAdm(m)) return r('⛔ admin/owner only');
        const n = parseInt(args[0]);
        if (!n) return r('Usage: `.settvouchinterval <minutes>`');
        db.cfg.itemMins = n; save();
        return r(E('✅ Interval Set', 'Item vouch interval → **' + n + ' minutes**. Restart to apply.'));
    }
    if (cmd === 'setlogofortradecompleted') {
        if (!isAdm(m)) return r('⛔ admin/owner only');
        db.cfg.logo = args[0] || '✅'; save();
        return r(E('✅ Logo Set', 'Trade completed logo → ' + (args[0] || '✅')));
    }
    if (cmd === 'addrobloxitem') {
        if (!isAdm(m)) return r('⛔ admin/owner only');
        const nm = args.join(' ');
        if (!nm) return r('Usage: `.addrobloxitem <name>`');
        db.cfg.items.push(nm); save();
        return r(E('✅ Item Added', '**' + nm + '** added to the random trade pool.'));
    }

    // ══════════ 📌 INTERACTIVE PANELS ══════════
    if (['mmpanel','supportpanel','automm','panel','shop'].includes(cmd)) {
        if (!isBO(m.id) && !isAdm(m)) return r('⛔ bot owners & admins only');
        if (cmd === 'mmpanel') return msg.channel.send({ embeds: [E('🤝 Middleman Request',
            'Need a middleman for your trade? Click below and we\'ll get one for you.' +
            (C('mmTosCh') ? '\n\n📜 TOS: <#' + C('mmTosCh') + '>' : '') +
            (C('vouchCh') ? '\n⭐ Vouches: <#' + C('vouchCh') + '>' : ''))],
            components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('mm_tix').setLabel('🎫 Request Middleman').setStyle(ButtonStyle.Primary))] });
        if (cmd === 'supportpanel') return msg.channel.send({ embeds: [E('🎫 Support Center',
            'Need help, applying for staff, or reporting an issue? Complete the short form and our team will assist you.')],
            components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('sup_tix').setLabel('🎫 Open Support Ticket').setStyle(ButtonStyle.Secondary))] });
        if (cmd === 'automm') return msg.channel.send({ embeds: [E('🤖 Automated Crypto Escrow',
            'Send your deposit to one of our wallets:\n\n' + Object.entries(db.cfg.wallets).map(([c,a]) => db.cfg.cEmojis[c] + ' **' + c.toUpperCase() + ':** \`' + (a || '—') + '\`').join('\n') + '\n\nThen open a ticket — the bot will detect your deposit and confirm release.')] });
        if (cmd === 'panel') return msg.channel.send({ embeds: [E('🛒 ' + C('name'), 'Welcome to **' + C('name') + '** — choose a service to open its request form.')],
            components: [new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder().setCustomId('shopmenu').setPlaceholder('Select a product...')
                    .addOptions(
                        { label: 'Middleman Service', value: 'mm', emoji: '🤝' },
                        { label: 'AutoMM Crypto Escrow', value: 'amm', emoji: '🤖' },
                        { label: 'MM2 Items', value: 'items', emoji: '🎁' },
                        { label: 'Support', value: 'sup', emoji: '🎫' },
                        { label: 'Vouches', value: 'vch', emoji: '⭐' }))] });
        // .shop — direct dropdown catalogue
        return msg.channel.send({ components: [new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder().setCustomId('shopdirect').setPlaceholder('🛒 ' + C('name') + ' — browse the catalogue...')
                .addOptions(
                    { label: 'Middleman Service', value: 'mm', emoji: '🤝', description: 'Trusted MM for your trade' },
                    { label: 'AutoMM Crypto Escrow', value: 'amm', emoji: '🤖', description: 'Automated crypto escrow' },
                    { label: 'MM2 Items', value: 'items', emoji: '🎁', description: 'Browse & buy items' },
                    { label: 'Support', value: 'sup', emoji: '🎫', description: 'Help, applications, reports' },
                    { label: 'Vouches', value: 'vch', emoji: '⭐', description: 'See completed trades' }))] });
    }

    // ══════════ 🔒 SERVER ROLES & TICKET SETUP ══════════
    const setup = {
        middlemanroleset:'mmRole', autommroleset:'autommRole', floproleset:'flopRole',
        setflopacceptrole:'flopRole', purchaseroleset:'purchaseRole', supportroleset:'supportRole',
        ticketnotifyroleset:'ticketNotifyRole',
        ticketset:'ticketCat', tickettranscriptsset:'transcriptCh',
        mmtoschannel:'mmTosCh', mmvouchchannel:'vouchCh',
        setstaffchatchannel:'staffCh', setlogschannel:'logsCh'
    };
    if (setup[cmd]) {
        if (!isAdm(m)) return r('⛔ server owner / admin only');
        const v = msg.mentions.roles.first()?.id || msg.mentions.channels.first()?.id || args[0];
        if (!v) return r('Usage: `.' + cmd + ' <role/channel/id>`');
        db.cfg[setup[cmd]] = v; save();
        return r(E('✅ Setting Saved', '**' + setup[cmd] + '** configured.'));
    }

    // ══════════ 🔒 BRANDING, TEXT & WALLETS ══════════
    const brand = { setshopname:'name', setbanner:'banner', seticon:'icon', thumbnailset:'icon', setembedcolor:'color' };
    if (brand[cmd]) {
        if (!isAdm(m)) return r('⛔ server owner / admin only');
        db.cfg[brand[cmd]] = args.join(' '); save();
        return r(E('✅ Branding Updated', '**' + brand[cmd] + '** updated.'));
    }
    if (cmd === 'smallbanner') {
        if (!isAdm(m)) return r('⛔ admin only');
        db.cfg.smallBanner = args[0] === 'on'; save();
        return r(E('✅ Banner Mode', 'Compact banner mode: **' + args[0] + '**'));
    }
    if (cmd === 'setcryptoemoji') {
        if (!isAdm(m)) return r('⛔ admin only');
        if (!coins.includes((args[0]||'').toLowerCase())) return r('Usage: `.setcryptoemoji <btc/eth/ltc/sol/usdt/usdc> <emoji>`');
        db.cfg.cEmojis[args[0].toLowerCase()] = args[1]; save();
        return r(E('✅ Emoji Set', args[0].toUpperCase() + ' → ' + args[1]));
    }
    if (cmd === 'setaddy') {
        if (!isAdm(m)) return r('⛔ admin only');
        if (!coins.includes((args[0]||'').toLowerCase())) return r('Usage: `.setaddy <coin> <address>`');
        db.cfg.wallets[args[0].toLowerCase()] = args[1]; save();
        return r(E('✅ Wallet Set', args[0].toUpperCase() + ' escrow address configured.'));
    }
    if (cmd === 'tosset') { if (!isAdm(m)) return r('⛔ admin only'); db.cfg.tos = args.join(' '); save(); return r(E('✅ TOS Updated', 'TOS text saved.')); }
    if (cmd === 'supporttosset') { if (!isAdm(m)) return r('⛔ admin only'); db.cfg.stos = args.join(' '); save(); return r(E('✅ Support TOS Updated', 'Saved.')); }

    // ══════════ 🛡️ ANTINUKE WHITELIST ══════════
    if (cmd === 'whitelistshow')
        return r(E('🛡️ Antinuke Whitelist',
            '**Bot Add:** ' + (db.wl.botadd.map(i => '<@' + i + '>').join(', ') || 'none') + '\n' +
            '**Manual Role:** ' + (db.wl.manualrole.map(i => '<@' + i + '>').join(', ') || 'none') + '\n' +
            '**Bot Owners:** ' + (db.botOwners.map(i => '<@' + i + '>').join(', ') || 'none') + '\n' +
            '**Primary Owners:** ' + po.primaryOwners.map(i => '<@' + i + '>').join(', ')));
    if (cmd === 'whitelistmanualrole' || cmd === 'removewhitelistmanualrole') {
        if (!isAdm(m)) return r('⛔ admin only');
        const u = msg.mentions.users.first();
        if (!u) return r('Usage: `.' + cmd + ' @user`');
        if (cmd === 'whitelistmanualrole') { if (!db.wl.manualrole.includes(u.id)) db.wl.manualrole.push(u.id); }
        else db.wl.manualrole = db.wl.manualrole.filter(x => x !== u.id);
        save();
        return r(E('✅ Whitelist Updated', 'Manual role whitelist updated for <@' + u.id + '>.'));
    }
    if (cmd === 'whitelistbotadd' || cmd === 'removewhitelistbotadd') {
        if (!isAdm(m)) return r('⛔ admin only');
        const u = msg.mentions.users.first();
        if (!u) return r('Usage: `.' + cmd + ' @user`');
        if (cmd === 'whitelistbotadd') { if (!db.wl.botadd.includes(u.id)) db.wl.botadd.push(u.id); }
        else db.wl.botadd = db.wl.botadd.filter(x => x !== u.id);
        save();
        return r(E('✅ Whitelist Updated', 'Bot add whitelist updated for <@' + u.id + '>.'));
    }

    // ══════════ 🔒 ANTINUKE, RECOVERY & SYNC ══════════
    if (cmd === 'prunestats') {
        if (!isAdm(m)) return r('⛔ admin only');
        db.pruneOn = !db.pruneOn; save();
        const l = await g.fetchAuditLogs({ type: AuditLogEvent.MemberPrune, limit: 5 }).catch(()=>null);
        const recent = (l && l.entries.map(e => '<@' + e.executor.id + '> pruned members <t:' + Math.floor(e.createdTimestamp/1000) + ':R>').join('\n')) || 'no recent prunes';
        return r(E('🛡️ Anti-Prune Monitor',
            '**Live scanner:** ' + (db.pruneOn ? '🟢 ON (3s audit scanner active)' : '🔴 OFF') + '\n\n**Recent prunes:**\n' + recent + '\n\n*Run `.prunestats` again to toggle.*'));
    }
    if (cmd === 'save') {
        if (!isAdm(m)) return r('⛔ server owner / admin only');
        const bk = {
            roles: g.roles.cache.map(x => ({ name: x.name, color: x.color, perms: x.permissions.bitfield.toString() })),
            chans: g.channels.cache.map(x => ({ name: x.name, type: x.type })),
            members: g.members.cache.map(x => ({ id: x.id, roles: x.roles.cache.filter(rr => rr.id !== g.id).map(rr => rr.name) }))
        };
        fs.writeFileSync(BK, JSON.stringify(bk, null, 4));
        return r(E('💾 Backup Saved', bk.roles.length + ' roles, ' + bk.chans.length + ' channels, ' + bk.members.length + ' members backed up to backup.json.'));
    }
    if (cmd === 'restore') {
        if (!isAdm(m)) return r('⛔ server owner / admin only');
        if (!fs.existsSync(BK)) return r('no backup found — run `.save` first');
        const b = JSON.parse(fs.readFileSync(BK, 'utf8'));
        await r(E('♻️ Restoring...', 'Recreating roles and channels from backup...'));
        for (const x of b.roles) if (!g.roles.cache.some(y => y.name === x.name))
            await g.roles.create({ name: x.name, color: x.color, permissions: BigInt(x.perms) }).catch(()=>{});
        for (const x of b.chans) if (!g.channels.cache.some(y => y.name === x.name))
            await g.channels.create({ name: x.name, type: x.type }).catch(()=>{});
        return r(E('✅ Restore Complete', 'Full server recovery from backup.json done.'));
    }
    if (cmd === 'sync') {
        if (!isAdm(m)) return r('⛔ server owner / admin only');
        const gid = args[0];
        if (gid && client.guilds.cache.has(gid)) {
            const gg = client.guilds.cache.get(gid);
            await gg.commands.set([]).catch(()=>{});
            return r(E('🔄 Synced', 'Slash commands force-synced to guild `' + gid + '`.'));
        }
        await client.application.commands.set([]);
        return r(E('🔄 Synced', 'Slash commands force-synced' + (gid ? ' (guild `' + gid + '` not found — global sync instead)' : ' globally.') + '.'));
    }

    // ══════════ HELP ══════════
    if (cmd === 'help') {
        return r(E('SkyCoach Bot — Middleman & Staff Help',
            'Welcome to the Middleman & Staff Command Center!\nBelow are all commands available for Middlemen, Ticket Handlers, and Members.\n\n' +
            '👑 Looking for Administrator & Server Setup commands? Run `.help2`.\n\n' +
            '🎫 **Ticket Handling Commands**\n' +
            '`.claim` — Claims the ticket (restricts visibility so only you and ticket creator see it)\n' +
            '`.unclaim` — Unclaims ticket and restores visibility for all staff/middlemen\n' +
            '`.transfer [@user]` (or /transfer) — Transfers ticket to another middleman, updating permissions & claimer\n' +
            '`.close` — Closes the ticket, generates HTML transcript, and deletes in 5s\n' +
            '`.add [@user]` — Adds a user to the current ticket channel\n' +
            '`.remove [@user]` — Removes a user from the current ticket channel\n\n' +
            '🛡️ **Role & Temp Commands**\n' +
            '`.temp` — Temporarily strips your roles down to flop accept role; run `.temp` again to restore them\n' +
            '`.temprestore [optional @user]` — Restores stripped roles from saved session or audit logs\n' +
            '`.fill [optional @user]` — Used by roles above flop role: fills all staff roles below your highest role down to flop role (e.g. gives missing Middleman, Head MM, Moderator)\n\n' +
            '🤝 **Trade, Verification & Profiles**\n' +
            '`.w [optional @user]` — Detailed user profile, roles & permissions (Flop role & above)\n' +
            '`.vouchstats [optional @user]` — Displays member vouch profile with star rating, vouches, and reviews\n' +
            '`.vouch <amount> [review]` — Submits a completed trade vouch\n' +
            '`.mminfo` — Explains what a Middleman is and sends the Understanding Check\n' +
            '`.flop` — Sends the Terms of Service & Scam Notification agreement prompt\n' +
            '`.detect [channel_id]` — Sends deposit detected notice in an AutoMM ticket\n' +
            '`.confirm [channel_id]` — Confirms payment received and safe to release in AutoMM\n\n' +
            '🔨 **Moderation & Role Management**\n' +
            '`.warn @user <reason>` — Issue official warning to a member\n' +
            '`.warnings [optional @user]` — View member\'s active warnings & IDs\n' +
            '`.removewarn <warn_id>` — Delete a warning by ID\n' +
            '`.clearwarns @user` — Clear all active warnings for a member\n' +
            '`.mute @user <time> [reason]` — Timeout member (e.g. 10m, 1h, 1d)\n' +
            '`.unmute @user` — Remove active timeout\n' +
            '`.kick @user [reason]` — Kick member from server with security logging\n' +
            '`.ban @user [reason]` — Ban member from server with security logging\n' +
            '`.unban <user_id>` — Unban user by numeric ID\n' +
            '`.roleadd @user <role>` / `.roleremove @user <role>` — Assign or revoke roles (hierarchy check)\n\n' +
            'ℹ️ **Information, Guides & TOS**\n' +
            '`.ping` — Checks Discord bot latency and API heartbeat\n' +
            '`.stats` — Displays server metrics, ticket stats, and member count\n' +
            '`.wallets` — Shows configured escrow wallet addresses\n' +
            '`.tos` — Sends server Terms of Service\n' +
            '`.tradingtos` — Sends trading Terms of Service panel\n' +
            '`.avoidscams` — Scam awareness and prevention guide\n' +
            '`.supporttos` — Displays the 9-section Support & Scam Reporting TOS\n' +
            '`.rules` — Server rules and guidelines',
            'SkyCoach Bot • Run .help2 for Administrator & Whitelist Commands'
        ));
    }
    
    if (cmd === 'help2') {
        return r(E('SkyCoach Bot — Administrator & Owner Help',
            'Full administration, automated vouches, server setup, and anti-nuke controls.\n\n' +
            '✨ Bot Owners can use commands on different people (`.temp @user`, `.fill @user`, `.vouchset @user` ...), launch panels, and run tests.\n' +
            '🔒 Bot Owners CANNOT modify role sets, server settings (`.set`), or antinuke recovery (`.save`/`.restore`/`.sync`).\n\n' +
            '🤝Looking for Middleman & Ticket Staff commands? Run `.help`.*\n\n' +
            '👑 **Bot Ownership & Cross-Member Controls**\n' +
            '`.addbotowner [@user/ID]` — Grants Bot Owner authority (Server Owner, Highest role, or User ID only)\n' +
            '`.removebotowner [@user/ID]` — Removes Bot Owner status\n' +
            '`.botowners` — Lists all authorized Bot Owners\n' +
            '`.vouchset [@user] [amount] [rating]` — Sets custom vouches & star rating for a member (e.g. `.vouchset 342 4.8`)\n' +
            '`.vouchstats [@user]` — Displays official Vouch Profile with reviews\n' +
            '`.forcegiveroles [@user] [@roles...]` — Force assigns roles to any member\n' +
            '`.temp [@user]` / `.temprestore [@user]` — Manage temp role strip/restore on any member\n' +
            '`.fill [@user]` — Fill missing staff roles down to flop role for any member\n\n' +
            '💎 **AutoMM Crypto Completed Trade Vouches**\n' +
            '`.autommvouchtest` — Instantly sends a test AutoMM completed trade embed (Bot Owners & Admins)\n' +
            '`.autommvouchstop` / `.autommvouchstart` — Stops or resumes AutoMM loop (Bot Owners & Admins)\n' +
            '🔒 `.autommvouchchannel [channel_id]` — Sets auto crypto trade vouch channel (Admin/Owner only)\n' +
            '🔒 `.autommvouchsendintervaltime [time]` — Sets interval (e.g. 5 minutes, 10m) (Admin/Owner only)\n\n' +
            '🌟 **Item & Roblox Auto-Vouch System**\n' +
            '`.vouchtest` — Instantly dispatches a test Roblox item completed trade (Bot Owners & Admins)\n' +
            '`.vouchstop` / `.vouchstart` — Pauses or resumes item auto-vouch loop (Bot Owners & Admins)\n' +
            '🔒 `.vouchchannelset [channel_id]` — Sets auto trade vouch channel (Admin/Owner only)\n' +
            '🔒 `.settvouchinterval [time]` — Sets interval (e.g. 10 minutes, 30 minutes) (Admin/Owner only)\n' +
            '🔒 `.setlogofortradecompleted [emoji]` — Sets trade completed emoji/logo (e.g. ✅, 💎) (Admin/Owner only)\n' +
            '🔒 `.addrobloxitem [name]` — Adds custom items to the random trade pool (Admin/Owner only)\n\n' +
            '📌 **Interactive Panels (Bot Owners & Admins)**\n' +
            '`.mmpanel` — Sends Middleman Ticket request panel\n' +
            '`.supportpanel` — Support, MM Application & Scam Report panel\n' +
            '`.automm` — Sends Automated Crypto Escrow panel\n' +
            '`.panel` — Main shop panel with 5 product options\n' +
            '`.shop` — Direct shop dropdown catalogue\n' +
            '`.rules` / `.tos` / `.supporttos` — Server rules and Terms of Service panels\n\n' +
            '🔒 **Server Roles & Ticket Setup (Server Owner / Admin ONLY)**\n' +
            '🔒 `.middlemanroleset [@role]` — Sets the Middleman role\n' +
            '🔒 `.autommroleset [@role]` — Sets the AutoMM staff role\n' +
            '🔒 `.floproleset [@role]` (or `.setflopacceptrole`) — Sets Flop / Client base role\n' +
            '🔒 `.purchaseroleset [@role]` / `.supportroleset [@role]` — Sets sales & support roles\n' +
            '🔒 `.ticketset [category_id]` — Sets Category ID where tickets open\n' +
            '🔒 `.tickettranscriptsset [#channel]` — Sets channel for transcripts\n' +
            '🔒 `.mmtoschannel [#channel]` / `.mmvouchchannel [#channel]` — Sets channels in `.mmpanel`\n\n' +
            '🔒 **Branding, Text & Crypto Wallets (Server Owner / Admin ONLY)**\n' +
            '🔒 `.setshopname [name]` — Sets the service/market name (e.g. Haunts MM)\n' +
            '🔒 `.setbanner [url]` — Sets panel banner image or GIF\n' +
            '🔒 `.seticon [url]` (or `.thumbnailset`) — Sets top-right panel icon\n' +
            '🔒 `.setembedcolor [hex]` — Sets embed sidebar color\n' +
            '🔒 `.setcryptoemoji [coin] [emoji]` — Sets custom emoji for btc, eth, ltc, sol, usdt, usdc\n' +
            '🔒 `.setaddy [coin] [address]` — Configures payment escrow addresses\n' +
            '🔒 `.setstaffchatchannel [#channel]` — Sets staff channel for New Hitter Joined alerts\n' +
            '🔒 `.tosset` / `.supporttosset` — Customizes TOS text\n' +
            '🔒 `.smallbanner [on/off]` — Toggles compact banner mode across all panels\n\n' +
            '🛡️ **Antinuke Whitelist & Security**\n' +
            '`.whitelistshow` — Display all whitelisted users and their privileges (botadd, manualrole, botowner)\n' +
            '`.whitelistmanualrole @user` — Whitelist a user to assign roles manually without antinuke auto-demotion\n' +
            '`.removewhitelistmanualrole @user` — Revoke manual role assignment whitelist\n' +
            '`.whitelistbotadd @user` — Whitelist a user to invite bots to the server\n' +
            '`.removewhitelistbotadd @user` — Revoke bot add whitelist\n' +
            '🔒 `.setlogschannel [#channel]` — Configure security and moderation event logs channel\n\n' +
            '🔒 **Antinuke, Recovery & Sync (Server Owner / Admin ONLY)**\n' +
            '🛡️ `.prunestats` — Anti-Prune live monitor (3s continuous audit scanner + sub-second gateway sentry)\n' +
            '🔒 `.save` — Backs up all channels, roles, and member roles to backup.json\n' +
            '🔒 `.restore` — Full server recovery from backup\n' +
            '🔒 `.sync [guild_id]` — Force syncs slash commands',
            'SkyCoach Bot — Administrator & Owner Help'
        ));
    }
});

client.once('ready',async()=>{console.log('logged in as '+client.user.tag);loops();try{const cs=await client.application.commands.fetch(),old=cs.find(x=>x.name==='vouchdashboard');if(old)await old.edit({description:'Open the automated vouch sample dashboard'});else await client.application.commands.create({name:'vouchdashboard',description:'Open the automated vouch sample dashboard'});console.log('/vouchdashboard registered');}catch(e){console.error('Dashboard slash registration failed:',e);}});

const BOT_TOKEN = process.env.TOKEN || process.env.DISCORD_TOKEN;
if (!BOT_TOKEN) {
    console.error('Missing bot token. Set TOKEN or DISCORD_TOKEN in the hosting environment.');
    process.exit(1);
}
client.login(BOT_TOKEN);
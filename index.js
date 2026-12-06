
require('dotenv').config();

const http = require('http');
const {
  Client,
  GatewayIntentBits
} = require('discord.js');

const {
  joinVoiceChannel,
  VoiceConnectionStatus,
  entersState
} = require('@discordjs/voice');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates
  ]
});

// Render web server
const PORT = process.env.PORT || 3000;

http.createServer((req, res) => {
  res.writeHead(200);
  res.end('Discord bot is running!');
}).listen(PORT, '0.0.0.0', () => {
  console.log(`Web server running on port ${PORT}`);
});

let connection = null;
let connecting = false;
let retryTimer = null;

const RECONNECT_DELAY = 10000;

async function connectToVoice(guild) {
  if (connecting) return;

  connecting = true;

  try {
    // Find your voice channel
    const channels = await guild.channels.fetch();

    const channel = channels.find(
      c =>
        c &&
        c.name.toLowerCase() === 'kit-corner' &&
        c.isVoiceBased()
    );

    if (!channel) {
      console.log('Voice channel not found. Retrying...');
      scheduleReconnect(guild);
      return;
    }

    console.log('Found voice channel:', channel.name);

    // Clean up an old connection
    if (connection) {
      connection.destroy();
      connection = null;
    }

    // Join voice
    const newConnection = joinVoiceChannel({
      channelId: channel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: true,
      selfMute: false
    });

    connection = newConnection;

    newConnection.on('error', error => {
      console.error('Voice error:', error);
    });

    newConnection.on(
      VoiceConnectionStatus.Disconnected,
      () => {
        console.log('Bot disconnected from voice!');
        scheduleReconnect(guild);
      }
    );

    // Wait until Discord confirms connection
    await entersState(
      newConnection,
      VoiceConnectionStatus.Ready,
      30000
    );

    console.log('SUCCESS: Bot is now in Kit-Corner!');

  } catch (error) {
    console.error('Voice connection failed:', error);

    if (connection) {
      connection.destroy();
      connection = null;
    }

    scheduleReconnect(guild);

  } finally {
    connecting = false;
  }
}

function scheduleReconnect(guild) {
  if (retryTimer) return;

  console.log('Reconnecting in 10 seconds...');

  retryTimer = setTimeout(() => {
    retryTimer = null;

    if (connection) {
      connection.destroy();
      connection = null;
    }

    connectToVoice(guild);
  }, RECONNECT_DELAY);
}

// Bot startup
client.once('ready', async () => {
  console.log(`${client.user.tag} is online!`);

  const guild = process.env.GUILD_ID
    ? await client.guilds.fetch(process.env.GUILD_ID)
    : client.guilds.cache.first();

  if (!guild) {
    console.log('Discord server not found!');
    return;
  }

  console.log('Starting automatic voice connection...');

  connectToVoice(guild);
});

client.on('error', error => {
  console.error('Discord client error:', error);
});

client.login(process.env.DISCORD_TOKEN);

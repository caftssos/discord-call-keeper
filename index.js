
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

// Small web server for Render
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

async function connectToVoice(guild) {
  if (connecting) return;

  connecting = true;

  try {
    const channels = await guild.channels.fetch();

    const channel = channels.find(
      c => c &&
      c.name.toLowerCase() === 'kit-corner' &&
      c.isVoiceBased()
    );

    if (!channel) {
      console.log('Kit-Corner voice channel not found!');
      return;
    }

    console.log('Found channel:', channel.name);

    if (connection) {
      connection.destroy();
      connection = null;
    }

    connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: true
    });

    connection.on('error', error => {
      console.error('Voice error:', error);
    });

    connection.on(
      VoiceConnectionStatus.Disconnected,
      () => {
        console.log('Disconnected! Reconnecting...');
        scheduleReconnect(guild);
      }
    );

    await entersState(
      connection,
      VoiceConnectionStatus.Ready,
      30000
    );

    console.log('Successfully joined Kit-Corner!');

  } catch (error) {
    console.error('Connection failed:', error);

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

  retryTimer = setTimeout(() => {
    retryTimer = null;
    connection = null;
    connectToVoice(guild);
  }, 10000);
}

client.once('ready', async () => {
  console.log(`${client.user.tag} is online!`);

  const guild = client.guilds.cache.first();

  if (!guild) {
    console.log('No Discord server found!');
    return;
  }

  connectToVoice(guild);
});

client.login(process.env.DISCORD_TOKEN);

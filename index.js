
const {
  Client,
  GatewayIntentBits,
  PermissionsBitField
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

const GUILD_ID = process.env.GUILD_ID;
const CHANNEL_ID = process.env.CHANNEL_ID;

let connection = null;
let connecting = false;
let retryTimer = null;

function scheduleReconnect(guild) {
  if (retryTimer) return;

  retryTimer = setTimeout(() => {
    retryTimer = null;
    connectToVoice(guild);
  }, 5000);
}

async function connectToVoice(guild) {
  if (connecting) return;

  connecting = true;

  try {
    const channel = await guild.channels.fetch(CHANNEL_ID);

    if (!channel || !channel.isVoiceBased()) {
      console.log('Voice channel not found or invalid!');
      return;
    }

    const permissions = channel.permissionsFor(client.user);

    if (!permissions?.has([
      PermissionsBitField.Flags.ViewChannel,
      PermissionsBitField.Flags.Connect
    ])) {
      console.log('Missing View Channel or Connect permission!');
      return;
    }

    if (connection) {
      connection.destroy();
      connection = null;
    }

    console.log(`Connecting to ${channel.name}...`);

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
      async () => {
        console.log('Disconnected! Attempting recovery...');

        try {
          await Promise.race([
            entersState(
              connection,
              VoiceConnectionStatus.Signalling,
              5000
            ),
            entersState(
              connection,
              VoiceConnectionStatus.Connecting,
              5000
            )
          ]);

          console.log('Voice connection recovering...');
        } catch {
          console.log('Recovery failed. Reconnecting...');

          if (connection) {
            connection.destroy();
            connection = null;
          }

          scheduleReconnect(guild);
        }
      }
    );

    await entersState(
      connection,
      VoiceConnectionStatus.Ready,
      30000
    );

    console.log(`Successfully joined ${channel.name}!`);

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

client.once('ready', async () => {
  console.log(`${client.user.tag} is online!`);

  try {
    const guild = await client.guilds.fetch(GUILD_ID);

    await connectToVoice(guild);
  } catch (error) {
    console.error('Could not find server:', error);
  }
});

client.login(process.env.DISCORD_TOKEN);

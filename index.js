
const { Client, GatewayIntentBits } = require('discord.js');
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

let reconnecting = false;

async function connectToVoice(guild) {
  if (reconnecting) return;
  reconnecting = true;

  try {
    const channel = guild.channels.cache.find(
      c => c.name.toLowerCase() === 'kit-corner' &&
           c.isVoiceBased()
    );

    if (!channel) {
      console.log('Kit-Corner not found!');
      return;
    }

    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: true
    });

    connection.on('error', console.error);

    connection.on(
      VoiceConnectionStatus.Disconnected,
      async () => {
        console.log('Disconnected! Trying to reconnect...');

        try {
          await Promise.race([
            entersState(connection, VoiceConnectionStatus.Signalling, 5000),
            entersState(connection, VoiceConnectionStatus.Connecting, 5000),
            entersState(connection, VoiceConnectionStatus.Ready, 5000)
          ]);
        } catch {
          connection.destroy();
          reconnecting = false;
          setTimeout(() => connectToVoice(guild), 5000);
        }
      }
    );

    await entersState(connection, VoiceConnectionStatus.Ready, 30000);
    console.log('Successfully joined Kit-Corner!');

  } catch (error) {
    console.error('Voice connection error:', error);
    setTimeout(() => connectToVoice(guild), 10000);
  } finally {
    reconnecting = false;
  }
}

client.once('ready', async () => {
  console.log(`${client.user.tag} is online!`);

  const guild = client.guilds.cache.first();

  if (guild) {
    connectToVoice(guild);
  }
});

client.login(process.env.DISCORD_TOKEN);
